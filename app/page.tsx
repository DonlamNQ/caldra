'use client'

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
:root{
  --paper:#f2f1ec;--card:#faf9f6;
  --ink:#1b1a16;--t2:#4f4b43;--t3:#6a655b;--line:rgba(27,26,22,.15);--line2:rgba(27,26,22,.26);
  --v:#6d28d9;--v2:#5b21b6;
  --pk:#100e16;--pkline:rgba(255,255,255,.09);--pktx:#edeaf3;--pkt2:#938ba6;
  --green:#2f8f5f;--amber:#9a6b14;--red:#b23a2c;
  --disp:'Fraunces',Georgia,serif;--sans:'Inter',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  --maxw:1080px;
}
body{font-family:var(--sans);background:var(--paper);color:var(--ink);line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-decoration:none}
::selection{background:rgba(109,40,217,.15)}

.wrap{max-width:var(--maxw);margin:0 auto;padding:0 clamp(1.4rem,5vw,3rem)}
.rule{height:1px;background:var(--line)}

h2{font-family:var(--disp);font-weight:500;font-size:clamp(1.8rem,3.4vw,2.7rem);line-height:1.12;letter-spacing:-.4px;color:var(--ink)}
.lead{font-size:clamp(15px,1.4vw,17px);color:var(--t2);max-width:60ch;margin-top:1.1rem;line-height:1.7}

/* PROMO — ligne sobre, sans pastille */
.promo-bar{background:var(--ink);color:#e9e6de;font-size:13px;padding:9px 18px;text-align:center}
.promo-bar b{font-weight:600;color:#fff}
.promo-bar a{color:#c8b3f5;border-bottom:1px solid rgba(200,179,245,.4)}

/* NAV */
nav{position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:1.2rem clamp(1.4rem,5vw,3rem);background:rgba(242,241,236,.9);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.n-logo{font-family:var(--disp);font-size:23px;font-weight:600;color:var(--ink)}
.n-links{display:flex;gap:2.2rem}
.n-lk{font-size:14px;color:var(--t2)}.n-lk:hover{color:var(--ink)}
.n-r{display:flex;gap:1.3rem;align-items:center}
.n-login{font-size:14px;color:var(--ink)}
.n-signup{font-size:14px;font-weight:500;color:#fff;background:var(--v);padding:9px 17px;border-radius:7px}
.n-signup:hover{background:var(--v2)}

/* HERO */
.hero{padding-top:clamp(3.5rem,7vw,5.5rem);padding-bottom:clamp(3rem,6vw,4.5rem)}
.hero-grid{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(2.5rem,5vw,5rem);align-items:center}
.hero h1{font-family:var(--disp);font-weight:500;font-size:clamp(2.5rem,5.2vw,4.2rem);line-height:1.04;letter-spacing:-1.4px;color:var(--ink)}
.hero h1 em{font-style:normal;color:var(--v)}
.hero-sub{font-size:clamp(16px,1.5vw,18px);color:var(--t2);max-width:44ch;line-height:1.65;margin-top:1.8rem}
.hero-ctas{display:flex;gap:1.6rem;align-items:center;flex-wrap:wrap;margin-top:2.2rem}
.btn-pri{display:inline-flex;align-items:center;background:var(--v);color:#fff;font-size:15px;font-weight:500;padding:13px 24px;border-radius:8px}
.btn-pri:hover{background:var(--v2)}
.btn-link{font-size:15px;color:var(--ink);border-bottom:1px solid var(--line2);padding-bottom:3px}
.btn-link:hover{border-color:var(--v)}
.hero-note{margin-top:2.3rem;font-family:var(--mono);font-size:12px;color:var(--t3);letter-spacing:.2px}

/* CAPTURE PRODUIT (sombre, posée sur la page claire) */
.shot{background:var(--pk);border:1px solid var(--line2);border-radius:10px;overflow:hidden}
.sh-bar{display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid var(--pkline)}
.sh-name{font-family:var(--mono);font-size:10.5px;letter-spacing:2px;color:var(--pkt2)}
.sh-clock{margin-left:auto;font-family:var(--mono);font-size:10.5px;color:var(--pkt2)}
.sh-stats{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid var(--pkline)}
.sh-stats>div{padding:14px 16px;border-right:1px solid var(--pkline)}.sh-stats>div:last-child{border-right:none}
.sh-k{display:block;font-family:var(--mono);font-size:8.5px;letter-spacing:1.2px;text-transform:uppercase;color:var(--pkt2);margin-bottom:6px}
.sh-v{font-family:var(--mono);font-size:20px;font-weight:500;color:var(--pktx)}
.sh-feed{padding:4px 16px 14px}
.sh-al{padding:12px 0;border-bottom:1px solid var(--pkline)}.sh-al:last-child{border-bottom:none}
.sh-al .t{display:flex;align-items:center;gap:9px}
.sh-al .lv{font-family:var(--mono);font-size:9px;letter-spacing:.6px;padding:1px 6px;border-radius:3px;color:#e7b45a;background:rgba(154,107,20,.26)}
.sh-al .lv.l1{color:var(--pkt2);background:rgba(255,255,255,.08)}
.sh-al .ty{font-family:var(--mono);font-size:9.5px;letter-spacing:1px;text-transform:uppercase;color:var(--pkt2)}
.sh-al .tm{margin-left:auto;font-family:var(--mono);font-size:10px;color:var(--pkt2)}
.sh-al .m{font-size:12.5px;color:var(--pktx);margin-top:5px}

/* SECTION */
.sec{padding:clamp(3.5rem,7vw,5.5rem) 0}

/* CONSTAT */
.constat{display:grid;grid-template-columns:1fr 1fr;gap:clamp(2rem,5vw,4rem);margin-top:2.6rem;align-items:start}
.cst-col h3{font-size:15px;font-weight:600;color:var(--ink);margin-bottom:1.2rem;padding-bottom:.9rem;border-bottom:1px solid var(--line)}
.cst-col.now h3{color:var(--v)}
.cst-li{font-size:15px;color:var(--t2);padding:.7rem 0}
.cst-col.now .cst-li{color:var(--ink)}

/* DETECTEURS — liste, sans numéros ni surtitre */
.det{margin-top:2.6rem;border-top:1px solid var(--line)}
.det-row{display:grid;grid-template-columns:1fr auto;gap:1.4rem;align-items:baseline;padding:1.4rem 0;border-bottom:1px solid var(--line)}
.det-name{font-family:var(--disp);font-size:clamp(18px,2vw,21px);font-weight:500;color:var(--ink)}
.det-desc{font-size:14px;color:var(--t2);margin-top:5px;max-width:66ch;line-height:1.6}
.det-lv{font-family:var(--mono);font-size:10.5px;letter-spacing:.5px;color:var(--t3);white-space:nowrap;align-self:center}
.det-more{margin-top:1.6rem;font-size:14px;color:var(--t3)}

/* ALERTES */
.split{display:grid;grid-template-columns:1fr 1fr;gap:clamp(2.5rem,6vw,5rem);align-items:center}
.notif-stack{display:flex;flex-direction:column;gap:14px}
.notif{background:var(--pk);border:1px solid var(--pkline);border-radius:10px;padding:15px 17px;display:flex;gap:14px;align-items:flex-start}
.notif .nb{flex:1}
.notif-app{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--pkt2);margin-bottom:5px}
.notif-t{font-size:14px;font-weight:600;color:#fff;margin-bottom:3px}
.notif-m{font-size:12.5px;color:var(--pkt2);line-height:1.5}
.notif-time{font-family:var(--mono);font-size:10px;color:var(--pkt2);white-space:nowrap}
.chan-list{margin-top:1.8rem;display:flex;flex-direction:column;gap:.9rem}
.chan{font-size:15px;color:var(--t2)}

/* COMMENT — liste verticale, pas 3 blocs */
.steps{margin-top:2.4rem;border-top:1px solid var(--line)}
.step{display:grid;grid-template-columns:200px 1fr;gap:2rem;padding:1.6rem 0;border-bottom:1px solid var(--line)}
.step-h{font-family:var(--disp);font-size:19px;font-weight:500;color:var(--ink)}
.step-d{font-size:14.5px;color:var(--t2);line-height:1.65}

/* TÉMOIGNAGES */
.quotes{margin-top:2.4rem}
.quote{padding:2rem 0;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr auto;gap:2rem;align-items:end}
.quote:last-child{border-bottom:1px solid var(--line)}
.quote-q{font-family:var(--disp);font-size:clamp(18px,2.2vw,23px);font-weight:400;line-height:1.4;color:var(--ink);max-width:30ch}
.quote-a{font-size:13px;color:var(--t3);text-align:right;line-height:1.6;white-space:nowrap}
.quote-a b{display:block;color:var(--ink);font-weight:600}

/* TARIFS */
.pricing{display:grid;grid-template-columns:1fr 1fr;gap:1.4rem;margin-top:2.6rem;max-width:820px}
.plan{border:1px solid var(--line);border-radius:12px;padding:clamp(1.8rem,3vw,2.3rem);background:var(--card)}
.plan-max{border-color:var(--v);border-width:1.5px}
.plan-lab{font-size:13px;font-weight:600;letter-spacing:.5px;color:var(--t3)}
.plan-max .plan-lab{color:var(--v)}
.plan-price{font-family:var(--disp);font-size:44px;font-weight:500;color:var(--ink);margin:1rem 0 .2rem;display:flex;align-items:baseline;gap:5px;flex-wrap:wrap}
.plan-price sup{font-size:21px}.plan-price sub{font-family:var(--sans);font-size:14px;font-weight:400;color:var(--t2)}
.plan-strike{font-family:var(--sans);font-size:18px;color:var(--t3);text-decoration:line-through}
.plan-tag{font-size:14px;color:var(--t2);line-height:1.6;padding:1.2rem 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:1.3rem 0}
.plan-features{list-style:none;margin-bottom:1.7rem}
.plan-features li{font-size:14px;color:var(--t2);padding:.5rem 0;padding-left:1.3rem;position:relative}
.plan-features li::before{content:'';position:absolute;left:0;top:.95rem;width:7px;height:7px;border:1.5px solid var(--v);border-radius:50%}
.plan-hi{color:var(--ink);font-weight:500}
.plan-btn{display:block;text-align:center;padding:13px;border-radius:8px;font-size:14.5px;font-weight:500}
.plan-btn-sec{border:1px solid var(--line2);color:var(--ink)}.plan-btn-sec:hover{border-color:var(--v)}
.plan-btn-pri{background:var(--v);color:#fff}.plan-btn-pri:hover{background:var(--v2)}
.price-note{margin-top:1.6rem;font-size:13px;color:var(--t3)}

/* HISTOIRE */
.story{max-width:62ch}
.story-p{font-family:var(--disp);font-size:clamp(17px,1.8vw,20px);font-weight:400;line-height:1.6;color:var(--t2);margin-bottom:1.3rem}
.story-end{font-family:var(--disp);font-size:clamp(21px,2.6vw,27px);color:var(--ink);line-height:1.35;margin-top:.4rem}
.story-end em{font-style:normal;color:var(--v)}

/* FINAL */
.fcta{padding:clamp(5rem,9vw,7rem) 0}
.fcta h2{font-size:clamp(2rem,4.2vw,3.2rem);max-width:18ch}
.fcta h2 em{font-style:normal;color:var(--v)}
.fcta-sub{font-size:16px;color:var(--t2);max-width:48ch;margin:1.4rem 0 2rem;line-height:1.6}
.fcta-login{margin-top:1.2rem;font-size:14px;color:var(--t3)}.fcta-login a{color:var(--v)}

/* FOOTER */
footer{border-top:1px solid var(--line);padding:2.4rem 0}
.foot-in{display:flex;justify-content:space-between;align-items:center;gap:1.2rem;flex-wrap:wrap}
.foot-logo{font-family:var(--disp);font-size:18px;font-weight:600;color:var(--ink)}
.foot-links{display:flex;gap:1.8rem}
.foot-lk{font-size:13.5px;color:var(--t3)}.foot-lk:hover{color:var(--ink)}
.foot-email{font-family:var(--mono);font-size:12.5px;color:var(--t3)}

@media(max-width:900px){
  .n-links{display:none}
  .hero-grid{grid-template-columns:1fr;gap:3rem}
  .constat,.split,.pricing{grid-template-columns:1fr}
  .step{grid-template-columns:1fr;gap:.5rem}
  .quote{grid-template-columns:1fr;gap:.8rem}.quote-a{text-align:left}
}
@media(max-width:560px){
  .hero-ctas{flex-direction:column;align-items:flex-start}
  .foot-in{flex-direction:column;text-align:center}
}
`

const HTML = `
<div class="promo-bar">
  <b>&minus;25 % à vie</b> pour les 25 premiers inscrits, avec le code START25 &nbsp; <a href="/signup">En profiter</a>
</div>

<nav>
  <a href="#" class="n-logo">Caldra</a>
  <div class="n-links">
    <a class="n-lk" href="#constat">Le constat</a>
    <a class="n-lk" href="#detecteurs">Détecteurs</a>
    <a class="n-lk" href="#alertes">Alertes</a>
    <a class="n-lk" href="#tarifs">Tarifs</a>
  </div>
  <div class="n-r">
    <a href="/login" class="n-login">Connexion</a>
    <a href="/signup" class="n-signup">S'inscrire</a>
  </div>
</nav>

<header class="hero wrap">
  <div class="hero-grid">
    <div>
      <h1>Ce qui te ruine, ce n'est pas le marché. <em>C'est toi.</em></h1>
      <p class="hero-sub">Caldra surveille ton comportement pendant la session et te prévient avant la faute : revenge sizing, re-entrées impulsives, overtrading, drawdown. En direct, pas le soir une fois le mal fait.</p>
      <div class="hero-ctas">
        <a href="/signup" class="btn-pri">Commencer l'essai</a>
        <a href="/login" class="btn-link">J'ai déjà un compte</a>
      </div>
      <p class="hero-note">cTrader, MetaTrader 5, Interactive Brokers. Connexion en lecture seule.</p>
    </div>

    <div class="shot">
      <div class="sh-bar">
        <span class="sh-name">CALDRA SESSION</span>
        <span class="sh-clock">11:06</span>
      </div>
      <div class="sh-stats">
        <div><span class="sh-k">Score</span><span class="sh-v">82</span></div>
        <div><span class="sh-k">P&amp;L</span><span class="sh-v">+125</span></div>
        <div><span class="sh-k">Trades</span><span class="sh-v">3</span></div>
        <div><span class="sh-k">Win</span><span class="sh-v">67%</span></div>
      </div>
      <div class="sh-feed">
        <div class="sh-al"><div class="t"><span class="lv">L2</span><span class="ty">Revenge sizing</span><span class="tm">11:42</span></div><div class="m">Taille ×1,8 après une perte sur BTCUSD.</div></div>
        <div class="sh-al"><div class="t"><span class="lv l1">L1</span><span class="ty">Re-entrée rapide</span><span class="tm">11:40</span></div><div class="m">Repositionné 38 secondes après ta sortie.</div></div>
        <div class="sh-al"><div class="t"><span class="lv l1">L1</span><span class="ty">Hors session</span><span class="tm">09:58</span></div><div class="m">Entrée avant l'ouverture de ta fenêtre (09:30).</div></div>
      </div>
    </div>
  </div>
</header>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap" id="constat">
  <h2>Le journal regarde en arrière. Caldra veille <em>pendant</em>.</h2>
  <p class="lead">Un journal de trading te montre tes erreurs le soir, quand tout est joué. Caldra tourne en pleine session et te prévient à l'instant où ça dérape.</p>
  <div class="constat">
    <div class="cst-col">
      <h3>Un journal classique</h3>
      <div class="cst-li">Tu relis ta session une fois rentré chez toi</div>
      <div class="cst-li">Tu repères l'erreur quand le mal est déjà fait</div>
      <div class="cst-li">Aucun garde-fou pendant que tu trades</div>
      <div class="cst-li">Le constat arrive trop tard pour servir</div>
    </div>
    <div class="cst-col now">
      <h3>Avec Caldra</h3>
      <div class="cst-li">L'analyse tourne pendant la session</div>
      <div class="cst-li">Tu es prévenu au moment où ça dérape</div>
      <div class="cst-li">Un signal t'arrête avant les dégâts</div>
      <div class="cst-li">Tu corriges à chaud, pas le lendemain</div>
    </div>
  </div>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap" id="detecteurs">
  <h2>Ton empreinte comportementale, lue en direct</h2>
  <p class="lead">Chaque trader a des signaux quand il commence à dérailler. Caldra en surveille vingt-trois. Chaque règle est factuelle et chiffrée, jamais un conseil vague.</p>
  <div class="det">
    <div class="det-row"><div><div class="det-name">Revenge sizing</div><div class="det-desc">La taille grimpe après une perte, le chemin le plus court pour exploser une journée.</div></div><span class="det-lv">Niveau 2</span></div>
    <div class="det-row"><div><div class="det-name">Re-entrée immédiate</div><div class="det-desc">Reprendre un trade quelques secondes après la sortie. L'impulsion, pas l'analyse.</div></div><span class="det-lv">Niveau 1</span></div>
    <div class="det-row"><div><div class="det-name">Drawdown du jour</div><div class="det-desc">Perte journalière qui approche puis franchit ta limite. Préventif à 80 %, stop à 100 %.</div></div><span class="det-lv">Niveau 3</span></div>
    <div class="det-row"><div><div class="det-name">Acharnement directionnel</div><div class="det-desc">Tu réattaques le même setup après deux pertes d'affilée, alors que l'idée est invalidée.</div></div><span class="det-lv">Niveau 3</span></div>
    <div class="det-row"><div><div class="det-name">Cadence qui s'emballe</div><div class="det-desc">L'écart entre tes entrées s'effondre pendant que tu perds, le signe du tilt.</div></div><span class="det-lv">Niveau 2</span></div>
    <div class="det-row"><div><div class="det-name">Hors session</div><div class="det-desc">Trade en dehors de tes horaires. Fatigue, ennui ou opportunisme, rarement de bons états.</div></div><span class="det-lv">Niveau 1</span></div>
  </div>
  <p class="det-more">Et dix-sept autres : sizing d'euphorie, sur-exposition, désespoir de fin de session, gains rendus, empilement de positions, trade pendant les news.</p>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap" id="alertes">
  <div class="split">
    <div>
      <h2>L'alerte qu'aucun journal n'a, en moins d'une seconde</h2>
      <p class="lead">Dès qu'un pattern dangereux est repéré, tu reçois une notification sur ton téléphone et sur ton écran, pendant que tu peux encore corriger.</p>
      <div class="chan-list">
        <div class="chan">Push iOS et Android (Web Push)</div>
        <div class="chan">Notification desktop : Chrome, Safari, Firefox</div>
        <div class="chan">Webhook Discord et alertes Telegram</div>
      </div>
    </div>
    <div class="notif-stack">
      <div class="notif"><div class="nb"><div class="notif-app">Caldra</div><div class="notif-t">Stop, drawdown max atteint</div><div class="notif-m">P&amp;L session &minus;€420 (&minus;4,2 %). Coupe maintenant.</div></div><span class="notif-time">maintenant</span></div>
      <div class="notif"><div class="nb"><div class="notif-app">Caldra</div><div class="notif-t">Revenge sizing détecté</div><div class="notif-m">Sizing ×2,1 après une perte, 1,4 lot contre 0,67.</div></div><span class="notif-time">3 min</span></div>
      <div class="notif"><div class="nb"><div class="notif-app">Caldra</div><div class="notif-t">Re-entrée rapide</div><div class="notif-m">87 secondes après la clôture, ton minimum est de 120.</div></div><span class="notif-time">11 min</span></div>
    </div>
  </div>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap">
  <h2>Configure une fois, il veille ensuite</h2>
  <div class="steps">
    <div class="step"><div class="step-h">Connecte ta plateforme</div><div class="step-d">Connexion directe en lecture seule. Tes trades remontent tout seuls, sans aucune saisie. Caldra ne passe jamais d'ordre, il observe.</div></div>
    <div class="step"><div class="step-h">Pose tes règles</div><div class="step-d">Horaires, risque par trade, drawdown maximum. Ce sont tes standards qui sont surveillés, pas des valeurs génériques imposées.</div></div>
    <div class="step"><div class="step-h">Trade, Caldra veille</div><div class="step-d">Dès qu'un pattern se déclenche, l'alerte tombe en moins d'une seconde, sur le dashboard et sur ton téléphone.</div></div>
  </div>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap">
  <h2>Ce qu'en disent les premiers utilisateurs</h2>
  <div class="quotes">
    <div class="quote"><div class="quote-q">« J'ai rendu trois semaines de gains en une après-midi à cause du tilt. Cet outil, je l'attendais depuis longtemps. »</div><div class="quote-a"><b>Thomas M.</b>Forex, 3 ans</div></div>
    <div class="quote"><div class="quote-q">« Je ne savais même pas que je faisais du revenge sizing. De l'intérieur, ça ne se voit pas. »</div><div class="quote-a"><b>KrazoliFX</b>CFD, Paris</div></div>
    <div class="quote"><div class="quote-q">« Mon journal me le disait toujours après coup. Là, l'alerte est arrivée pendant ma session. »</div><div class="quote-a"><b>Kevin L.</b>Forex, Lyon</div></div>
  </div>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap" id="tarifs">
  <h2>Deux formules. Rentabilisées au premier trade évité.</h2>
  <p class="lead">&minus;25 % à vie pour les 25 premiers inscrits. Essai de 7 jours, carte requise, débit à J+7 sauf résiliation.</p>
  <div class="pricing">
    <div class="plan">
      <div class="plan-lab">Pro</div>
      <div class="plan-price"><sup>€</sup>14,25<sub>/mois</sub> <span class="plan-strike">19€</span></div>
      <div class="plan-tag">La surveillance comportementale complète, avec alerte immédiate dès qu'un pattern dangereux apparaît.</div>
      <ul class="plan-features">
        <li>14 détecteurs comportementaux</li>
        <li>Dashboard temps réel</li>
        <li>Alertes push et Discord</li>
        <li>Journal et statistiques (win rate, profit factor)</li>
        <li>Rapport mensuel</li>
        <li>Historique illimité</li>
      </ul>
      <a href="/signup?plan=pro" class="plan-btn plan-btn-sec">Essayer 7 jours</a>
    </div>
    <div class="plan plan-max">
      <div class="plan-lab">Max</div>
      <div class="plan-price"><sup>€</sup>21,75<sub>/mois</sub> <span class="plan-strike">29€</span></div>
      <div class="plan-tag">Tout le plan Pro, avec la détection la plus poussée et un suivi hebdomadaire.</div>
      <ul class="plan-features">
        <li class="plan-hi">23 détecteurs comportementaux</li>
        <li class="plan-hi">Règles configurables (seuils et activation)</li>
        <li class="plan-hi">Mode prop firm (FTMO, FundedNext)</li>
        <li class="plan-hi">Débriefs IA : jour, semaine, mois</li>
        <li class="plan-hi">Alertes Telegram</li>
        <li class="plan-hi">Rapport hebdomadaire</li>
      </ul>
      <a href="/signup?plan=max" class="plan-btn plan-btn-pri">Essayer 7 jours</a>
    </div>
  </div>
  <p class="price-note">7 jours d'essai, carte bancaire requise, débit automatique à J+7 sauf résiliation.</p>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="sec wrap">
  <div class="story">
    <p class="story-p">La psychologie de trader ne s'apprend pas dans un livre. Elle se construit sous les graphiques, dans la pression des positions ouvertes, dans le silence des pertes encaissées.</p>
    <p class="story-p">On peut tout lire, tout comprendre, mémoriser chaque biais. Et se retrouver exactement dans le même état la session suivante, face au même graphique, à refaire la même chose.</p>
    <p class="story-p">Caldra n'est pas là pour changer ta nature. Il est là pour ce moment précis où un signal extérieur change tout.</p>
    <div class="story-end">La discipline ne se force pas. <em>Elle se protège.</em></div>
  </div>
</section>

<div class="wrap"><div class="rule"></div></div>

<section class="fcta wrap">
  <h2>Ton prochain tilt <em>peut être le dernier</em>.</h2>
  <p class="fcta-sub">Branche ton compte et trade ta prochaine session sous surveillance. Essai de 7 jours.</p>
  <a href="/signup" class="btn-pri">Commencer l'essai</a>
  <p class="fcta-login"><a href="/login">Déjà un compte ? Connexion</a></p>
</section>

<footer>
  <div class="wrap foot-in">
    <div class="foot-logo">Caldra</div>
    <div class="foot-links">
      <a href="/mentions-legales" class="foot-lk">CGU</a>
      <a href="/confidentialite" class="foot-lk">Confidentialité</a>
      <a href="/support" class="foot-lk">Support</a>
    </div>
    <div class="foot-email">contact@getcaldra.com</div>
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
