'use client'

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
:root{
  --bg:#08080d;--bg2:#0b0b12;--panel:#0d0d1a;--panel2:#12121f;--line:#1e1e35;--line2:#2a2a44;
  --tx:#e6e8f0;--t2:#9aa0b4;--t3:#636a82;
  --v:#8b5cf6;--v2:#7c3aed;--vsoft:rgba(139,92,246,.12);
  --amber:#f5a623;--orange:#e07b2e;--red:#e2503c;--green:#49c57e;
  --sans:'Inter',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  --maxw:1120px;
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--tx);font-family:var(--sans);line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-decoration:none}
::selection{background:rgba(139,92,246,.3)}
.wrap{max-width:var(--maxw);margin:0 auto;padding:0 clamp(1.3rem,4vw,2.5rem)}

.btn{display:inline-block;background:var(--v2);color:#fff;font-size:15px;font-weight:600;padding:14px 26px;border-radius:9px;transition:background .15s}
.btn:hover{background:var(--v)}
.btn-lg{padding:16px 30px;font-size:16px}

.promo{background:var(--bg2);border-bottom:1px solid var(--line);text-align:center;font-size:13px;color:var(--t2);padding:9px 18px}
.promo b{color:var(--tx);font-weight:600}
.promo .code{font-family:var(--mono);color:var(--v);font-weight:600}

nav{position:sticky;top:0;z-index:100;height:68px;background:rgba(8,8,13,.86);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;align-items:center;justify-content:space-between;height:100%}
.logo{font-size:19px;font-weight:700;letter-spacing:-.3px;color:#fff}.logo b{color:var(--v)}
.nav-links{display:flex;gap:30px}
.nav-links a{font-size:14px;color:var(--t2)}.nav-links a:hover{color:var(--tx)}
.nav-right{display:flex;align-items:center;gap:20px}
.nav-right .login{font-size:14px;color:var(--tx)}
.nav-cta{font-size:13.5px;font-weight:600;background:var(--v2);color:#fff;padding:10px 18px;border-radius:8px}
.nav-cta:hover{background:var(--v)}

.hero{padding:clamp(3.5rem,7vw,6rem) 0 clamp(2.5rem,5vw,4rem)}
.hero h1{font-size:clamp(2.1rem,4.6vw,3.6rem);font-weight:700;line-height:1.08;letter-spacing:-1.3px;color:#fff;max-width:17ch}
.hero .sub{font-size:clamp(16px,1.6vw,18.5px);color:var(--t2);max-width:50ch;margin-top:1.5rem;line-height:1.6}
.hero-cta{margin-top:2.2rem;display:flex;align-items:center;gap:1.6rem;flex-wrap:wrap}
.hero-cta .login{font-size:15px;color:var(--t2)}.hero-cta .login:hover{color:var(--tx)}
.hero-shot{margin-top:clamp(2.8rem,5vw,4rem)}

.app{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.app-bar{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--bg2)}
.app-bar .nm{font-size:12px;font-weight:600;letter-spacing:.3px;color:var(--tx)}
.app-bar .acct{font-family:var(--mono);font-size:11px;color:var(--t3)}
.app-bar .live{margin-left:auto;display:inline-flex;align-items:center;gap:7px;font-family:var(--mono);font-size:11px;color:var(--t2)}
.app-bar .live i{width:6px;height:6px;border-radius:50%;background:var(--green);font-style:normal}
.app-grid{display:grid;grid-template-columns:1.6fr 1fr}
.app-main{padding:18px;border-right:1px solid var(--line)}
.app-side{padding:18px;background:var(--bg2)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
.kpi{background:var(--panel2);border:1px solid var(--line);border-radius:9px;padding:12px}
.kpi .k{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--t3);margin-bottom:7px}
.kpi .v{font-family:var(--mono);font-size:21px;font-weight:600;color:var(--tx)}
.kpi .v.score{color:var(--v)}
.tape-h{font-family:var(--mono);font-size:9.5px;letter-spacing:1.4px;text-transform:uppercase;color:var(--t3);margin-bottom:10px}
table.tape{width:100%;border-collapse:collapse;font-family:var(--mono);font-size:12px}
table.tape th{text-align:left;font-weight:500;font-size:8.5px;letter-spacing:1px;text-transform:uppercase;color:var(--t3);padding:0 8px 9px;border-bottom:1px solid var(--line)}
table.tape td{padding:9px 8px;border-bottom:1px solid var(--line);color:var(--t2);white-space:nowrap}
table.tape .sym{color:var(--tx);font-weight:600}
.dir{font-size:8px;letter-spacing:1px;padding:2px 5px;border-radius:3px;border:1px solid var(--line2)}
.dir.l{color:var(--green);border-color:rgba(73,197,126,.3)}
.dir.s{color:#e08a7d;border-color:rgba(224,138,125,.3)}
.side-h{font-family:var(--mono);font-size:9.5px;letter-spacing:1.4px;text-transform:uppercase;color:var(--t3);margin-bottom:14px}
.alert{padding:12px 0;border-bottom:1px solid var(--line)}.alert:last-child{border-bottom:none}
.alert .top{display:flex;align-items:center;gap:8px;margin-bottom:5px}
.alert .bdg{font-family:var(--mono);font-size:8.5px;font-weight:600;letter-spacing:.5px;padding:1px 6px;border-radius:3px}
.b1{color:var(--amber);background:rgba(245,166,35,.12)}
.b2{color:var(--orange);background:rgba(224,123,46,.14)}
.b3{color:var(--red);background:rgba(226,80,60,.16)}
.alert .ty{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--t3)}
.alert .tm{margin-left:auto;font-family:var(--mono);font-size:9.5px;color:var(--t3)}
.alert .msg{font-size:12.5px;color:var(--tx);line-height:1.45}
.alert.fresh{background:var(--vsoft);margin:0 -18px;padding:12px 18px;border-bottom:1px solid var(--line)}
.alert.fresh .flag{font-family:var(--mono);font-size:8.5px;letter-spacing:1px;text-transform:uppercase;color:var(--v);margin-top:6px}

.combo{display:grid;grid-template-columns:1fr 240px;gap:24px;align-items:center}
.phone{background:#000;border:1px solid var(--line2);border-radius:26px;padding:14px 12px 20px;position:relative}
.phone::before{content:'';position:absolute;top:9px;left:50%;transform:translateX(-50%);width:70px;height:5px;border-radius:3px;background:#1b1b2a}
.phone-time{text-align:center;font-family:var(--mono);font-size:30px;font-weight:500;color:#fff;margin:18px 0 4px}
.phone-date{text-align:center;font-size:11px;color:#8890a8;margin-bottom:20px}
.push{background:rgba(24,24,36,.92);border:1px solid var(--line2);border-radius:14px;padding:12px 13px}
.push .ph{display:flex;align-items:center;gap:8px;margin-bottom:7px}
.push .ic{width:18px;height:18px;border-radius:5px;background:var(--v2)}
.push .ap{font-size:10px;font-weight:600;letter-spacing:.3px;color:#c7cbd9}
.push .pt{margin-left:auto;font-size:9px;color:#71778c}
.push .pm-t{font-size:13px;font-weight:600;color:#fff;margin-bottom:2px}
.push .pm{font-size:12px;color:#aeb3c4;line-height:1.4}

.feature{padding:clamp(3rem,6vw,5rem) 0;border-top:1px solid var(--line)}
.feature .row{display:grid;grid-template-columns:1fr 1.15fr;gap:clamp(2rem,5vw,4.5rem);align-items:center}
.feature.alt .row{grid-template-columns:1.15fr 1fr}
.feature.alt .txt{order:2}
.feature h2{font-size:clamp(1.6rem,3vw,2.3rem);font-weight:700;letter-spacing:-.6px;line-height:1.14;color:#fff}
.feature p{font-size:16px;color:var(--t2);margin-top:1.1rem;line-height:1.65;max-width:46ch}
.feature .cta{margin-top:1.8rem}

.faq{padding:clamp(3rem,6vw,5rem) 0;border-top:1px solid var(--line)}
.faq h2{font-size:clamp(1.7rem,3vw,2.4rem);font-weight:700;letter-spacing:-.6px;color:#fff;margin-bottom:2.2rem}
.qa{border-top:1px solid var(--line);padding:1.5rem 0}.qa:last-child{border-bottom:1px solid var(--line)}
.qa .q{font-size:17px;font-weight:600;color:var(--tx)}
.qa .a{font-size:15px;color:var(--t2);margin-top:.7rem;line-height:1.65;max-width:72ch}

.final{padding:clamp(4rem,8vw,6.5rem) 0;border-top:1px solid var(--line);text-align:center}
.final h2{font-size:clamp(1.9rem,3.6vw,2.9rem);font-weight:700;letter-spacing:-.8px;color:#fff;max-width:20ch;margin:0 auto}
.final p{font-size:16px;color:var(--t2);max-width:48ch;margin:1.2rem auto 2rem}
footer{border-top:1px solid var(--line);padding:2.4rem 0}
footer .wrap{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}
.foot-links{display:flex;gap:1.6rem}.foot-links a{font-size:13px;color:var(--t3)}.foot-links a:hover{color:var(--t2)}
.foot-mail{font-family:var(--mono);font-size:12px;color:var(--t3)}

@media(max-width:900px){
  .nav-links{display:none}
  .app-grid{grid-template-columns:1fr}.app-main{border-right:none;border-bottom:1px solid var(--line)}
  .combo{grid-template-columns:1fr}.phone{max-width:260px;margin:0 auto}
  .feature .row,.feature.alt .row{grid-template-columns:1fr;gap:2rem}
  .feature.alt .txt{order:0}
}
@media(max-width:560px){
  .hero-cta{flex-direction:column;align-items:flex-start}
  footer .wrap{flex-direction:column;text-align:center}
}
`

const HTML = `
<div class="promo">
  <b>&minus;25 % à vie</b> pour les 25 premiers inscrits avec le code <span class="code">START25</span>
</div>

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
              <tr><td>11:42</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td>44 820</td><td>&mdash;</td><td style="text-align:right;color:var(--t3)">ouvert</td></tr>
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

<section class="feature" id="fonctionnement">
  <div class="wrap row">
    <div class="txt">
      <h2>L'alerte arrive pendant que la position est ouverte.</h2>
      <p>Au moment où tu augmentes ta taille après une perte, la notification tombe sur ton téléphone et sur ton écran. Tu peux encore corriger, c'est là que ça compte.</p>
      <a href="/signup" class="btn cta">Commencer l'essai de 7 jours</a>
    </div>
    <div class="combo">
      <div class="app">
        <div class="app-bar"><span class="nm">Caldra — Session</span><span class="live"><i></i>en direct</span></div>
        <div style="padding:18px">
          <div class="alert fresh" style="margin:0;border-radius:9px;border:1px solid rgba(139,92,246,.3)">
            <div class="top"><span class="bdg b2">L2</span><span class="ty">Revenge sizing</span><span class="tm">maintenant</span></div>
            <div class="msg">Taille ×1,8 après une perte sur BTCUSD.</div>
          </div>
          <table class="tape" style="margin-top:16px">
            <tbody>
              <tr><td>11:42</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td style="text-align:right;color:var(--t3)">ouvert</td></tr>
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

<section class="feature alt" id="detecteurs">
  <div class="wrap row">
    <div class="app txt" style="padding:0">
      <div class="app-bar"><span class="nm">Caldra — Règles</span></div>
      <div style="padding:18px">
        <div class="tape-h">Détecteurs actifs</div>
        <table class="tape">
          <tbody>
            <tr><td class="sym">Revenge sizing</td><td style="text-align:right"><span class="bdg b2">L2</span></td></tr>
            <tr><td class="sym">Drawdown du jour</td><td style="text-align:right"><span class="bdg b3">L3</span></td></tr>
            <tr><td class="sym">Re-entrée immédiate</td><td style="text-align:right"><span class="bdg b1">L1</span></td></tr>
            <tr><td class="sym">Acharnement directionnel</td><td style="text-align:right"><span class="bdg b3">L3</span></td></tr>
            <tr><td class="sym">Cadence qui s'emballe</td><td style="text-align:right"><span class="bdg b2">L2</span></td></tr>
            <tr><td class="sym">Hors session</td><td style="text-align:right"><span class="bdg b1">L1</span></td></tr>
          </tbody>
        </table>
      </div>
    </div>
    <div>
      <h2>Ce sont tes règles qui sont surveillées.</h2>
      <p>Horaires de session, risque par trade, pertes consécutives, drawdown maximum. Tu fixes tes seuils, Caldra veille dessus et les durcit automatiquement en mode prop firm. Vingt-trois détecteurs comportementaux en tout.</p>
      <a href="/signup" class="btn cta">Commencer l'essai de 7 jours</a>
    </div>
  </div>
</section>

<section class="feature">
  <div class="wrap row">
    <div class="txt">
      <h2>Le journal se remplit tout seul.</h2>
      <p>Tes trades remontent directement de ta plateforme. Win rate, profit factor, courbe de capital, performance par actif : les statistiques d'un journal complet, sans jamais tenir de tableur.</p>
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
          <line x1="0" y1="90" x2="520" y2="90" stroke="#1e1e35"/>
          <line x1="0" y1="50" x2="520" y2="50" stroke="#1e1e35"/>
          <polyline points="0,96 70,82 140,88 210,64 280,70 350,46 420,34 520,20" fill="none" stroke="#8b5cf6" stroke-width="2" vector-effect="non-scaling-stroke"/>
        </svg>
      </div>
    </div>
  </div>
</section>

<section class="faq" id="faq">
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
      <div class="q">Qu'est-ce que Caldra fait qu'un journal de trading ne fait pas ?</div>
      <div class="a">Il t'alerte pendant la session, au moment où le comportement dérape, pas le soir une fois la perte encaissée.</div>
    </div>
  </div>
</section>

<section class="final">
  <div class="wrap">
    <h2>Trade ta prochaine session sous surveillance.</h2>
    <p>Branche ton compte en lecture seule et reçois tes alertes dès la première session.</p>
    <a href="/signup" class="btn btn-lg">Commencer l'essai de 7 jours</a>
  </div>
</section>

<footer>
  <div class="wrap">
    <a href="#" class="logo" style="font-size:16px">Cald<b>ra</b></a>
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
