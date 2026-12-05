'use client'

import { useEffect } from 'react'

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
:root{
  /* éditorial clair — fond papier, encre chaude, violet de marque en accent */
  --paper:#f4f0e8;--paper2:#efe9dd;--card:#faf7f0;
  --ink:#1a1613;--t2:#5f574d;--t3:#8c8375;--line:rgba(26,22,19,.14);--line2:rgba(26,22,19,.22);
  --v:#6d28d9;--v2:#7c3aed;--va:rgba(109,40,217,.08);--vb:rgba(109,40,217,.26);
  /* captures du produit = vrai écran sombre */
  --pk:#0f0d16;--pk2:#17131f;--pkline:rgba(255,255,255,.08);--pktx:#ece9f4;--pkt2:#9b94ab;
  --green:#2f9e68;--amber:#b7791f;--red:#c0392b;
  --disp:'Fraunces',Georgia,serif;--sans:'Inter',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  --maxw:1120px;
}
body{font-family:var(--sans);background:var(--paper);color:var(--ink);line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-decoration:none}
::selection{background:rgba(109,40,217,.16)}
.mono{font-family:var(--mono);font-variant-numeric:tabular-nums}

[data-reveal]{opacity:0;transform:translateY(22px);transition:opacity .8s cubic-bezier(.16,1,.3,1),transform .8s cubic-bezier(.16,1,.3,1)}
[data-reveal].in{opacity:1;transform:none}

.wrap{max-width:var(--maxw);margin:0 auto;padding:0 clamp(1.4rem,5vw,3rem)}
.rule{height:1px;background:var(--line)}

/* eyebrow + headings */
.eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:var(--v);display:inline-flex;align-items:center;gap:9px}
.eyebrow::before{content:'';width:22px;height:1px;background:var(--v);opacity:.5}
.h2{font-family:var(--disp);font-weight:500;font-size:clamp(1.9rem,3.6vw,3rem);line-height:1.08;letter-spacing:-.4px;color:var(--ink);margin-top:1.3rem}
.h2 em{font-style:italic;color:var(--v)}
.lead{font-size:clamp(15px,1.4vw,17.5px);color:var(--t2);max-width:600px;margin-top:1.3rem;line-height:1.7}

/* PROMO */
.promo-bar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 16px;background:var(--ink);color:#f4f0e8;font-size:12.5px;padding:8px 18px;text-align:center}
.promo-bar b{font-weight:600;color:#fff}
.promo-badge{font-family:var(--mono);font-size:9.5px;letter-spacing:1.5px;text-transform:uppercase;color:#d9c9ff;border:1px solid rgba(255,255,255,.28);border-radius:3px;padding:3px 9px}
.promo-xtra{opacity:.75}
.promo-code{cursor:pointer;font-family:var(--mono);font-size:12px;color:#fff;background:rgba(255,255,255,.1);border:1px dashed rgba(255,255,255,.45);border-radius:4px;padding:3px 10px;letter-spacing:1px;display:inline-flex;align-items:center;gap:6px}
.promo-code:hover{background:rgba(255,255,255,.18)}
.promo-code.copied{background:var(--v2);border-color:var(--v2)}
.promo-code svg{width:11px;height:11px}
.promo-cta{font-weight:600;font-size:12px;background:#fff;color:var(--v);border-radius:4px;padding:5px 13px}

/* NAV */
nav{position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:1.15rem clamp(1.4rem,5vw,3rem);background:rgba(244,240,232,.86);backdrop-filter:blur(10px);border-bottom:1px solid var(--line);transition:transform .4s cubic-bezier(.16,1,.3,1)}
nav.nav-hidden{transform:translateY(-110%)}
.n-logo{font-family:var(--disp);font-size:22px;font-weight:600;letter-spacing:-.3px;color:var(--ink)}
.n-logo span{color:var(--v)}
.n-links{display:flex;gap:2.2rem}
.n-lk{font-size:13.5px;color:var(--t2);transition:color .15s}.n-lk:hover{color:var(--ink)}
.n-r{display:flex;gap:1rem;align-items:center}
.n-login{font-size:13.5px;color:var(--ink)}
.n-signup{font-size:13.5px;font-weight:500;color:#fff;background:var(--v);padding:9px 17px;border-radius:7px;transition:all .15s}
.n-signup:hover{background:var(--v2)}

/* HERO */
.hero{padding-top:clamp(3.5rem,7vw,6rem);padding-bottom:clamp(2.5rem,5vw,4rem)}
.hero-grid{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(2.5rem,5vw,5rem);align-items:center}
.hero h1{font-family:var(--disp);font-weight:500;font-size:clamp(2.6rem,5.4vw,4.6rem);line-height:1.02;letter-spacing:-1.5px;color:var(--ink);margin:1.7rem 0}
.hero h1 em{font-style:italic;color:var(--v)}
.hero-sub{font-size:clamp(16px,1.5vw,18.5px);color:var(--t2);max-width:460px;line-height:1.65}
.hero-ctas{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:2.1rem}
.btn-pri{display:inline-flex;align-items:center;gap:8px;background:var(--v);color:#fff;font-size:14.5px;font-weight:500;padding:14px 24px;border-radius:8px;transition:all .16s}
.btn-pri:hover{background:var(--v2);transform:translateY(-1px)}
.btn-link{font-size:14.5px;color:var(--ink);display:inline-flex;align-items:center;gap:7px;border-bottom:1px solid var(--line2);padding-bottom:3px;transition:border-color .15s}
.btn-link:hover{border-color:var(--v)}
.hero-trust{display:flex;gap:1.4rem;margin-top:2.1rem;flex-wrap:wrap;font-family:var(--mono);font-size:11.5px;letter-spacing:.3px;color:var(--t3)}
.hero-trust span{display:inline-flex;align-items:center;gap:7px}
.hero-trust i{width:5px;height:5px;border-radius:50%;background:var(--v);font-style:normal}

/* PRODUCT SCREENSHOT (dark, posé sur la page claire) */
.shot{background:var(--pk);border:1px solid var(--line2);border-radius:12px;overflow:hidden;box-shadow:14px 18px 0 -2px var(--paper2),14px 18px 0 -1px var(--line)}
.sh-bar{display:flex;align-items:center;gap:11px;padding:12px 15px;border-bottom:1px solid var(--pkline)}
.sh-name{font-family:var(--mono);font-size:10px;letter-spacing:2.5px;color:var(--pkt2);font-weight:500}
.sh-date{font-family:var(--mono);font-size:9.5px;letter-spacing:.5px;color:var(--pkt2);opacity:.7}
.sh-live{margin-left:auto;display:inline-flex;align-items:center;gap:7px;font-family:var(--mono);font-size:9.5px;letter-spacing:1px;text-transform:uppercase;color:#a78bfa}
.sh-live i{width:6px;height:6px;border-radius:50%;background:#a78bfa;box-shadow:0 0 7px #a78bfa;animation:pulse 1.7s infinite;font-style:normal}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
.sh-stats{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid var(--pkline)}
.sh-stats>div{padding:13px 15px;border-right:1px solid var(--pkline)}.sh-stats>div:last-child{border-right:none}
.sh-k{display:block;font-family:var(--mono);font-size:8.5px;letter-spacing:1.3px;text-transform:uppercase;color:var(--pkt2);margin-bottom:6px}
.sh-v{font-family:var(--mono);font-size:19px;font-weight:500;color:var(--pktx);letter-spacing:-.5px}
.sh-feed{padding:3px 15px 12px}
.sh-al{display:flex;gap:11px;padding:11px 0;border-bottom:1px solid var(--pkline)}.sh-al:last-child{border-bottom:none}
.sh-al .bar{width:2px;border-radius:2px;flex-shrink:0}
.sh-al .bar.l2{background:var(--amber)}.sh-al .bar.l1{background:var(--pkt2)}
.sh-al .t{display:flex;align-items:center;gap:8px}
.sh-al .lv{font-family:var(--mono);font-size:8.5px;font-weight:500;letter-spacing:.8px;padding:1px 5px;border-radius:3px;color:#f0c36b;background:rgba(183,121,31,.22)}
.sh-al .lv.l1{color:var(--pkt2);background:rgba(255,255,255,.07)}
.sh-al .ty{font-family:var(--mono);font-size:9px;letter-spacing:1.2px;text-transform:uppercase;color:var(--pkt2)}
.sh-al .tm{margin-left:auto;font-family:var(--mono);font-size:9.5px;color:var(--pkt2);opacity:.7}
.sh-al .m{font-size:12px;color:var(--pktx);margin-top:4px;line-height:1.4}

/* SECTION */
.sec{padding:clamp(3.5rem,7vw,6rem) 0}
.sec-head{max-width:720px}

/* LOGOS */
.logos{display:flex;align-items:center;gap:clamp(1.3rem,4vw,3rem);flex-wrap:wrap;padding:2rem 0}
.logos-lbl{font-family:var(--mono);font-size:10.5px;letter-spacing:1.5px;text-transform:uppercase;color:var(--t3)}
.logo-item{font-family:var(--disp);font-size:17px;color:var(--t2);font-style:italic}

/* CONSTAT (deux colonnes éditoriales) */
.constat{display:grid;grid-template-columns:1fr 1fr;gap:clamp(2rem,5vw,4.5rem);margin-top:3rem;align-items:start}
.cst-col h3{font-family:var(--mono);font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--t3);margin-bottom:1.4rem;padding-bottom:1rem;border-bottom:1px solid var(--line)}
.cst-col.now h3{color:var(--v)}
.cst-li{font-size:15.5px;color:var(--t2);padding:.75rem 0;display:flex;gap:12px;align-items:baseline}
.cst-li::before{content:'—';color:var(--t3);flex-shrink:0}
.cst-col.now .cst-li{color:var(--ink)}
.cst-col.now .cst-li::before{content:'→';color:var(--v)}

/* DETECTEURS — liste éditoriale numérotée */
.det{margin-top:3rem;border-top:1px solid var(--line)}
.det-row{display:grid;grid-template-columns:52px 1fr auto;gap:1.4rem;align-items:baseline;padding:1.5rem 0;border-bottom:1px solid var(--line)}
.det-num{font-family:var(--mono);font-size:13px;color:var(--t3)}
.det-name{font-family:var(--disp);font-size:clamp(18px,2vw,22px);font-weight:500;color:var(--ink)}
.det-desc{font-size:14px;color:var(--t2);margin-top:5px;max-width:62ch;line-height:1.6}
.det-lv{font-family:var(--mono);font-size:10px;letter-spacing:1px;text-transform:uppercase;padding:3px 9px;border-radius:4px;white-space:nowrap;align-self:center}
.lv1{color:var(--t3);border:1px solid var(--line2)}
.lv2{color:var(--amber);border:1px solid rgba(183,121,31,.4)}
.lv3{color:var(--red);border:1px solid rgba(192,57,43,.4)}
.det-more{margin-top:1.8rem;font-size:14px;color:var(--t3);font-style:italic}

/* ALERTES — notifs sombres (produit) sur page claire */
.split{display:grid;grid-template-columns:1fr 1fr;gap:clamp(2.5rem,6vw,5rem);align-items:center;margin-top:1rem}
.notif-stack{display:flex;flex-direction:column;gap:14px}
.notif{background:var(--pk);border:1px solid var(--pkline);border-radius:12px;padding:15px 17px;display:flex;gap:13px;align-items:flex-start}
.notif .nb{flex:1}
.notif-app{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--pkt2);margin-bottom:5px}
.notif-t{font-size:14px;font-weight:600;color:#fff;margin-bottom:3px}
.notif-m{font-size:12.5px;color:var(--pkt2);line-height:1.5}
.notif-time{font-family:var(--mono);font-size:10px;color:var(--pkt2);opacity:.6;white-space:nowrap}
.notif .nbar{width:3px;border-radius:3px;align-self:stretch;flex-shrink:0}
.nbar.n3{background:var(--red)}.nbar.n2{background:var(--amber)}.nbar.n1{background:var(--pkt2)}
.chan-list{margin-top:2rem;display:flex;flex-direction:column;gap:1rem}
.chan{font-size:14.5px;color:var(--t2);display:flex;gap:12px;align-items:baseline}
.chan::before{content:'·';color:var(--v);font-weight:700;flex-shrink:0}

/* STEPS — numéroté éditorial, pas de cartes */
.steps{margin-top:3rem;display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(1.5rem,4vw,3rem)}
.step{border-top:2px solid var(--ink);padding-top:1.3rem}
.step-n{font-family:var(--mono);font-size:12px;color:var(--v);letter-spacing:1px}
.step-h{font-family:var(--disp);font-size:21px;font-weight:500;color:var(--ink);margin:1rem 0 .7rem}
.step-d{font-size:14px;color:var(--t2);line-height:1.65}

/* TÉMOIGNAGES — citations éditoriales */
.quotes{margin-top:3rem;display:flex;flex-direction:column;gap:0}
.quote{padding:2.3rem 0;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr auto;gap:2rem;align-items:end}
.quote:last-child{border-bottom:1px solid var(--line)}
.quote-q{font-family:var(--disp);font-size:clamp(19px,2.4vw,26px);font-weight:400;font-style:italic;line-height:1.35;color:var(--ink);max-width:28ch}
.quote-q b{font-style:normal;font-weight:600;color:var(--v)}
.quote-a{font-family:var(--mono);font-size:11px;letter-spacing:.5px;color:var(--t3);text-align:right;line-height:1.7;white-space:nowrap}
.quote-a b{display:block;color:var(--ink);font-weight:500;font-size:12px}

/* TARIFS */
.pricing{display:grid;grid-template-columns:1fr 1fr;gap:1.6rem;margin-top:3rem;max-width:860px}
.plan{border:1px solid var(--line);border-radius:14px;padding:clamp(1.8rem,3vw,2.4rem);background:var(--card)}
.plan-max{border-color:var(--vb);background:#fbf9f3;position:relative}
.plan-pop{position:absolute;top:-11px;left:clamp(1.8rem,3vw,2.4rem);font-family:var(--mono);font-size:9.5px;letter-spacing:1px;text-transform:uppercase;color:#fff;background:var(--v);border-radius:4px;padding:4px 10px}
.plan-lab{font-family:var(--mono);font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--t3)}
.plan-max .plan-lab{color:var(--v)}
.plan-price{font-family:var(--disp);font-size:46px;font-weight:500;color:var(--ink);margin:1.1rem 0 .3rem;display:flex;align-items:baseline;gap:4px;flex-wrap:wrap}
.plan-price sup{font-size:22px}.plan-price sub{font-family:var(--sans);font-size:14px;font-weight:400;color:var(--t2)}
.plan-strike{font-family:var(--sans);font-size:19px;color:var(--t3);text-decoration:line-through}
.plan-promo{font-family:var(--mono);font-size:10px;letter-spacing:.5px;color:var(--v);border:1px solid var(--vb);border-radius:4px;padding:2px 7px;align-self:center}
.plan-tag{font-size:14px;color:var(--t2);line-height:1.6;padding:1.2rem 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:1.4rem 0}
.plan-features{list-style:none;margin-bottom:1.8rem}
.plan-features li{font-size:14px;color:var(--t2);padding:.5rem 0;display:flex;gap:11px;align-items:baseline}
.plan-features li::before{content:'✓';color:var(--v);flex-shrink:0;font-size:12px}
.plan-hi{color:var(--ink)!important;font-weight:500}
.plan-btn{display:block;text-align:center;padding:13px;border-radius:8px;font-size:14px;font-weight:500;transition:all .15s}
.plan-btn-sec{border:1px solid var(--line2);color:var(--ink)}.plan-btn-sec:hover{border-color:var(--v);color:var(--v)}
.plan-btn-pri{background:var(--v);color:#fff}.plan-btn-pri:hover{background:var(--v2)}
.price-note{margin-top:1.8rem;font-size:13px;color:var(--t3);font-style:italic}

/* HISTOIRE — manifeste */
.story{max-width:660px}
.story-p{font-family:var(--disp);font-size:clamp(17px,1.8vw,21px);font-weight:400;line-height:1.6;color:var(--t2);margin-bottom:1.4rem}
.story-end{font-family:var(--disp);font-size:clamp(22px,2.8vw,30px);font-style:italic;color:var(--ink);line-height:1.3;margin-top:.5rem}
.story-end em{font-style:normal;color:var(--v)}

/* FINAL */
.fcta{padding:clamp(5rem,10vw,8rem) 0;text-align:center}
.fcta-h{font-family:var(--disp);font-size:clamp(2.2rem,4.6vw,3.8rem);font-weight:500;line-height:1.04;letter-spacing:-1px;color:var(--ink);max-width:16ch;margin:1.4rem auto 0}
.fcta-h em{font-style:italic;color:var(--v)}
.fcta-sub{font-size:16px;color:var(--t2);max-width:460px;margin:1.6rem auto 2.2rem;line-height:1.6}
.fcta-login{margin-top:1.3rem;font-size:13.5px;color:var(--t3)}.fcta-login a{color:var(--v)}

/* FOOTER */
footer{border-top:1px solid var(--line);padding:2.4rem 0}
.foot-in{display:flex;justify-content:space-between;align-items:center;gap:1.2rem;flex-wrap:wrap}
.foot-logo{font-family:var(--disp);font-size:18px;font-weight:600;color:var(--ink)}.foot-logo span{color:var(--v)}
.foot-links{display:flex;gap:1.8rem}
.foot-lk{font-size:13px;color:var(--t3)}.foot-lk:hover{color:var(--ink)}
.foot-email{font-family:var(--mono);font-size:12px;color:var(--t3)}

@media(max-width:900px){
  .n-links{display:none}
  .hero-grid{grid-template-columns:1fr;gap:3rem}
  .constat{grid-template-columns:1fr;gap:2.5rem}
  .split{grid-template-columns:1fr}
  .steps{grid-template-columns:1fr;gap:2rem}
  .pricing{grid-template-columns:1fr}
  .quote{grid-template-columns:1fr;gap:.9rem}
  .quote-a{text-align:left}
  .shot{box-shadow:none}
}
@media(max-width:560px){
  .promo-badge,.promo-xtra,.promo-cta{display:none}
  .hero-ctas{flex-direction:column;align-items:flex-start;width:100%}
  .btn-pri{width:100%;justify-content:center}
  .det-row{grid-template-columns:40px 1fr;gap:1rem}
  .det-lv{grid-column:2;justify-self:start;margin-top:4px}
  .foot-in{flex-direction:column;text-align:center}
}
`

const HTML = `
<div class="promo-bar">
  <span class="promo-badge">Offre de lancement</span>
  <span><b>&minus;25 % à vie</b> <span class="promo-xtra">pour les 25 premiers inscrits</span></span>
  <button type="button" class="promo-code" onclick="if(navigator.clipboard)navigator.clipboard.writeText('START25');var l=this.querySelector('.pc-l'),b=this;this.classList.add('copied');l.textContent='Copié';setTimeout(function(){b.classList.remove('copied');l.textContent='START25'},1500)">
    <span class="pc-l">START25</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
  </button>
  <a href="/signup" class="promo-cta">J'en profite &rarr;</a>
</div>

<nav>
  <a href="#" class="n-logo">Cald<span>ra</span></a>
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

<!-- HERO -->
<header class="hero wrap">
  <div class="hero-grid">
    <div class="hero-left">
      <span class="eyebrow">Monitoring comportemental</span>
      <h1>Ce qui te ruine,<br>ce n'est pas le marché.<br><em>C'est toi.</em></h1>
      <p class="hero-sub">Caldra surveille ton comportement pendant la session et t'arrête avant la faute : revenge sizing, re-entrées impulsives, overtrading, drawdown. En direct, pas le soir une fois le mal fait.</p>
      <div class="hero-ctas">
        <a href="/signup" class="btn-pri">Commencer l'essai &rarr;</a>
        <a href="/login" class="btn-link">J'ai déjà un compte</a>
      </div>
      <div class="hero-trust">
        <span><i></i>cTrader · MT5 · IBKR</span>
        <span><i></i>Connexion lecture seule</span>
        <span><i></i>Essai 7 jours</span>
      </div>
    </div>

    <div class="shot">
      <div class="sh-bar">
        <span class="sh-name">CALDRA · SESSION</span>
        <span class="sh-date">ven 05 déc</span>
        <span class="sh-live"><i></i>Live 11:06:32</span>
      </div>
      <div class="sh-stats">
        <div><span class="sh-k">Score</span><span class="sh-v">82</span></div>
        <div><span class="sh-k">P&amp;L</span><span class="sh-v">+125</span></div>
        <div><span class="sh-k">Trades</span><span class="sh-v">3</span></div>
        <div><span class="sh-k">Win</span><span class="sh-v">67%</span></div>
      </div>
      <div class="sh-feed">
        <div class="sh-al"><span class="bar l2"></span><div style="flex:1"><div class="t"><span class="lv">L2</span><span class="ty">Revenge sizing</span><span class="tm">11:42</span></div><div class="m">Tu ×1.8 ta taille après une perte sur BTCUSD.</div></div></div>
        <div class="sh-al"><span class="bar l1"></span><div style="flex:1"><div class="t"><span class="lv l1">L1</span><span class="ty">Re-entrée rapide</span><span class="tm">11:40</span></div><div class="m">Repositionné 38 s après ta sortie.</div></div></div>
        <div class="sh-al"><span class="bar l1"></span><div style="flex:1"><div class="t"><span class="lv l1">L1</span><span class="ty">Hors session</span><span class="tm">09:58</span></div><div class="m">Entrée à 09:58, avant ta fenêtre (09:30).</div></div></div>
      </div>
    </div>
  </div>
</header>

<!-- LOGOS -->
<div class="wrap" data-reveal>
  <div class="rule"></div>
  <div class="logos">
    <span class="logos-lbl">S'intègre à</span>
    <span class="logo-item">cTrader</span>
    <span class="logo-item">MetaTrader 5</span>
    <span class="logo-item">Interactive Brokers</span>
    <span class="logo-item">Tradovate</span>
  </div>
  <div class="rule"></div>
</div>

<!-- CONSTAT -->
<section class="sec wrap" id="constat" data-reveal>
  <div class="sec-head">
    <span class="eyebrow">Le constat</span>
    <h2 class="h2">Le journal regarde en arrière.<br>Caldra veille <em>pendant.</em></h2>
    <p class="lead">Un journal de trading te montre tes erreurs le soir, quand tout est joué. Caldra tourne en pleine session et te prévient à l'instant où ça dérape.</p>
  </div>
  <div class="constat">
    <div class="cst-col">
      <h3>Journal classique</h3>
      <div class="cst-li">Tu relis ta session une fois rentré</div>
      <div class="cst-li">Tu repères l'erreur quand le mal est fait</div>
      <div class="cst-li">Aucun garde-fou pendant le trade</div>
      <div class="cst-li">Le constat tombe trop tard</div>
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

<!-- DETECTEURS -->
<section class="sec wrap" id="detecteurs" data-reveal>
  <div class="sec-head">
    <span class="eyebrow">Ce qu'on détecte</span>
    <h2 class="h2">Ton empreinte comportementale,<br><em>lue en direct.</em></h2>
    <p class="lead">Chaque trader a des signaux quand il commence à dérailler. Caldra en surveille 23. Chaque règle est factuelle et chiffrée, jamais un conseil flou.</p>
  </div>
  <div class="det">
    <div class="det-row"><span class="det-num">01</span><div><div class="det-name">Revenge sizing</div><div class="det-desc">La taille grimpe après une perte. Le chemin le plus court pour exploser une journée.</div></div><span class="det-lv lv2">Niveau 2</span></div>
    <div class="det-row"><span class="det-num">02</span><div><div class="det-name">Re-entrée immédiate</div><div class="det-desc">Reprendre un trade quelques secondes après la sortie. L'impulsion, pas l'analyse.</div></div><span class="det-lv lv1">Niveau 1</span></div>
    <div class="det-row"><span class="det-num">03</span><div><div class="det-name">Drawdown du jour</div><div class="det-desc">Perte journalière qui approche puis franchit ta limite. Préventif à 80 %, stop à 100 %.</div></div><span class="det-lv lv3">Niveau 3</span></div>
    <div class="det-row"><span class="det-num">04</span><div><div class="det-name">Acharnement directionnel</div><div class="det-desc">Tu réattaques le même setup après deux pertes d'affilée. L'idée est déjà invalidée.</div></div><span class="det-lv lv3">Niveau 3</span></div>
    <div class="det-row"><span class="det-num">05</span><div><div class="det-name">Cadence qui s'emballe</div><div class="det-desc">L'écart entre tes entrées s'effondre pendant que tu perds. Le signe du tilt.</div></div><span class="det-lv lv2">Niveau 2</span></div>
    <div class="det-row"><span class="det-num">06</span><div><div class="det-name">Hors session</div><div class="det-desc">Trade en dehors de tes horaires. Fatigue, ennui ou opportunisme, rarement de bons états.</div></div><span class="det-lv lv1">Niveau 1</span></div>
  </div>
  <p class="det-more">+ 17 autres : sizing d'euphorie, sur-exposition, désespoir de fin de session, gains rendus, empilement de positions, trade pendant les news…</p>
</section>

<!-- ALERTES -->
<section class="sec wrap" id="alertes" data-reveal>
  <div class="split">
    <div>
      <span class="eyebrow">Le vrai différenciateur</span>
      <h2 class="h2">L'alerte qu'aucun journal n'a.<br><em>En moins d'une seconde.</em></h2>
      <p class="lead">Dès qu'un pattern dangereux est repéré, tu reçois une notification sur ton téléphone et sur ton écran. Pendant que tu peux encore corriger.</p>
      <div class="chan-list">
        <div class="chan">Push iOS &amp; Android (Web Push)</div>
        <div class="chan">Notification desktop (Chrome, Safari, Firefox)</div>
        <div class="chan">Webhook Discord et alertes Telegram</div>
      </div>
    </div>
    <div class="notif-stack">
      <div class="notif"><span class="nbar n3"></span><div class="nb"><div class="notif-app">Caldra · Session</div><div class="notif-t">STOP · Drawdown max atteint</div><div class="notif-m">P&amp;L session &minus;€420 (&minus;4,2 %). Coupe maintenant.</div></div><span class="notif-time">maintenant</span></div>
      <div class="notif"><span class="nbar n2"></span><div class="nb"><div class="notif-app">Caldra · Session</div><div class="notif-t">Revenge sizing détecté</div><div class="notif-m">Sizing ×2,1 après une perte · 1,4 lot vs 0,67.</div></div><span class="notif-time">3 min</span></div>
      <div class="notif"><span class="nbar n1"></span><div class="nb"><div class="notif-app">Caldra · Session</div><div class="notif-t">Re-entrée rapide</div><div class="notif-m">87 s après la clôture. Minimum fixé : 120 s.</div></div><span class="notif-time">11 min</span></div>
    </div>
  </div>
</section>

<!-- COMMENT -->
<section class="sec wrap" data-reveal>
  <div class="sec-head">
    <span class="eyebrow">Comment ça marche</span>
    <h2 class="h2">Configure une fois.<br><em>Il veille toujours.</em></h2>
  </div>
  <div class="steps">
    <div class="step"><div class="step-n">01</div><div class="step-h">Connecte ta plateforme</div><div class="step-d">Connexion directe en lecture seule. Tes trades remontent tout seuls, zéro saisie. On ne passe jamais d'ordre.</div></div>
    <div class="step"><div class="step-n">02</div><div class="step-h">Pose tes règles</div><div class="step-d">Horaires, risque par trade, drawdown max. Tes standards, pas des valeurs génériques imposées.</div></div>
    <div class="step"><div class="step-n">03</div><div class="step-h">Trade, on veille</div><div class="step-d">Dès qu'un pattern se déclenche, l'alerte tombe en moins d'une seconde, sur le dashboard et ton téléphone.</div></div>
  </div>
</section>

<!-- TEMOIGNAGES -->
<section class="sec wrap" data-reveal>
  <div class="sec-head"><span class="eyebrow">Ce qu'ils disent</span><h2 class="h2">Testé par de vrais traders.</h2></div>
  <div class="quotes">
    <div class="quote"><div class="quote-q">« J'ai claqué trois semaines de gains en une après-midi à cause du tilt. <b>Cet outil, j'en avais besoin depuis longtemps.</b> »</div><div class="quote-a"><b>Thomas M.</b>Trader Forex · 3 ans</div></div>
    <div class="quote"><div class="quote-q">« Je savais même pas que je faisais du revenge sizing. <b>Ça se voyait pas de l'intérieur.</b> »</div><div class="quote-a"><b>KrazoliFX</b>Trader CFD · Paris</div></div>
    <div class="quote"><div class="quote-q">« Mon journal me le disait toujours après coup. <b>Là, l'alerte est arrivée pendant ma session.</b> »</div><div class="quote-a"><b>Kevin L.</b>Trader Forex · Lyon</div></div>
  </div>
</section>

<!-- TARIFS -->
<section class="sec wrap" id="tarifs" data-reveal>
  <div class="sec-head">
    <span class="eyebrow">Tarifs</span>
    <h2 class="h2">Simple. Rentabilisé au<br><em>premier trade évité.</em></h2>
    <p class="lead">&minus;25 % à vie pour les 25 premiers inscrits. Essai 7 jours, carte requise, débit à J+7 sauf résiliation.</p>
  </div>
  <div class="pricing">
    <div class="plan">
      <div class="plan-lab">Pro</div>
      <div class="plan-price"><sup>€</sup>14,25<sub>/mois</sub> <span class="plan-strike">19€</span> <span class="plan-promo">&minus;25 %</span></div>
      <div class="plan-tag">Surveillance comportementale complète. Alertes immédiates dès qu'un pattern dangereux apparaît.</div>
      <ul class="plan-features">
        <li>14 détecteurs comportementaux</li>
        <li>Dashboard temps réel</li>
        <li>Alertes push &amp; Discord</li>
        <li>Journal &amp; stats (win rate, profit factor…)</li>
        <li>Rapport mensuel</li>
        <li>Historique illimité</li>
      </ul>
      <a href="/signup?plan=pro" class="plan-btn plan-btn-sec">Essayer 7 jours &rarr;</a>
    </div>
    <div class="plan plan-max">
      <div class="plan-pop">Recommandé</div>
      <div class="plan-lab">Max</div>
      <div class="plan-price"><sup>€</sup>21,75<sub>/mois</sub> <span class="plan-strike">29€</span> <span class="plan-promo">&minus;25 %</span></div>
      <div class="plan-tag">Tout le plan Pro, avec la détection la plus poussée et un suivi hebdomadaire.</div>
      <ul class="plan-features">
        <li class="plan-hi">23 détecteurs comportementaux</li>
        <li class="plan-hi">Règles configurables (seuils + on/off)</li>
        <li class="plan-hi">Mode prop firm (FTMO, FundedNext…)</li>
        <li class="plan-hi">Débriefs IA : jour, semaine, mois</li>
        <li class="plan-hi">Alertes Telegram</li>
        <li class="plan-hi">Rapport hebdomadaire</li>
      </ul>
      <a href="/signup?plan=max" class="plan-btn plan-btn-pri">Essayer 7 jours &rarr;</a>
    </div>
  </div>
  <p class="price-note">7 jours d'essai · Carte bancaire requise · Débit automatique à J+7 sauf résiliation.</p>
</section>

<!-- HISTOIRE -->
<section class="sec wrap" data-reveal>
  <div class="sec-head"><span class="eyebrow">L'histoire</span></div>
  <div class="story" style="margin-top:2rem">
    <p class="story-p">La psychologie de trader ne s'apprend pas dans un livre. Elle se construit sous les graphiques, dans la pression des positions ouvertes, dans le silence des pertes encaissées.</p>
    <p class="story-p">On peut tout lire, tout comprendre, mémoriser chaque biais. Et se retrouver exactement dans le même état la session suivante, face au même chart, à refaire la même chose.</p>
    <p class="story-p">Caldra n'est pas là pour changer ta nature. Il est là pour ce moment précis où un signal extérieur change tout.</p>
    <div class="story-end">La discipline ne se force pas. <em>Elle se protège.</em></div>
  </div>
</section>

<!-- FINAL CTA -->
<section class="fcta wrap">
  <span class="eyebrow" style="justify-content:center">Disponible maintenant</span>
  <h2 class="fcta-h">Ton prochain tilt<br><em>peut être le dernier.</em></h2>
  <p class="fcta-sub">Branche ton compte et trade ta prochaine session sous surveillance. Essai 7 jours.</p>
  <a href="/signup" class="btn-pri">Commencer l'essai &rarr;</a>
  <p class="fcta-login"><a href="/login">Déjà un compte ? Connexion &rarr;</a></p>
</section>

<footer>
  <div class="wrap foot-in">
    <div class="foot-logo">Cald<span>ra</span></div>
    <div class="foot-links">
      <a href="/mentions-legales" class="foot-lk">CGU</a>
      <a href="/confidentialite" class="foot-lk">Confidentialité</a>
      <a href="/support" class="foot-lk">Support</a>
    </div>
    <div class="foot-email">contact@getcaldra.com</div>
  </div>
</footer>

<script id="caldra-main-js">
(function(){
  try{var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.1});document.querySelectorAll('[data-reveal]').forEach(function(el){io.observe(el);});}catch(e){document.querySelectorAll('[data-reveal]').forEach(function(el){el.classList.add('in');});}
  var navEl=document.querySelector('nav');if(navEl){var last=window.pageYOffset||0,tick=false;
    function upd(){var y=window.pageYOffset||document.documentElement.scrollTop||0;if(y>last&&y>160){navEl.classList.add('nav-hidden');}else{navEl.classList.remove('nav-hidden');}last=y<0?0:y;tick=false;}
    window.addEventListener('scroll',function(){if(!tick){window.requestAnimationFrame(upd);tick=true;}},{passive:true});}
})();
</script>
`

export default function Home() {
  useEffect(() => {
    const src = document.getElementById('caldra-main-js')?.textContent
    if (!src) return
    document.getElementById('caldra-main-init')?.remove()
    const s = document.createElement('script')
    s.id = 'caldra-main-init'
    s.textContent = src
    document.body.appendChild(s)
    return () => { document.getElementById('caldra-main-init')?.remove() }
  }, [])

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div dangerouslySetInnerHTML={{ __html: HTML }} />
    </>
  )
}
