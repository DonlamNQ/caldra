'use client'

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
:root{
  --bg:#f6f6f9;--card:#ffffff;--soft:#f0eff6;
  --ink:#16141f;--t2:#545266;--t3:#86849a;--line:#e7e6ef;--line2:#d7d6e3;
  --v:#7c3aed;--v2:#6d28d9;--vsoft:#f1ebfe;
  /* captures produit = version claire (toute la page est claire) */
  --pk:#ffffff;--pk2:#f5f5f9;--pkbg:#fafafc;--pkline:#e7e6ef;--pkline2:#d7d6e3;--pktx:#16141f;--pkt2:#545266;--pkt3:#8a889a;
  --amber:#f5a623;--orange:#e07b2e;--red:#e2503c;--green:#49c57e;
  --sans:'Inter',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  --maxw:1140px;
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--ink);font-family:var(--sans);line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-decoration:none}
::selection{background:#e5d8fb}
.wrap{max-width:var(--maxw);margin:0 auto;padding:0 clamp(1.3rem,4vw,2.5rem)}

.btn{display:inline-block;background:var(--v2);color:#fff;font-size:15px;font-weight:600;padding:14px 26px;border-radius:9px;transition:background .15s}
.btn:hover{background:var(--v)}
.btn-lg{padding:16px 32px;font-size:16px}

.promo{background:var(--ink);color:#eceaf5;text-align:center;font-size:13px;padding:9px 18px}
.promo b{color:#fff;font-weight:600}
.promo .code{font-family:var(--mono);color:#c4a9f7;font-weight:600}

nav{position:sticky;top:0;z-index:100;height:70px;background:rgba(246,246,249,.88);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;align-items:center;justify-content:space-between;height:100%}
.logo{font-size:20px;font-weight:800;letter-spacing:-.4px;color:var(--ink)}.logo b{color:var(--v)}
.nav-links{display:flex;gap:30px}
.nav-links a{font-size:14px;color:var(--t2)}.nav-links a:hover{color:var(--ink)}
.nav-right{display:flex;align-items:center;gap:20px}
.nav-right .login{font-size:14px;color:var(--ink)}
.nav-cta{font-size:13.5px;font-weight:600;background:var(--v2);color:#fff;padding:10px 18px;border-radius:8px}
.nav-cta:hover{background:var(--v)}

.hero{padding:clamp(3.5rem,7vw,5.5rem) 0 clamp(2.5rem,5vw,3.5rem);text-align:center}
.hero h1{font-size:clamp(2.2rem,5vw,4rem);font-weight:800;line-height:1.05;letter-spacing:-1.6px;color:var(--ink);max-width:19ch;margin:0 auto}
.hero .sub{font-size:clamp(16px,1.6vw,19px);color:var(--t2);max-width:56ch;margin:1.5rem auto 0;line-height:1.6}
.hero-cta{margin-top:2.2rem;display:flex;align-items:center;justify-content:center;gap:1.5rem;flex-wrap:wrap}
.hero-cta .login{font-size:15px;color:var(--t2)}.hero-cta .login:hover{color:var(--ink)}
.hero-shot{margin-top:clamp(2.8rem,5vw,4rem)}

/* ── captures produit (sombre) ──────────────────────────── */
.app{background:var(--pk);border:1px solid var(--pkline);border-radius:13px;overflow:hidden;box-shadow:0 24px 60px -28px rgba(24,20,45,.28),0 2px 8px rgba(24,20,45,.05)}
.app-bar{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--pkline);background:var(--pkbg)}
.app-bar .nm{font-size:12px;font-weight:600;letter-spacing:.3px;color:var(--pktx)}
.app-bar .acct{font-family:var(--mono);font-size:11px;color:var(--pkt3)}
.app-bar .live{margin-left:auto;display:inline-flex;align-items:center;gap:7px;font-family:var(--mono);font-size:11px;color:var(--pkt2)}
.app-bar .live i{width:6px;height:6px;border-radius:50%;background:var(--green);font-style:normal}
.app-grid{display:grid;grid-template-columns:1.6fr 1fr}
.app-main{padding:18px;border-right:1px solid var(--pkline)}
.app-side{padding:18px;background:var(--pkbg)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
.kpi{background:var(--pk2);border:1px solid var(--pkline);border-radius:9px;padding:12px}
.kpi .k{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--pkt3);margin-bottom:7px}
.kpi .v{font-family:var(--mono);font-size:21px;font-weight:600;color:var(--pktx)}
.kpi .v.score{color:#7c3aed}
.tape-h{font-family:var(--mono);font-size:9.5px;letter-spacing:1.4px;text-transform:uppercase;color:var(--pkt3);margin-bottom:10px}
table.tape{width:100%;border-collapse:collapse;font-family:var(--mono);font-size:12px}
table.tape th{text-align:left;font-weight:500;font-size:8.5px;letter-spacing:1px;text-transform:uppercase;color:var(--pkt3);padding:0 8px 9px;border-bottom:1px solid var(--pkline)}
table.tape td{padding:9px 8px;border-bottom:1px solid var(--pkline);color:var(--pkt2);white-space:nowrap}
table.tape .sym{color:var(--pktx);font-weight:600}
.dir{font-size:8px;letter-spacing:1px;padding:2px 5px;border-radius:3px;border:1px solid var(--pkline2)}
.dir.l{color:#2f9e68;border-color:rgba(47,158,104,.35)}
.dir.s{color:#c0392b;border-color:rgba(192,57,43,.3)}
.side-h{font-family:var(--mono);font-size:9.5px;letter-spacing:1.4px;text-transform:uppercase;color:var(--pkt3);margin-bottom:14px}
.alert{padding:12px 0;border-bottom:1px solid var(--pkline)}.alert:last-child{border-bottom:none}
.alert .top{display:flex;align-items:center;gap:8px;margin-bottom:5px}
.alert .bdg{font-family:var(--mono);font-size:8.5px;font-weight:600;letter-spacing:.5px;padding:1px 6px;border-radius:3px}
.b1{color:#9a6b14;background:rgba(245,166,35,.18)}
.b2{color:#b4571f;background:rgba(224,123,46,.16)}
.b3{color:#b23a2c;background:rgba(226,80,60,.13)}
.alert .ty{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--pkt3)}
.alert .tm{margin-left:auto;font-family:var(--mono);font-size:9.5px;color:var(--pkt3)}
.alert .msg{font-size:12.5px;color:var(--pktx);line-height:1.45}
.alert.fresh{background:var(--vsoft);margin:0 -18px;padding:12px 18px;border-bottom:1px solid var(--pkline)}
.alert.fresh .flag{font-family:var(--mono);font-size:8.5px;letter-spacing:1px;text-transform:uppercase;color:var(--v);margin-top:6px}

/* brokers */
.brokers{padding:2.4rem 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.brokers .lbl{text-align:center;font-family:var(--mono);font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--t3);margin-bottom:1.4rem}
.brokers .row{display:flex;align-items:center;justify-content:center;gap:clamp(1.6rem,5vw,3.4rem);flex-wrap:wrap}
.brokers .b{font-size:17px;font-weight:600;color:var(--t2)}

/* sections */
.sec{padding:clamp(3.2rem,6vw,5rem) 0}
.sec-top{max-width:62ch}
.kick{font-family:var(--mono);font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--v);font-weight:500}
h2{font-size:clamp(1.7rem,3.2vw,2.5rem);font-weight:800;letter-spacing:-.8px;line-height:1.1;color:var(--ink);margin-top:1rem}
.lead{font-size:16.5px;color:var(--t2);margin-top:1.1rem;line-height:1.65;max-width:56ch}

.feature .row{display:grid;grid-template-columns:1fr 1.12fr;gap:clamp(2rem,5vw,4.5rem);align-items:center}
.feature.alt .row{grid-template-columns:1.12fr 1fr}
.feature.alt .txt{order:2}
.feature .cta{margin-top:1.8rem}
.combo{display:grid;grid-template-columns:1fr 230px;gap:22px;align-items:center}
.phone{background:#e8e7ef;border:1px solid var(--pkline2);border-radius:26px;padding:14px 12px 20px;position:relative;box-shadow:0 20px 50px -22px rgba(24,20,45,.35)}
.phone::before{content:'';position:absolute;top:9px;left:50%;transform:translateX(-50%);width:66px;height:5px;border-radius:3px;background:#c9c8d6}
.phone-time{text-align:center;font-family:var(--mono);font-size:30px;font-weight:500;color:#16141f;margin:18px 0 4px}
.phone-date{text-align:center;font-size:11px;color:#86849a;margin-bottom:20px}
.push{background:#fff;border:1px solid var(--pkline);border-radius:14px;padding:12px 13px;box-shadow:0 6px 18px -10px rgba(24,20,45,.25)}
.push .ph{display:flex;align-items:center;gap:8px;margin-bottom:7px}
.push .ic{width:18px;height:18px;border-radius:5px;background:var(--v2)}
.push .ap{font-size:10px;font-weight:600;color:#545266}
.push .pt{margin-left:auto;font-size:9px;color:#86849a}
.push .pm-t{font-size:13px;font-weight:600;color:#16141f;margin-bottom:2px}
.push .pm{font-size:12px;color:#545266;line-height:1.4}

/* detecteurs grille */
.det-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 clamp(2rem,5vw,4rem);margin-top:2.4rem;border-top:1px solid var(--line)}
.det{display:flex;gap:14px;align-items:baseline;padding:1.15rem 0;border-bottom:1px solid var(--line)}
.det .bdg{font-family:var(--mono);font-size:9px;font-weight:600;padding:2px 7px;border-radius:4px;flex-shrink:0;margin-top:2px}
.det .nm{font-size:15.5px;font-weight:600;color:var(--ink)}
.det .ds{font-size:13.5px;color:var(--t2);margin-top:3px;line-height:1.55}
.det-note{margin-top:1.8rem;font-size:14px;color:var(--t3)}

/* steps */
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(1.4rem,4vw,2.6rem);margin-top:2.6rem}
.step{border-top:2px solid var(--ink);padding-top:1.2rem}
.step h3{font-size:18px;font-weight:700;color:var(--ink)}
.step p{font-size:14.5px;color:var(--t2);margin-top:.7rem;line-height:1.6}

/* FAQ */
.faq h2{margin-bottom:2rem}
.qa{border-top:1px solid var(--line);padding:1.5rem 0}.qa:last-child{border-bottom:1px solid var(--line)}
.qa .q{font-size:17px;font-weight:700;color:var(--ink)}
.qa .a{font-size:15px;color:var(--t2);margin-top:.6rem;line-height:1.65;max-width:76ch}

/* final */
.final{text-align:center;background:var(--soft);border-top:1px solid var(--line)}
.final h2{max-width:20ch;margin:0 auto}
.final p{font-size:16.5px;color:var(--t2);max-width:50ch;margin:1.2rem auto 2rem}
footer{border-top:1px solid var(--line);padding:2.4rem 0}
footer .wrap{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}
.foot-links{display:flex;gap:1.6rem}.foot-links a{font-size:13px;color:var(--t3)}.foot-links a:hover{color:var(--t2)}
.foot-mail{font-family:var(--mono);font-size:12px;color:var(--t3)}

@media(max-width:900px){
  .nav-links{display:none}
  .app-grid{grid-template-columns:1fr}.app-main{border-right:none;border-bottom:1px solid var(--pkline)}
  .combo{grid-template-columns:1fr}.phone{max-width:250px;margin:0 auto}
  .feature .row,.feature.alt .row{grid-template-columns:1fr;gap:2rem}
  .feature.alt .txt{order:0}
  .det-grid{grid-template-columns:1fr;gap:0}
  .steps{grid-template-columns:1fr;gap:1.6rem}
}
@media(max-width:560px){
  .hero-cta{flex-direction:column}
  footer .wrap{flex-direction:column;text-align:center}
}
`

const HTML = `
<div class="promo"><b>&minus;25 % à vie</b> pour les 25 premiers inscrits avec le code <span class="code">START25</span></div>

<nav>
  <div class="wrap">
    <a href="#" class="logo">Cald<b>ra</b></a>
    <div class="nav-links">
      <a href="#fonctionnement">Fonctionnement</a>
      <a href="#detecteurs">Détecteurs</a>
      <a href="#tarifs">Tarifs</a>
      <a href="#faq">FAQ</a>
    </div>
    <div class="nav-right">
      <a href="/login" class="login">Connexion</a>
      <a href="/signup" class="nav-cta">Commencer l'essai de 7 jours</a>
    </div>
  </div>
</nav>

<header class="hero wrap">
  <h1>Caldra t'arrête pendant le trade, pas le lendemain.</h1>
  <p class="sub">Un journal te montre tes erreurs une fois la session finie. Caldra analyse ton comportement en direct et t'alerte au moment où tu dérailles : revenge sizing, re-entrée impulsive, overtrading, drawdown.</p>
  <div class="hero-cta">
    <a href="/signup" class="btn btn-lg">Commencer l'essai de 7 jours</a>
    <a href="/login" class="login">J'ai déjà un compte</a>
  </div>

  <div class="hero-shot">
    <div class="app">
      <div class="app-bar">
        <span class="nm">Caldra — Session</span>
        <span class="acct">BTCUSD, compte démo</span>
        <span class="live"><i></i>en direct 11:42</span>
      </div>
      <div class="app-grid">
        <div class="app-main">
          <div class="kpis">
            <div class="kpi"><div class="k">Score</div><div class="v score">74</div></div>
            <div class="kpi"><div class="k">P&amp;L</div><div class="v">+86,40</div></div>
            <div class="kpi"><div class="k">Trades</div><div class="v">5</div></div>
            <div class="kpi"><div class="k">Réussite</div><div class="v">60%</div></div>
          </div>
          <div class="tape-h">Trades de la session</div>
          <table class="tape">
            <thead><tr><th>Heure</th><th>Actif</th><th>Sens</th><th>Entrée</th><th>Sortie</th><th style="text-align:right">P&amp;L</th></tr></thead>
            <tbody>
              <tr><td>11:42</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td>44 820</td><td>&mdash;</td><td style="text-align:right;color:var(--pkt3)">ouvert</td></tr>
              <tr><td>11:38</td><td class="sym">BTCUSD</td><td><span class="dir s">Short</span></td><td>44 905</td><td>44 870</td><td style="text-align:right">+35,00</td></tr>
              <tr><td>11:21</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td>44 710</td><td>44 668</td><td style="text-align:right">&minus;42,00</td></tr>
              <tr><td>10:54</td><td class="sym">US500</td><td><span class="dir l">Long</span></td><td>5 212</td><td>5 224</td><td style="text-align:right">+60,00</td></tr>
            </tbody>
          </table>
        </div>
        <div class="app-side">
          <div class="side-h">Alertes</div>
          <div class="alert fresh">
            <div class="top"><span class="bdg b2">L2</span><span class="ty">Revenge sizing</span><span class="tm">11:42</span></div>
            <div class="msg">Tu as ×1,8 ta taille juste après une perte sur BTCUSD. Reprends ta taille habituelle avant d'enchaîner.</div>
            <div class="flag">reçue il y a 4 secondes</div>
          </div>
          <div class="alert">
            <div class="top"><span class="bdg b1">L1</span><span class="ty">Re-entrée rapide</span><span class="tm">11:38</span></div>
            <div class="msg">Repositionné 38 secondes après ta sortie.</div>
          </div>
          <div class="alert">
            <div class="top"><span class="bdg b1">L1</span><span class="ty">Hors session</span><span class="tm">09:58</span></div>
            <div class="msg">Entrée avant l'ouverture de ta fenêtre (09:30).</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</header>

<div class="brokers">
  <div class="wrap">
    <div class="lbl">Se connecte directement à ta plateforme</div>
    <div class="row">
      <span class="b">cTrader</span>
      <span class="b">MetaTrader 5</span>
      <span class="b">Interactive Brokers</span>
      <span class="b">Tradovate</span>
    </div>
  </div>
</div>

<section class="sec feature" id="fonctionnement">
  <div class="wrap row">
    <div class="txt">
      <div class="kick">Le moment qui compte</div>
      <h2>L'alerte arrive pendant que la position est ouverte.</h2>
      <p class="lead">Au moment où tu augmentes ta taille après une perte, la notification tombe sur ton téléphone et sur ton écran. Tu peux encore corriger, c'est là que ça change une décision.</p>
      <a href="/signup" class="btn cta">Commencer l'essai de 7 jours</a>
    </div>
    <div class="combo">
      <div class="app">
        <div class="app-bar"><span class="nm">Caldra — Session</span><span class="live"><i></i>en direct</span></div>
        <div style="padding:18px">
          <div class="alert fresh" style="margin:0;border-radius:9px;border:1px solid rgba(139,92,246,.35)">
            <div class="top"><span class="bdg b2">L2</span><span class="ty">Revenge sizing</span><span class="tm">maintenant</span></div>
            <div class="msg">Taille ×1,8 après une perte sur BTCUSD.</div>
          </div>
          <table class="tape" style="margin-top:16px">
            <tbody>
              <tr><td>11:42</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td style="text-align:right;color:var(--pkt3)">ouvert</td></tr>
              <tr><td>11:38</td><td class="sym">BTCUSD</td><td><span class="dir s">Short</span></td><td style="text-align:right">+35,00</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="phone">
        <div class="phone-time">11:42</div>
        <div class="phone-date">vendredi 5 décembre</div>
        <div class="push">
          <div class="ph"><span class="ic"></span><span class="ap">Caldra</span><span class="pt">maintenant</span></div>
          <div class="pm-t">Revenge sizing détecté</div>
          <div class="pm">Taille ×1,8 après une perte. Respire avant la suite.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="sec" id="detecteurs">
  <div class="wrap">
    <div class="sec-top">
      <div class="kick">Ce qu'on détecte</div>
      <h2>Vingt-trois comportements surveillés en direct.</h2>
      <p class="lead">Chaque règle est factuelle et chiffrée. Voici les plus parlants.</p>
    </div>
    <div class="det-grid">
      <div class="det"><span class="bdg b2">L2</span><div><div class="nm">Revenge sizing</div><div class="ds">La taille grimpe après une perte, le chemin le plus court pour exploser une journée.</div></div></div>
      <div class="det"><span class="bdg b1">L1</span><div><div class="nm">Re-entrée immédiate</div><div class="ds">Reprendre un trade quelques secondes après la sortie, l'impulsion plutôt que l'analyse.</div></div></div>
      <div class="det"><span class="bdg b3">L3</span><div><div class="nm">Drawdown du jour</div><div class="ds">Perte journalière qui approche puis franchit ta limite. Préventif à 80 %, stop à 100 %.</div></div></div>
      <div class="det"><span class="bdg b3">L3</span><div><div class="nm">Acharnement directionnel</div><div class="ds">Tu réattaques le même setup après deux pertes d'affilée, alors que l'idée est invalidée.</div></div></div>
      <div class="det"><span class="bdg b2">L2</span><div><div class="nm">Cadence qui s'emballe</div><div class="ds">L'écart entre tes entrées s'effondre pendant que tu perds, le signe du tilt.</div></div></div>
      <div class="det"><span class="bdg b2">L2</span><div><div class="nm">Sizing d'euphorie</div><div class="ds">La taille gonfle après un gain. L'excès de confiance, miroir du revenge.</div></div></div>
      <div class="det"><span class="bdg b2">L2</span><div><div class="nm">Gains rendus</div><div class="ds">Après un pic de gain, tu rends une bonne partie dans la journée.</div></div></div>
      <div class="det"><span class="bdg b1">L1</span><div><div class="nm">Hors session</div><div class="ds">Trade en dehors de tes horaires. Fatigue ou ennui, rarement de bons états.</div></div></div>
    </div>
    <p class="det-note">Et quinze autres : sur-exposition, désespoir de fin de session, empilement de positions, trade pendant les news, pertes consécutives…</p>
  </div>
</section>

<section class="sec feature alt">
  <div class="wrap row">
    <div class="app txt">
      <div class="app-bar"><span class="nm">Caldra — Règles</span></div>
      <div style="padding:18px">
        <div class="tape-h">Tes seuils</div>
        <table class="tape">
          <tbody>
            <tr><td class="sym">Risque par trade</td><td style="text-align:right;color:var(--pktx)">1,0 %</td></tr>
            <tr><td class="sym">Drawdown max / jour</td><td style="text-align:right;color:var(--pktx)">3,0 %</td></tr>
            <tr><td class="sym">Pertes consécutives</td><td style="text-align:right;color:var(--pktx)">3</td></tr>
            <tr><td class="sym">Fenêtre de session</td><td style="text-align:right;color:var(--pktx)">09:30 → 17:30</td></tr>
            <tr><td class="sym">Trades max / session</td><td style="text-align:right;color:var(--pktx)">8</td></tr>
            <tr><td class="sym">Mode prop firm</td><td style="text-align:right;color:#a78bfa">activé</td></tr>
          </tbody>
        </table>
      </div>
    </div>
    <div>
      <div class="kick">Tes règles, pas les nôtres</div>
      <h2>Tu fixes le cadre, Caldra le fait respecter.</h2>
      <p class="lead">Horaires, risque par trade, pertes consécutives, drawdown maximum. En mode prop firm, Caldra durcit automatiquement tes seuils pour coller aux contraintes de ton challenge.</p>
      <a href="/signup" class="btn cta">Commencer l'essai de 7 jours</a>
    </div>
  </div>
</section>

<section class="sec feature">
  <div class="wrap row">
    <div class="txt">
      <div class="kick">Le journal, sans le tableur</div>
      <h2>Tes statistiques se remplissent toutes seules.</h2>
      <p class="lead">Tes trades remontent directement de ta plateforme. Win rate, profit factor, courbe de capital, performance par actif : tout ce qu'un journal t'apporte, sans aucune saisie manuelle.</p>
      <a href="/signup" class="btn cta">Commencer l'essai de 7 jours</a>
    </div>
    <div class="app">
      <div class="app-bar"><span class="nm">Caldra — Journal</span></div>
      <div style="padding:18px">
        <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
          <div class="kpi"><div class="k">Win rate</div><div class="v">58%</div></div>
          <div class="kpi"><div class="k">Profit factor</div><div class="v">1,84</div></div>
          <div class="kpi"><div class="k">Gain moyen</div><div class="v">27€</div></div>
        </div>
        <div class="tape-h" style="margin-top:4px">Courbe de capital</div>
        <svg viewBox="0 0 520 120" preserveAspectRatio="none" style="width:100%;height:120px;display:block">
          <line x1="0" y1="90" x2="520" y2="90" stroke="#e7e6ef"/>
          <line x1="0" y1="50" x2="520" y2="50" stroke="#e7e6ef"/>
          <polyline points="0,96 70,82 140,88 210,64 280,70 350,46 420,34 520,20" fill="none" stroke="#7c3aed" stroke-width="2" vector-effect="non-scaling-stroke"/>
        </svg>
      </div>
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <div class="sec-top">
      <div class="kick">Comment ça marche</div>
      <h2>Configure une fois, Caldra veille ensuite.</h2>
    </div>
    <div class="steps">
      <div class="step"><h3>Connecte ta plateforme</h3><p>Connexion directe en lecture seule. Tes trades remontent tout seuls, sans aucune saisie. Caldra ne passe jamais d'ordre.</p></div>
      <div class="step"><h3>Pose tes règles</h3><p>Horaires, risque par trade, drawdown maximum. Ce sont tes standards qui sont surveillés, pas des valeurs imposées.</p></div>
      <div class="step"><h3>Trade, reçois tes alertes</h3><p>Dès qu'un pattern se déclenche, l'alerte tombe en moins d'une seconde, sur le dashboard et sur ton téléphone.</p></div>
    </div>
  </div>
</section>

<section class="sec faq" id="faq">
  <div class="wrap">
    <h2>Questions fréquentes</h2>
    <div class="qa">
      <div class="q">Quels brokers sont pris en charge ?</div>
      <div class="a">cTrader, MetaTrader 5, Interactive Brokers et Tradovate. La connexion se fait directement depuis ton compte, sans extension ni logiciel à installer.</div>
    </div>
    <div class="qa">
      <div class="q">Caldra peut-il passer des ordres sur mon compte ?</div>
      <div class="a">Non. La connexion est en lecture seule. Caldra lit tes trades pour les analyser, il ne place, ne modifie et ne ferme jamais une position.</div>
    </div>
    <div class="qa">
      <div class="q">Mes identifiants sont-ils en sécurité ?</div>
      <div class="a">Pour MetaTrader 5, tu renseignes ton mot de passe investisseur en lecture seule, chiffré en AES-256-GCM avant stockage. Pour cTrader et Interactive Brokers, la connexion passe par leur autorisation officielle : ton mot de passe principal ne transite jamais par Caldra.</div>
    </div>
    <div class="qa">
      <div class="q">Sur quels appareils je reçois les alertes ?</div>
      <div class="a">Sur le dashboard en direct, en notification push sur iOS et Android, en notification desktop, et en option via Discord et Telegram.</div>
    </div>
    <div class="qa">
      <div class="q">Qu'est-ce que Caldra fait qu'un journal ne fait pas ?</div>
      <div class="a">Il t'alerte pendant la session, au moment où le comportement dérape, pas le soir une fois la perte encaissée.</div>
    </div>
  </div>
</section>

<section class="sec final">
  <div class="wrap">
    <h2>Trade ta prochaine session sous surveillance.</h2>
    <p>Branche ton compte en lecture seule et reçois tes alertes dès la première session.</p>
    <a href="/signup" class="btn btn-lg">Commencer l'essai de 7 jours</a>
  </div>
</section>

<footer>
  <div class="wrap">
    <a href="#" class="logo" style="font-size:17px">Cald<b>ra</b></a>
    <div class="foot-links"><a href="/mentions-legales">CGU</a><a href="/confidentialite">Confidentialité</a><a href="/support">Support</a></div>
    <span class="foot-mail">contact@getcaldra.com</span>
  </div>
</footer>
`

export default function Home() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div dangerouslySetInnerHTML={{ __html: HTML }} />
    </>
  )
}
