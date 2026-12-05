"""
Caldra — Worker d'ingestion MT5 par IDENTIFIANTS (sans EA).

Se connecte à chaque compte MT5 enregistré (login + mot de passe investisseur +
serveur), lit les trades fermés via l'API Python officielle MetaTrader5, et les
POST vers /api/ingest. Même rôle que le worker cTrader, mais pour MT5.

⚠️ Prérequis : Windows + terminal MetaTrader 5 installé (l'API Python communique
   avec un terminal local). Un terminal = un compte à la fois → ce worker change
   de compte en rotation (mt5.login) à chaque tour de boucle.

Installation :
   pip install MetaTrader5 supabase requests cryptography
   python mt5-worker.py

Variables d'environnement (fichier .env à côté, ou env système) :
   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MT5_ENC_KEY
   CALDRA_INGEST_URL  (défaut https://caldra-sable.vercel.app/api/ingest)
   MT5_TERMINAL_PATH  (optionnel — chemin vers terminal64.exe)
   MT5_BROKER         (optionnel — préfixes de serveur gérés par CE terminal, séparés
                       par des virgules, ex. "Vantage,VantageMarkets". Vide = tous les
                       comptes. Sert au multi-broker : 1 terminal de marque par broker,
                       chaque worker ne traite que les comptes de SON broker.)
"""

import os
import sys
import time
import json
import base64
import socket
import hashlib
from datetime import datetime, timedelta, timezone

# --- Journalisation fiable dans mt5.log (indépendante du shell) ──────────────
# La redirection `>> mt5.log 2>&1` de run.bat ne capture PAS la sortie du process
# python enfant quand run.bat est lancé par le Planificateur de tâches (seul l'echo
# du cmd parent y arrive). On écrit donc le log DEPUIS python, vers un chemin ABSOLU
# à côté de ce script (le cwd de la tâche est indifférent), ligne par ligne + flush.
# Placé avant les imports tiers → une erreur d'import (ex. MetaTrader5 absent) y figure
# aussi. NE PLUS rediriger la ligne python dans run.bat, sinon deux writers sur le même
# fichier en parallèle.
_LOG_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mt5.log")


class _Tee:
    """Duplique les écritures vers plusieurs flux (console + fichier), avec flush
    immédiat pour que `Get-Content -Wait` suive le log en temps réel."""
    def __init__(self, *streams):
        self.streams = [s for s in streams if s is not None]

    def write(self, data):
        for s in self.streams:
            try:
                s.write(data)
                s.flush()
            except Exception:
                pass
        return len(data)

    def flush(self):
        for s in self.streams:
            try:
                s.flush()
            except Exception:
                pass


_logf = None
for _attempt in range(10):
    try:
        # BOM UTF-8 si le fichier est neuf → Get-Content (PS 5.1) et le Bloc-notes
        # détectent l'UTF-8 et affichent les accents correctement, sans option.
        _fresh = (not os.path.exists(_LOG_PATH)) or os.path.getsize(_LOG_PATH) == 0
        _logf = open(_LOG_PATH, "a", encoding="utf-8", buffering=1)  # ligne par ligne
        if _fresh:
            _logf.write("﻿")
        break
    except OSError:
        # Fichier momentanément verrouillé (ex. ancien worker pas encore mort) → on patiente.
        time.sleep(1)
if _logf is not None:
    sys.stdout = _Tee(sys.__stdout__, _logf)
    sys.stderr = _Tee(sys.__stderr__, _logf)
else:
    print("[mt5] init log fichier échec (verrouillé) — logs console uniquement")

import requests
import MetaTrader5 as mt5
from supabase import create_client
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# --- env (charge .env si présent) ---
try:
    with open(".env", "r", encoding="utf-8") as f:
        for line in f:
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())
except FileNotFoundError:
    pass

SUPABASE_URL              = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
MT5_ENC_KEY               = os.environ["MT5_ENC_KEY"]
CALDRA_INGEST_URL         = os.environ.get("CALDRA_INGEST_URL", "https://caldra-sable.vercel.app/api/ingest")
MT5_TERMINAL_PATH         = os.environ.get("MT5_TERMINAL_PATH")  # optionnel

POLL_SECONDS = int(os.environ.get("MT5_POLL_SECONDS", "5"))  # poll rapide → réaction ~live
# Heartbeat "connected" + last_sync_at : on n'écrit PAS dans mt5_accounts à chaque
# cycle (5s) — un UPDATE inutile par tour = WAL + tuples morts + autovacuum non-stop
# (épuise le budget Disk IO Supabase pour rien). On n'écrit qu'au plus toutes les
# HEARTBEAT_SECONDS en régime idle, ou immédiatement sur nouveau trade / 1er passage.
HEARTBEAT_SECONDS = int(os.environ.get("MT5_HEARTBEAT_SECONDS", "300"))
KEY = hashlib.sha256(MT5_ENC_KEY.encode()).digest()  # même dérivation que lib/mt5crypto.ts

# Brokers gérés par CE terminal (préfixes de serveur, minuscules). Vide = tous.
BROKER_PREFIXES = [b.strip().lower() for b in os.environ.get("MT5_BROKER", "").split(",") if b.strip()]

# ── Verrou MONO-INSTANCE ──────────────────────────────────────────────────────
# Empêche deux workers MT5 de tourner en parallèle. Sinon chaque process lit les mêmes
# deals et les POST tous les deux → trades EN DOUBLE (et avec des offsets de fuseau
# parfois différents → une copie à la bonne heure, une décalée). C'est ce qui arrivait
# quand `schtasks /End` laissait l'ancien python.exe orphelin et qu'un second démarrait.
# On réserve un port localhost : il se libère tout seul quand le process meurt (un
# fichier .lock, lui, resterait orphelin après un crash). Un 2e worker échoue le bind
# → il s'arrête proprement. Désactivable via MT5_LOCK_PORT=0 (tests).
_LOCK_PORT = int(os.environ.get("MT5_LOCK_PORT", "53517"))
if _LOCK_PORT > 0:
    _lock_sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        _lock_sock.bind(("127.0.0.1", _LOCK_PORT))
        _lock_sock.listen(1)
    except OSError:
        print(f"[mt5] un autre worker tourne déjà (port {_LOCK_PORT} occupé) — cette instance s'arrête.")
        sys.exit(0)

supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

# Dédup par ticket de deal (insensible au fuseau horaire, contrairement au temps).
# user_id -> set des tickets de sortie déjà traités cette session.
SEEN = {}

# Dédup des positions OUVERTES déjà signalées (alerte d'entrée temps réel).
# user_id -> set des tickets de position déjà postés comme "ouverts".
SEEN_OPEN = {}

# Dernière écriture heartbeat par compte (user_id -> timestamp) pour throttler set_status.
LAST_HEARTBEAT = {}

# Backoff des comptes injoignables (broker non installé → -10005 lent). On évite de
# retenter leur login à CHAQUE tour (ça ralentit toute la boucle) ; on les retente
# seulement toutes les BACKOFF_SECONDS. user_id -> timestamp avant lequel on saute.
BACKOFF = {}
# Broker non installé : le compte ne se débloquera qu'après installation du terminal de
# marque + restart du worker (qui vide ce dict). Inutile de le retenter souvent — chaque
# tentative coûte un timeout ET peut perturber le terminal. 30 min suffit largement.
BACKOFF_SECONDS = int(os.environ.get("MT5_BROKER_BACKOFF_SECONDS", "1800"))
FAIL_BACKOFF_SECONDS = 60       # échec creds/terminal : ne pas retenter à chaque tour (sinon ça stalle la boucle)

# Persistance du backoff : run.bat relance le worker à chaque crash (terminal instable),
# ce qui vidait BACKOFF en mémoire → re-login -10005 à CHAQUE restart → spam + terminal
# encore plus déstabilisé. On sauve/recharge le dict sur disque pour que le skip 30 min
# survive aux redémarrages.
BACKOFF_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backoff.json")


def load_backoff():
    try:
        with open(BACKOFF_FILE, "r", encoding="utf-8") as f:
            now = time.time()
            for uid, ts in json.load(f).items():
                if ts > now:           # on ignore les backoffs déjà expirés
                    BACKOFF[uid] = ts
    except (FileNotFoundError, ValueError):
        pass


def save_backoff():
    try:
        with open(BACKOFF_FILE, "w", encoding="utf-8") as f:
            json.dump(BACKOFF, f)
    except Exception as e:
        print("[mt5] sauvegarde backoff échec:", e)

# Login borné : le défaut MT5 (60 s) fait que CHAQUE compte en échec bloque la boucle
# ~1 min → latence de plusieurs minutes pour les comptes sains. Mais 8 s était trop juste :
# certains serveurs (ICMarkets demo p.ex.) mettent 6–8 s à authentifier → faux -10005.
# 12 s laisse de la marge ; un compte vraiment mort est de toute façon mis en backoff après
# un échec, donc il ne stalle pas la boucle à chaque tour.
LOGIN_TIMEOUT_MS = int(os.environ.get("MT5_LOGIN_TIMEOUT_MS", "12000"))

# Compte actuellement loggé dans le terminal → évite un re-login inutile (coûteux) quand
# le tour suivant retombe sur le même compte (cas fréquent : un seul compte sain restant).
CURRENT_LOGIN = None


def decrypt(enc_b64: str) -> str:
    """Déchiffre le mot de passe (format iv(12)||ciphertext||tag(16), AES-256-GCM)."""
    data = base64.b64decode(enc_b64)
    iv, rest = data[:12], data[12:]
    return AESGCM(KEY).decrypt(iv, rest, None).decode("utf-8")


def iso(unix_seconds: int) -> str:
    return datetime.fromtimestamp(unix_seconds, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def set_status(user_id: str, status: str, synced: bool = False):
    patch = {"status": status}
    if synced:
        patch["last_sync_at"] = datetime.now(timezone.utc).isoformat()
    try:
        supabase.table("mt5_accounts").update(patch).eq("user_id", user_id).execute()
    except Exception as e:
        print("[mt5] maj statut échec:", e)


def heartbeat(user_id: str, force: bool = False):
    """set_status('connected', synced=True) THROTTLÉ. En régime nominal (pas de
    nouveau trade), on n'écrit qu'au plus une fois toutes les HEARTBEAT_SECONDS au
    lieu de chaque cycle (5s) → ~60× moins d'écritures sur mt5_accounts. force=True
    pour les transitions importantes (1er passage, nouveau trade) qui doivent
    rafraîchir last_sync_at tout de suite."""
    nowt = time.time()
    if not force and nowt - LAST_HEARTBEAT.get(user_id, 0) < HEARTBEAT_SECONDS:
        return
    LAST_HEARTBEAT[user_id] = nowt
    set_status(user_id, "connected", synced=True)


def post_trade(ingest_key: str, payload: dict):
    try:
        r = requests.post(CALDRA_INGEST_URL, json=payload,
                          headers={"x-caldra-key": ingest_key}, timeout=10)
        if r.status_code in (200, 201):
            print(f"[ingest] {payload['symbol']} {payload['direction']} pnl={payload['pnl']}")
        else:
            print("[ingest] échec", r.status_code, r.text[:200])
    except Exception as e:
        print("[ingest] erreur réseau:", e)


def position_stop_loss(position_id):
    """Stop-loss (prix) de la position fermée, lu sur ses ordres d'historique.
    Les deals MT5 ne portent pas le SL — seuls les ordres l'ont. On prend l'ordre
    d'entrée (le plus ancien) ; repli sur n'importe quel ordre de la position dont
    le SL est défini. Renvoie None si aucun SL n'a jamais été posé."""
    try:
        orders = mt5.history_orders_get(position=position_id)
    except Exception:
        orders = None
    if not orders:
        return None
    for o in sorted(orders, key=lambda x: getattr(x, "time_setup", 0)):
        sl = getattr(o, "sl", 0) or 0
        if sl > 0:
            return float(sl)
    return None


def ensure_init(force: bool = False):
    """(Re)connecte le terminal MT5 ; le relance s'il a été fermé."""
    if force or mt5.terminal_info() is None:
        if MT5_TERMINAL_PATH:
            mt5.initialize(path=MT5_TERMINAL_PATH)
        else:
            mt5.initialize()


# Plage plausible du décalage serveur MT5. Les brokers FX règlent leur heure serveur
# entre GMT+0 et ~GMT+3 (clôture NY à minuit serveur) ; marge large. Tout timestamp dont
# l'offset implicite sort de cette plage est PÉRIMÉ (ex. dernier tick d'un pair forex il y
# a 12 h un week-end) → on l'ignore. C'était la cause des heures décalées de +12/+14 h.
BROKER_OFFSET_MIN = -5 * 3600
BROKER_OFFSET_MAX = 5 * 3600


def broker_utc_offset(symbols=None, broker_timestamps=None):
    """Décalage (secondes, arrondi à l'heure) entre l'heure serveur du broker et l'UTC réel.
    Les deals MT5 sont horodatés en heure-broker → conversion en UTC via cet offset.

    On le dérive du timestamp broker FRAIS le plus récent disponible : pour un évènement
    qui vient d'avoir lieu (deal qui se clôture, position qui ouvre, tick live), on a
    ts_broker - now ≈ offset serveur. On IGNORE tout candidat dont l'offset implicite est
    aberrant (hors [-5 h, +5 h]) : c'est un timestamp périmé, qui donnait auparavant des
    décalages de +12/+14 h quand un symbole n'avait pas coté depuis des heures. Parmi les
    candidats plausibles, on garde le plus récent (le plus proche de « maintenant » côté
    broker). `broker_timestamps` (temps des deals/positions) prime car un évènement qu'on
    ingère en quasi temps réel est le signal le plus fiable. Renvoie None si rien d'exploitable."""
    if isinstance(symbols, str):
        symbols = [symbols]
    now = time.time()
    candidates = list(broker_timestamps or [])
    for sym in (symbols or []):
        if not sym:
            continue
        try:
            mt5.symbol_select(sym, True)
            t = mt5.symbol_info_tick(sym)
            if t and t.time:
                candidates.append(t.time)
        except Exception:
            pass
    best_ts = None
    best_off = None
    for ts in candidates:
        if not ts:
            continue
        off = int(round((ts - now) / 3600.0) * 3600)
        if off < BROKER_OFFSET_MIN or off > BROKER_OFFSET_MAX:
            continue  # timestamp périmé → offset implicite aberrant → ignoré
        if best_ts is None or ts > best_ts:
            best_ts, best_off = ts, off
    return best_off


def process_account(row: dict):
    user_id    = row["user_id"]
    login      = int(row["mt5_login"])
    server     = row["mt5_server"]
    ingest_key = row["ingest_key"]

    # Multi-broker : si ce worker est dédié à un/des broker(s), ignorer les comptes
    # des autres (un autre worker, sur le terminal de marque du broker, les traite).
    if BROKER_PREFIXES and not any(server.lower().startswith(p) for p in BROKER_PREFIXES):
        return

    # Compte fraîchement (re)connecté via Caldra → on purge un éventuel backoff pour le
    # retenter immédiatement. La route /connect réinsère la ligne avec status=NULL : c'est
    # CE signal qui distingue une vraie reconnexion d'un compte durablement indisponible.
    # ⚠️ Un compte broker_unavailable/auth_failed garde last_sync_at NULL en PERMANENCE :
    # se fier au seul last_sync_at re-purgeait son backoff à chaque tour → -10005 toutes
    # les 5 s. On exclut donc ces statuts terminaux.
    if row.get("last_sync_at") is None and row.get("status") not in ("broker_unavailable", "auth_failed"):
        if BACKOFF.pop(user_id, None) is not None:
            save_backoff()

    # Compte injoignable récemment (broker non installé / échec) → on saute jusqu'à
    # expiration du backoff, pour ne pas subir son timeout de login à chaque tour.
    if time.time() < BACKOFF.get(user_id, 0):
        return

    try:
        password = decrypt(row["password_enc"])
    except Exception as e:
        print("[mt5] déchiffrement échec:", e)
        set_status(user_id, "error")
        return

    # Connexion au compte (change le compte courant du terminal).
    # Fast path : si le terminal est déjà loggé sur CE compte, on saute le re-login
    # (coûteux). Énorme gain de latence quand il ne reste qu'un compte sain à traiter.
    global CURRENT_LOGIN
    t_login0 = time.time()
    info = mt5.account_info() if CURRENT_LOGIN == login else None
    if not (info is not None and getattr(info, "login", None) == login):
        # timeout borné (LOGIN_TIMEOUT_MS) : un login qui échoue ne bloque plus la boucle.
        if not mt5.login(login, password=password, server=server, timeout=LOGIN_TIMEOUT_MS):
            code, msg = mt5.last_error()
            CURRENT_LOGIN = None
            # -10001 = IPC : lien terminal coupé → on réinitialise et on retente une fois.
            if code == -10001:
                ensure_init(force=True)
                if not mt5.login(login, password=password, server=server, timeout=LOGIN_TIMEOUT_MS):
                    code, msg = mt5.last_error()
                    print(f"[mt5] login échec (terminal injoignable) compte {login}: {code} {msg}")
                    set_status(user_id, "error")
                    BACKOFF[user_id] = time.time() + FAIL_BACKOFF_SECONDS
                    save_backoff()
                    return
            # -10005 = IPC timeout : ce terminal ne connaît pas ce serveur (mauvais broker)
            # ou il est occupé. Ce N'EST PAS un problème d'identifiants → surtout ne pas
            # afficher « refusés » au client. Statut dédié = broker pas encore pris en charge.
            # -10005 = IPC timeout. Deux sens TRÈS différents → on tranche via last_sync_at :
            #   • compte JAMAIS synchronisé (last_sync_at NULL) → ce terminal ne connaît pas
            #     ce broker → broker_unavailable + backoff long (30 min).
            #   • compte DÉJÀ synchronisé → login lent / terminal occupé (PAS un mauvais
            #     broker) → backoff COURT, on NE le marque PAS indisponible. Sinon on
            #     suspendait 30 min un compte valide juste parce qu'un login a dépassé le
            #     timeout — c'est ce qui sautait ICMarketsEU-Demo après un restart.
            elif code == -10005:
                if row.get("last_sync_at") is not None:
                    print(f"[mt5] login lent (IPC timeout) compte {login} ({server}) — retry bientôt: {code} {msg}")
                    BACKOFF[user_id] = time.time() + FAIL_BACKOFF_SECONDS
                    save_backoff()
                    return
                print(f"[mt5] broker non pris en charge par ce terminal — compte {login} ({server}): {code} {msg}")
                set_status(user_id, "broker_unavailable")
                BACKOFF[user_id] = time.time() + BACKOFF_SECONDS  # ne pas re-tenter à chaque tour
                save_backoff()
                return
            # -6 = Authorization failed : vrais identifiants invalides.
            elif code == -6:
                print(f"[mt5] identifiants refusés compte {login} ({server}): {code} {msg}")
                set_status(user_id, "auth_failed")
                BACKOFF[user_id] = time.time() + FAIL_BACKOFF_SECONDS
                save_backoff()
                return
            # Tout le reste = transitoire → backoff court (pas « refusés »), pour ne pas
            # staller la boucle en le retentant à chaque tour.
            else:
                print(f"[mt5] login échec compte {login} ({server}): {code} {msg}")
                set_status(user_id, "error")
                BACKOFF[user_id] = time.time() + FAIL_BACKOFF_SECONDS
                save_backoff()
                return
        CURRENT_LOGIN = login
    t_login = time.time() - t_login0

    now = datetime.now(timezone.utc)

    # Fenêtre large pour apparier les entrées (l'heure MT5 est en heure-broker, on
    # ne s'y fie donc PAS — la dédup se fait par ticket, insensible au fuseau).
    t_histo0 = time.time()
    deals = mt5.history_deals_get(now - timedelta(days=3), now + timedelta(days=1))
    t_histo = time.time() - t_histo0
    # Chrono : repère le(s) compte(s) qui plombent la rotation (login lent / re-sync histo).
    # Seuil à 5 s : ~2 s par login est normal au changement de compte sur un terminal
    # partagé — on ne loggue que les vrais pics (≥5 s), pas le régime nominal.
    if t_login + t_histo > 5:
        print(f"[mt5] compte {login} lent: login {t_login:.1f}s + histo {t_histo:.1f}s")
    if deals is None:
        heartbeat(user_id)
        return

    # Index des deals d'entrée par position_id (entry == DEAL_ENTRY_IN == 0).
    entries = {d.position_id: d for d in deals if d.entry == 0}
    # Deals de SORTIE (OUT=1, INOUT=2, OUT_BY=3) qui forment un trade fermé.
    out_deals = [d for d in deals if d.entry != 0 and d.symbol]

    # Positions ouvertes (récupérées UNE fois, réutilisées plus bas).
    try:
        open_positions = list(mt5.positions_get() or [])
    except Exception:
        open_positions = []

    # Décalage broker→UTC calculé UNE SEULE fois par cycle, appliqué à TOUS les horodatages
    # du cycle (deals fermés ET positions ouvertes) → ouverture et fermeture emploient le
    # même offset → appariement fiable. On le dérive en priorité des timestamps des deals et
    # positions (un évènement qu'on ingère en quasi temps réel donne ts_broker - now ≈ offset),
    # avec les ticks en secours. Les timestamps périmés (offset implicite aberrant) sont
    # ignorés — c'était la cause des décalages de +12/+14 h un week-end.
    offset = broker_utc_offset(
        symbols=list({d.symbol for d in out_deals if d.symbol}
                     | {p.symbol for p in open_positions if getattr(p, "symbol", None)}),
        broker_timestamps=[d.time for d in out_deals] + [p.time for p in open_positions])
    if offset is None:
        offset = 0

    # Premier passage : on pose un REPÈRE pour NE PAS réimporter l'historique. Deux
    # régimes TRÈS différents partagent ce branchement (user_id absent de SEEN, qui est
    # en mémoire donc perdu à chaque redémarrage) :
    #   1. last_sync_at NULL → compte tout juste (re)connecté via Caldra (/connect remet
    #      last_sync_at à NULL). CHANGEMENT DE COMPTE : on ignore TOUT l'historique, sinon
    #      tous les trades du nouveau compte passent pour "nouveaux" → bombardement.
    #   2. last_sync_at présent + user_id absent de SEEN → le WORKER a juste REDÉMARRÉ sur
    #      un compte déjà suivi (reboot VPS, crash, run.bat). Le set SEEN est perdu, mais la
    #      base a déjà tout jusqu'à last_sync_at. Marquer d'office tous les deals des 3
    #      derniers jours comme "vus" faisait DISPARAÎTRE en silence les trades clôturés
    #      pendant que le worker était down. On ne marque donc "vus" que les deals ANTÉRIEURS
    #      à last_sync_at, et on laisse les plus récents retomber dans la boucle d'ingest →
    #      RATTRAPAGE. /api/ingest déduplique par signature, donc zéro doublon.
    if user_id not in SEEN or row.get("last_sync_at") is None:
        off0 = offset
        last_sync_ts = None
        if row.get("last_sync_at") is not None:
            try:
                last_sync_ts = datetime.fromisoformat(
                    str(row["last_sync_at"]).replace("Z", "+00:00")).timestamp()
            except Exception:
                last_sync_ts = None
        if last_sync_ts is None:
            # (re)connexion / changement de compte : on ignore tout l'historique existant.
            SEEN[user_id] = set(d.ticket for d in out_deals)
        else:
            # Redémarrage worker : "vus" = deals clôturés avant last_sync_at (marge de 120 s
            # pour absorber l'imprécision de l'offset broker → on préfère re-poster, la dédup
            # gère). Les deals plus récents restent hors de SEEN → ingérés par la boucle.
            cutoff = last_sync_ts - 120
            SEEN[user_id] = set(d.ticket for d in out_deals if (d.time - off0) <= cutoff)
        # Repère aussi les positions DÉJÀ ouvertes → on n'alerte pas dessus à la (re)connexion
        # ni au redémarrage (elles étaient déjà ouvertes, ce ne sont pas de nouvelles entrées).
        SEEN_OPEN[user_id] = set(p.ticket for p in open_positions)
        heartbeat(user_id, force=True)   # 1er passage : doit flipper last_sync_at NULL→non-null
        n_recover = len(out_deals) - len(SEEN[user_id])
        print(f"[mt5] compte {login} — repère posé ({len(SEEN[user_id])} deals ignorés"
              + (f", {n_recover} récents à rattraper" if n_recover else "") + ")")
        # Rien à rattraper (ou vraie reconnexion) → on s'arrête là. Sinon on POURSUIT vers la
        # boucle d'ingest pour récupérer les trades manqués pendant que le worker était down.
        if n_recover == 0:
            return

    seen = SEEN[user_id]
    posted = False
    for d in out_deals:
        if d.ticket in seen:
            continue
        seen.add(d.ticket)

        ein = entries.get(d.position_id)
        # direction depuis le deal d'entrée (BUY=0 → long, SELL=1 → short) ;
        # fallback depuis la sortie (une vente clôture un long).
        if ein is not None:
            direction = "long" if ein.type == 0 else "short"
            entry_price = ein.price
            entry_time  = iso(ein.time - offset)
        else:
            direction = "long" if d.type == 1 else "short"
            entry_price = d.price
            entry_time  = iso(d.time - offset - 60)

        # PnL = colonne "Profit" de MT5 (comme l'EA) — hors commission/swap, pour
        # coller à ce que le trader voit dans son terminal.
        pnl = (d.profit or 0)
        # Stop-loss planifié (prix) → débloque les détecteurs risk_exceeded / no_stop.
        sl = position_stop_loss(d.position_id)
        payload = {
            "symbol":      str(d.symbol).strip(),
            "direction":   direction,
            "size":        float(d.volume),
            "entry_price": float(entry_price),
            "exit_price":  float(d.price),
            "entry_time":  entry_time,
            "exit_time":   iso(d.time - offset),
            "pnl":         round(float(pnl), 2),
            "stop_loss":   sl,
        }
        if payload["entry_price"] > 0 and payload["exit_price"] > 0 and payload["size"] > 0:
            post_trade(ingest_key, payload)
            posted = True

    # ── Positions OUVERTES nouvelles → ALERTE D'ENTRÉE EN TEMPS RÉEL ──────────────
    # On poste un trade "ouvert" (sans exit/pnl) → /api/ingest lance analyzeOpenTrade
    # (hors-session, revenge sizing, overtrading…). À la fermeture, le deal de sortie
    # complétera ce même trade (même symbol+direction+entry_time) sans créer de doublon.
    # Réutilise open_positions (déjà récupéré en haut) + l'offset DU CYCLE : l'ouverture et
    # la fermeture emploient ainsi EXACTEMENT le même offset → mêmes entry_time → appariement
    # fiable, sans doublon ni position « ouverte » fantôme.
    seen_open = SEEN_OPEN.setdefault(user_id, set())
    for p in open_positions:
        if p.ticket in seen_open:
            continue
        seen_open.add(p.ticket)
        sl = float(p.sl) if getattr(p, "sl", 0) and p.sl > 0 else None
        open_payload = {
            "symbol":      str(p.symbol).strip(),
            "direction":   "long" if p.type == 0 else "short",   # 0=BUY → long, 1=SELL → short
            "size":        float(p.volume),
            "entry_price": float(p.price_open),
            "entry_time":  iso(p.time - offset),
            "stop_loss":   sl,
        }
        if open_payload["entry_price"] > 0 and open_payload["size"] > 0:
            post_trade(ingest_key, open_payload)
            posted = True

    heartbeat(user_id, force=posted)   # immédiat si nouveau trade, sinon throttlé


def bootstrap_account():
    """Renvoie (login, password, server) d'un compte MT5 en base (celui géré par ce
    terminal si MT5_BROKER est défini). Sert à forcer une session terminal valide quand
    mt5.initialize() seul échoue en -6 (session sauvegardée perdue au redémarrage)."""
    try:
        rows = supabase.table("mt5_accounts").select(
            "mt5_login, mt5_server, password_enc").execute().data or []
    except Exception as e:
        print("[mt5] bootstrap: lecture comptes échec:", e)
        return None
    for r in rows:
        server = r.get("mt5_server") or ""
        if BROKER_PREFIXES and not any(server.lower().startswith(p) for p in BROKER_PREFIXES):
            continue
        try:
            return int(r["mt5_login"]), decrypt(r["password_enc"]), server
        except Exception:
            continue
    return None


def main():
    # Init résilient : si le terminal n'est pas prêt (IPC timeout, terminal figé ou pas
    # encore ouvert), on RETENTE au lieu de crasher. Un SystemExit relançait tout le
    # process (via la tâche planifiée) → boucle de crash + repère SEEN perdu à chaque fois.
    while True:
        ok = mt5.initialize(path=MT5_TERMINAL_PATH) if MT5_TERMINAL_PATH else mt5.initialize()
        if ok:
            break
        code, _ = mt5.last_error()
        # -6 = la session SAUVEGARDÉE du terminal est refusée (classique après un reboot :
        # le terminal démarre sans être authentifié car le mot de passe n'était pas conservé).
        # Plutôt que de boucler indéfiniment en attendant une reconnexion manuelle, on force
        # une session valide avec les identifiants STOCKÉS en base → auto-réparation.
        if code == -6:
            acct = bootstrap_account()
            if acct:
                login, password, server = acct
                kw = {"login": login, "password": password, "server": server}
                if MT5_TERMINAL_PATH:
                    kw["path"] = MT5_TERMINAL_PATH
                if mt5.initialize(**kw):
                    print(f"[mt5] terminal ré-autorisé via les identifiants du compte {login}")
                    break
        print("[mt5] initialize échec — terminal injoignable, nouvelle tentative dans 10s:", mt5.last_error())
        time.sleep(10)
    print("[mt5] terminal initialisé — worker démarré")
    load_backoff()   # reprend les skips en cours (survit aux restarts run.bat)

    while True:
        t_cycle = time.time()
        rows = []
        try:
            ensure_init()   # garde le terminal vivant / le relance s'il a été fermé
            rows = supabase.table("mt5_accounts").select(
                "user_id, mt5_login, mt5_server, password_enc, ingest_key, last_sync_at, status"
            ).execute().data or []
            if not rows:
                print("[mt5] aucun compte enregistré — en attente")
            for row in rows:
                try:
                    process_account(row)
                except Exception as e:
                    print("[mt5] erreur compte:", e)
        except Exception as e:
            print("[mt5] erreur boucle:", e)
        dt = time.time() - t_cycle
        # Chrono cycle complet : si > 6s, la rotation des comptes est le goulot de latence.
        if dt > 6:
            print(f"[mt5] cycle complet: {dt:.1f}s pour {len(rows)} comptes")
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    main()
