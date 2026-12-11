'use client'

import { useEffect, useRef } from 'react'

/* ──────────────────────────────────────────────────────────────────────────
   Landing Caldra, style « ledger indigo »
   Fond blanc, Inter Tight 300, un seul accent (#533afd), filets #e5edf5,
   rayons 4px, aucune ombre : la profondeur vient des teintes de fond.
   Passages sombres en alternance (classe .dk + bande .night, bleu nuit
   #061b31) : carte du hero, manifeste, alerte + détecteurs, plan Max,
   appel final + pied de page. Le menu passe en sombre au-dessus d'eux.

   Le markup est une chaîne HTML statique (rendue côté serveur) ; toutes les
   animations sont pilotées par initLanding() :
   - apparitions au scroll (mots des titres, cartes en cascade, compteurs)
   - texte « manifeste » qui s'allume au fil du scroll
   - section « Comment ça marche » épinglée (sticky) avec 3 visuels
   - timeline d'une journée de trading scrubbée par le scroll
   - simulation de session en direct dans le hero (trades + alertes + push)
   - survol : spotlight sous le curseur, tilt 3D, boutons magnétiques,
     réticule sur la courbe de capital, ticker en pause
   prefers-reduced-motion : tout est visible, aucune boucle ni mouvement.
   ────────────────────────────────────────────────────────────────────────── */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400;500;600&display=swap');

html{scroll-behavior:smooth;scroll-padding-top:88px;background:#fff}
body{background:#fff!important}

.lp{
  --ink:#533afd;--ink-2:#7389ff;--mid:#061b31;--slate:#64748d;--steel:#50617a;--smoke:#839bc8;
  --mist:#f8fafd;--frost:#e5edf5;--lav:#b9b9f9;--lilac:#d6d9fc;--wash:#e8e9ff;--deep:#182659;--ame:#7f71e6;
  --night:#061b31;--btn:#533afd;--card:#fff;--glass:rgba(255,255,255,.94);--ghost:rgba(255,255,255,.6);--dim:#c8d1e1;--spot:rgba(83,58,253,.075);
  --f:'Inter Tight','Inter',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
  --ease:cubic-bezier(.2,.8,.2,1);
  position:relative;font-family:var(--f);font-weight:300;font-size:16px;line-height:1.4;letter-spacing:-.01em;
  color:var(--mid);background:#fff;font-feature-settings:"ss01" on,"tnum" on;
  overflow-x:clip;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale
}
/* reset à spécificité nulle (:where) pour ne jamais écraser les classes */
:where(.lp) *,:where(.lp) *::before,:where(.lp) *::after{box-sizing:border-box;margin:0;padding:0}
:where(.lp) a{color:inherit;text-decoration:none}
:where(.lp) button{font:inherit;color:inherit;letter-spacing:inherit;background:none;border:0;cursor:pointer;text-align:inherit}
:where(.lp) ul,:where(.lp) ol{list-style:none}
:where(.lp) em{font-style:normal;color:var(--ink)}
:where(.lp) b,:where(.lp) strong{font-weight:500}
.lp ::selection{background:var(--wash);color:var(--mid)}
.lp :focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.wrap{width:100%;max-width:1280px;margin:0 auto;padding:0 clamp(20px,4vw,48px)}

/* ── keyframes ── */
@keyframes rvUp{from{opacity:0;translate:0 32px}to{opacity:1;translate:0 0}}
@keyframes rvScale{from{opacity:0;translate:0 28px;scale:.965}to{opacity:1;translate:0 0;scale:1}}
@keyframes rvFade{from{opacity:0}to{opacity:1}}
@keyframes wUp{from{translate:0 112%}to{translate:0 0}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes uline{to{background-size:100% 2px}}
@keyframes ping{0%{transform:scale(1);opacity:.55}80%,100%{transform:scale(3.4);opacity:0}}
@keyframes ring{0%{transform:scale(1);opacity:.7}100%{transform:scale(5.5);opacity:0}}
@keyframes glint{0%{stroke-dashoffset:1;opacity:0}6%{opacity:1}94%{opacity:1}100%{stroke-dashoffset:0;opacity:0}}
@keyframes flow{to{stroke-dashoffset:-20}}
@keyframes tk{to{transform:translateX(-50%)}}
@keyframes rowIn{from{height:0;opacity:0;background-color:var(--wash)}50%{opacity:1;background-color:var(--wash)}to{height:36px;opacity:1;background-color:rgba(232,233,255,0)}}
@keyframes growRow{from{grid-template-rows:0fr;opacity:0}to{grid-template-rows:1fr;opacity:1}}
@keyframes nIn{from{opacity:0;translate:0 -12px;scale:.97}to{opacity:1;translate:0 0;scale:1}}
@keyframes nOut{to{opacity:0;translate:0 10px}}
@keyframes tick{0%{color:var(--ink)}100%{color:var(--mid)}}
@keyframes spinC{to{rotate:360deg}}
@keyframes radar{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.6);opacity:0}}
@keyframes travel{0%{left:0;opacity:0}10%{opacity:1}90%{opacity:1}100%{left:100%;opacity:0}}
@keyframes blink{50%{opacity:.25}}

/* ── apparitions (activées seulement quand JS + mouvement autorisé) ── */
.lp.anim [data-reveal]:not([data-in]){opacity:0}
.lp.anim [data-reveal][data-in]{animation:rvUp 1.1s var(--ease) both;animation-delay:var(--d,0s)}
.lp.anim [data-reveal="scale"][data-in]{animation-name:rvScale}
.lp.anim [data-reveal="fade"][data-in]{animation-name:rvFade}
.lp.anim [data-reveal="kids"]:not([data-in]),.lp.anim [data-reveal="words"]:not([data-in]){opacity:1}
.lp.anim [data-reveal="kids"][data-in],.lp.anim [data-reveal="words"][data-in]{animation:none}
.lp.anim [data-reveal="kids"]:not([data-in])>*{opacity:0}
.lp.anim [data-reveal="kids"][data-in]>*{animation:rvUp .95s var(--ease) both;animation-delay:calc(var(--i,0) * 90ms)}
.w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em}
.w>span{display:inline-block}
.lp.anim [data-reveal]:not([data-in]) .w>span{translate:0 112%}
.lp.anim [data-reveal][data-in] .w>span{animation:wUp 1.05s var(--ease) both;animation-delay:calc(var(--i,0) * 45ms)}
.lp.anim .shead:not([data-in]) .label,.lp.anim .shead:not([data-in]) .lead{opacity:0}
.lp.anim .shead[data-in] .label{animation:rvUp .8s var(--ease) both}
.lp.anim .shead[data-in] .lead{animation:rvUp 1s .3s var(--ease) both}

/* ── barre de progression ── */
.prog{position:fixed;top:0;left:0;right:0;height:2px;z-index:90;background:var(--ink);transform:scaleX(0);transform-origin:0 50%;pointer-events:none}

/* ── bandeau ── */
.banner{background:var(--mist);border-bottom:1px solid var(--frost);font-size:13px;color:var(--steel);font-weight:400}
.banner .wrap{display:flex;align-items:center;justify-content:center;gap:10px;min-height:40px;text-align:center;flex-wrap:wrap;padding-top:6px;padding-bottom:6px}
.banner b{color:var(--mid)}
.banner a{color:var(--ink);display:inline-flex;align-items:center;gap:5px}
.pulse{position:relative;width:6px;height:6px;border-radius:50%;background:var(--ink);flex-shrink:0;display:inline-block}
.pulse::after{content:'';position:absolute;inset:0;border-radius:50%;background:var(--ink);animation:ping 2.2s var(--ease) infinite}

/* ── flèche de survol ── */
.ha{display:inline-block;flex-shrink:0;overflow:visible;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.ha-l{opacity:0;transition:opacity .2s}
.ha-t{transition:transform .25s var(--ease)}
a:hover>.ha .ha-l,button:hover>.ha .ha-l{opacity:1}
a:hover>.ha .ha-t,button:hover>.ha .ha-t{transform:translateX(3px)}

/* ── navigation ── */
.nav{position:sticky;top:0;z-index:70;background:rgba(255,255,255,.78);-webkit-backdrop-filter:saturate(180%) blur(16px);backdrop-filter:saturate(180%) blur(16px);border-bottom:1px solid transparent;transition:border-color .3s,transform .55s var(--ease),background-color .45s,color .45s}
.nav.dk{background:rgba(6,27,49,.82)}
.nav.scrolled{border-bottom-color:var(--frost)}
.nav.hide{transform:translateY(-101%)}
.nav .wrap{display:flex;align-items:center;justify-content:space-between;gap:24px;height:72px}
.logo{display:inline-flex;align-items:center;gap:10px;font-size:20px;font-weight:600;letter-spacing:-.03em;color:var(--mid)}
.logo-m{width:26px;height:26px;border-radius:4px;background:var(--btn);color:#fff;display:grid;place-items:center;flex-shrink:0}
.mark{display:block;fill:currentColor}
.logo-m .mark{width:15px;height:15px}
.logo:hover .mark{animation:spinC .9s var(--ease)}
.nav-links{display:flex;gap:30px}
.nav-links a{position:relative;font-size:14px;font-weight:400;padding:6px 0;transition:color .25s}
.nav-links a::after{content:'';position:absolute;left:0;right:0;bottom:0;height:1px;background:currentColor;transform:scaleX(0);transform-origin:100% 50%;transition:transform .45s var(--ease)}
.nav-links a:hover,.nav-links a.on{color:var(--ink)}
.nav-links a:hover::after,.nav-links a.on::after{transform:scaleX(1);transform-origin:0 50%}
.nav-r{display:flex;align-items:center;gap:8px}

/* ── boutons ── */
.btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:8px;height:48px;padding:0 22px;border-radius:4px;border:1px solid transparent;font-size:15px;font-weight:400;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;isolation:isolate;transition:background-color .3s,border-color .3s,color .3s,transform .45s var(--ease)}
.btn.sm{height:38px;padding:0 16px;font-size:14px}
.btn-p{background:var(--btn);color:#fff;border-color:var(--btn)}
.btn-p::after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,.28) 50%,transparent 75%);transform:translateX(-110%);transition:transform .8s var(--ease)}
.btn-p:hover{background:#6248fe}
.btn-p:hover::after{transform:translateX(110%)}
.btn-g{color:var(--ink);border-color:var(--lav);background:var(--ghost)}
.btn-g:hover{border-color:var(--ink);background:var(--wash)}
.btn-w{background:#fff;color:#533afd;border-color:#fff}
.btn-w:hover{background:var(--wash);border-color:var(--wash)}
.btn-gw{color:#fff;border-color:rgba(255,255,255,.45)}
.btn-gw:hover{border-color:#fff;background:rgba(255,255,255,.08)}
.tlink{display:inline-flex;align-items:center;gap:6px;color:var(--ink);font-weight:400;font-size:16px}

/* ── titres de section ── */
.sec{position:relative;padding:clamp(88px,11vw,144px) 0}
.rule{height:1px;background:var(--frost);transform-origin:0 50%;transition:transform 1.4s var(--ease)}
.lp.anim .rule:not([data-in]){transform:scaleX(0)}
.lp.anim .rule[data-in]{animation:none}
.label{display:inline-flex;align-items:center;gap:10px;font-size:13px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--ink)}
.label::before{content:'';width:18px;height:1px;background:currentColor}
.h2{margin-top:20px;font-size:clamp(34px,4.3vw,58px);line-height:1.04;letter-spacing:-.032em;font-weight:300;max-width:17ch}
.lead{margin-top:24px;font-size:clamp(18px,1.6vw,22px);line-height:1.42;color:var(--slate);max-width:50ch}

/* ── hero ── */
.hero{position:relative;padding:clamp(56px,8vw,104px) 0 clamp(96px,10vw,150px);overflow:hidden}
.hero-bg{position:absolute;inset:0;z-index:0;pointer-events:none}
.hero-grid{position:absolute;inset:-64px;background-image:linear-gradient(var(--frost) 1px,transparent 1px),linear-gradient(90deg,var(--frost) 1px,transparent 1px);background-size:64px 64px;-webkit-mask-image:radial-gradient(ellipse 62% 58% at 74% 40%,#000 15%,transparent 72%);mask-image:radial-gradient(ellipse 62% 58% at 74% 40%,#000 15%,transparent 72%);transition:transform 1s var(--ease)}
.hero-line{position:absolute;left:0;right:0;bottom:0;width:100%;height:68%;-webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,.3),#000 55%);mask-image:linear-gradient(90deg,rgba(0,0,0,.3),#000 55%)}
.hl{fill:none;stroke:var(--lav);stroke-width:1.5;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:draw 3.2s .4s linear forwards}
.hl-area{fill:url(#hlg);opacity:0;animation:rvFade 1.6s 2.6s forwards}
.hl-glint{fill:none;stroke:var(--ink);stroke-width:2.2;stroke-linecap:round;stroke-dasharray:.03 .97;stroke-dashoffset:1;opacity:0;animation:glint 7s 3.8s linear infinite}
.ping-dot{fill:var(--ink);opacity:0;animation:rvFade .3s forwards}
.ping-ring{fill:none;stroke:var(--ink);stroke-width:1.2;transform-box:fill-box;transform-origin:center;opacity:0;animation:ring 2.6s ease-out infinite}
.hero-in{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.06fr);gap:clamp(40px,5vw,80px);align-items:center}
.ent{animation:rvUp 1s var(--ease) both;animation-delay:var(--d,0s)}
.pill{display:inline-flex;align-items:center;gap:10px;height:34px;padding:0 14px 0 4px;border:1px solid var(--frost);border-radius:9999px;background:rgba(255,255,255,.75);font-size:13.5px;font-weight:400;color:var(--steel);transition:border-color .3s,background-color .3s,color .3s}
.pill:hover{border-color:var(--lav);color:var(--mid);background:#fff}
.pill-tag{display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:9999px;background:var(--wash);color:var(--ink);font-weight:500;font-size:12px}
.display{margin-top:26px;font-size:clamp(44px,5.3vw,74px);line-height:1.02;letter-spacing:-.038em;font-weight:300;max-width:12.5ch}
.display .w>span{animation:wUp 1.15s var(--ease) both;animation-delay:calc(.12s + var(--i,0) * 60ms)}
.display em{background:linear-gradient(var(--ink),var(--ink)) no-repeat 0 92%/0 2px;animation:uline 1s 1.15s var(--ease) forwards}
.hero-sub{margin-top:26px;font-size:clamp(18px,1.6vw,21px);line-height:1.45;color:var(--slate);max-width:42ch}
.cta-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:36px}
.checks{display:flex;flex-wrap:wrap;gap:10px 22px;margin-top:30px;font-size:14px;font-weight:400;color:var(--steel)}
.checks li{display:inline-flex;align-items:center;gap:8px}
.chk{width:15px;height:15px;fill:none;stroke:var(--ink);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.chk path{stroke-dasharray:1;stroke-dashoffset:1;animation:draw .7s var(--ease) forwards;animation-delay:calc(1.05s + var(--i,0) * .14s)}

/* ── carte session (hero) ── */
.hv{position:relative;perspective:1400px;animation:rvScale 1.3s .3s var(--ease) both}
.hv-plate{position:absolute;inset:0;border-radius:4px;background:var(--wash);border:1px solid var(--lilac);transform:translate(22px,22px);transition:transform .9s var(--ease)}
.sess{position:relative;background:var(--card);border:1px solid var(--frost);border-radius:4px;overflow:hidden;transition:transform .9s var(--ease);will-change:transform}
.sess-bar{display:flex;align-items:center;gap:12px;height:44px;padding:0 16px;border-bottom:1px solid var(--frost);background:var(--mist);font-size:13px;white-space:nowrap}
.sess-dots{display:flex;gap:6px}.sess-dots i{width:9px;height:9px;border-radius:50%;background:var(--frost)}
.sess-title{font-weight:500}
.sess-acct{color:var(--slate);font-weight:400;overflow:hidden;text-overflow:ellipsis}
.sess-live{margin-left:auto;display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:400;color:var(--steel)}
.sess-body{padding:18px;transition:opacity .45s var(--ease)}
.sess-body.fade{opacity:0}
.kpis{display:grid;grid-template-columns:1.25fr 1fr 1fr 1fr;gap:1px;background:var(--frost);border:1px solid var(--frost);border-radius:4px;overflow:hidden}
.kpi{background:var(--card);padding:12px 14px;min-width:0}
.kpi-s{display:flex;align-items:center;gap:12px}
.k{font-size:11px;font-weight:400;letter-spacing:.04em;text-transform:uppercase;color:var(--slate);white-space:nowrap}
.v{margin-top:5px;font-size:23px;font-weight:300;letter-spacing:-.03em;line-height:1.1;white-space:nowrap}
.v.tick{animation:tick 1s var(--ease)}
.ring{width:42px;height:42px;transform:rotate(-90deg);flex-shrink:0}
.ring circle{fill:none;stroke-width:3}
.ring .bg{stroke:var(--frost)}
.ring .fg{stroke:var(--ink);stroke-linecap:round;stroke-dasharray:100.53;transition:stroke-dashoffset 1s var(--ease)}
.blk-h{display:flex;justify-content:space-between;align-items:center;margin:18px 0 8px;font-size:11px;font-weight:400;letter-spacing:.04em;text-transform:uppercase;color:var(--slate)}
.blk-live{display:inline-flex;align-items:center;gap:6px;color:var(--ink);text-transform:none;letter-spacing:0}
.rows{height:144px;overflow:hidden;border-bottom:1px solid var(--frost)}
.row{display:grid;grid-template-columns:46px minmax(0,1fr) 62px 40px 76px;align-items:center;gap:8px;height:36px;padding:0 6px;border-top:1px solid var(--frost);font-size:13.5px;font-weight:400;color:var(--steel);overflow:hidden}
.row.new{animation:rowIn .7s var(--ease) both}
.row.is-open{background:var(--mist)}
.row .sym{color:var(--mid);font-weight:500}
.row .pl{text-align:right;color:var(--mid)}
.row .pl.open{color:var(--ink);display:inline-flex;align-items:center;justify-content:flex-end;gap:6px}
.dotp{width:5px;height:5px;border-radius:50%;background:var(--ink);animation:blink 1.2s infinite}
.dir{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:9999px;border:1px solid var(--lav);font-size:11px;font-weight:500;font-style:normal;color:var(--ink)}
.dir.s{border-color:var(--frost);color:var(--steel)}
.alerts{height:168px;display:grid;align-content:start;overflow:hidden}
.empty{display:flex;align-items:center;gap:10px;height:54px;padding:0 14px;border:1px dashed var(--lilac);border-radius:4px;color:var(--slate);font-size:13px;font-weight:400}
.empty .chk{width:14px;height:14px}
.empty .chk path{animation:none;stroke-dashoffset:0}
.alw{display:grid;grid-template-rows:1fr}
.alw>div{min-height:0;overflow:hidden}
.alw.new{animation:growRow .6s var(--ease) both}
.al{margin-bottom:8px;padding:10px 12px;border:1px solid var(--frost);border-radius:4px;background:var(--card);transition:background-color 1.2s,border-color 1.2s}
.alw.new .al{animation:nIn .7s var(--ease) both}
.al.hot{background:var(--wash);border-color:var(--lilac)}
.al-top{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:500}
.al-top time{margin-left:auto;font-weight:400;color:var(--slate)}
.al-msg{margin-top:4px;font-size:13px;line-height:1.4;color:var(--steel);font-weight:400}
.lvl{display:inline-flex;align-items:flex-end;gap:2px;height:11px;flex-shrink:0}
.lvl i{width:3px;border-radius:1px;background:var(--frost)}
.lvl i:nth-child(1){height:4px}.lvl i:nth-child(2){height:7.5px}.lvl i:nth-child(3){height:11px}
.lvl.l1 i:nth-child(1),.lvl.l2 i:nth-child(-n+2),.lvl.l3 i{background:var(--ink)}
.toast{position:absolute;left:-30px;bottom:-38px;width:310px;z-index:3;opacity:0;transform:translateY(18px) scale(.97);transition:opacity .5s var(--ease),transform .7s var(--ease),translate .9s var(--ease);pointer-events:none}
.toast.on{opacity:1;transform:none}

/* carte notification (partagée) */
.ncard{background:var(--glass);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid var(--lilac);border-radius:4px;padding:12px 14px}
.n-h{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:400;color:var(--slate)}
.n-ic{width:20px;height:20px;border-radius:4px;background:var(--btn);color:#fff;display:grid;place-items:center;flex-shrink:0}
.n-ic .mark{width:12px;height:12px}
.n-app{color:var(--mid);font-weight:500}
.n-t{margin-left:auto}
.n-title{margin-top:8px;font-size:15px;font-weight:500;letter-spacing:-.01em}
.n-msg{margin-top:3px;font-size:14px;line-height:1.4;color:var(--steel);font-weight:400}
.nw{display:grid;grid-template-rows:1fr}
.nw>div{min-height:0;overflow:hidden}
.nw .ncard{margin-bottom:10px}
.nw.new{animation:growRow .6s var(--ease) both}
.nw.new .ncard{animation:nIn .75s var(--ease) both}

/* ── ticker détecteurs ── */
.ticker{position:relative;border-top:1px solid var(--frost);border-bottom:1px solid var(--frost);overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent);mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent)}
.tk-track{display:flex;width:max-content;animation:tk 80s linear infinite}
.ticker:hover .tk-track{animation-play-state:paused}
.tk-set{display:flex}
.tk-i{display:inline-flex;align-items:center;gap:10px;height:58px;padding:0 28px;border-right:1px solid var(--frost);font-size:15px;font-weight:400;color:var(--steel);white-space:nowrap;transition:color .25s,background-color .25s}
.tk-i:hover{color:var(--ink);background:var(--mist)}
.integ{display:flex;align-items:center;gap:20px 48px;flex-wrap:wrap;padding-top:44px}
.integ-l{font-size:13px;font-weight:400;color:var(--slate)}
.integ-list{display:flex;align-items:center;gap:12px 40px;flex-wrap:wrap}
.ig{position:relative;font-size:22px;font-weight:300;letter-spacing:-.02em;transition:color .25s}
.ig::after{content:'';position:absolute;left:0;right:0;bottom:-4px;height:1px;background:var(--ink);transform:scaleX(0);transform-origin:0 50%;transition:transform .45s var(--ease)}
.ig:hover{color:var(--ink)}
.ig:hover::after{transform:scaleX(1)}
.ig.soon{color:var(--smoke)}

/* ── manifeste ── */
.mf{font-size:clamp(28px,3.5vw,48px);line-height:1.16;letter-spacing:-.028em;font-weight:300;max-width:28ch}
.mw{color:var(--dim);transition:color .4s var(--ease)}
.lp:not(.anim) .mw,.mw.lit{color:var(--mid)}
.lp:not(.anim) .mw.mk,.mw.mk.lit{color:var(--ink)}

/* ── chiffres ── */
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:clamp(64px,8vw,104px);border-top:1px solid var(--frost)}
.stat{position:relative;padding:32px 24px 4px}
.stat:first-child{padding-left:0}
.stat+.stat::before{content:'';position:absolute;left:0;top:32px;bottom:0;width:1px;background:var(--frost);transform-origin:50% 0;transition:transform 1.3s var(--ease)}
.lp.anim .stats:not([data-in]) .stat+.stat::before{transform:scaleY(0)}
.stat-n{font-size:clamp(46px,5.2vw,72px);font-weight:300;letter-spacing:-.045em;line-height:1;transition:color .35s}
.stat:hover .stat-n{color:var(--ink)}
.stat-l{margin-top:14px;font-size:15px;font-weight:400;color:var(--slate);max-width:22ch}

/* ── comment ça marche (épinglé) ── */
.steps{position:relative;height:330vh}
.steps-pin{position:sticky;top:0;height:100vh;display:flex;align-items:center;overflow:hidden}
.steps-in{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:clamp(40px,6vw,96px);align-items:center;width:100%}
.steps-list{position:relative;margin-top:40px;padding-left:30px}
.steps-track{position:absolute;left:0;top:10px;bottom:10px;width:1px;background:var(--frost)}
.steps-fill{position:absolute;inset:0;background:var(--ink);transform-origin:50% 0;transform:scaleY(0)}
.step{position:relative;padding:14px 0;cursor:pointer;opacity:.4;transition:opacity .5s var(--ease)}
.step.on,.step:hover{opacity:1}
.step::before{content:'';position:absolute;left:-34px;top:22px;width:9px;height:9px;border-radius:50%;background:#fff;border:1.5px solid var(--frost);transition:border-color .4s,background-color .4s}
.step.on::before{border-color:var(--ink);background:var(--ink)}
.step-n{font-size:13px;font-weight:500;letter-spacing:.05em;color:var(--ink)}
.step h3{margin-top:4px;font-size:clamp(22px,2vw,27px);font-weight:300;letter-spacing:-.022em}
.step-p{display:grid;grid-template-rows:0fr;transition:grid-template-rows .6s var(--ease)}
.step.on .step-p{grid-template-rows:1fr}
.step-p>div{min-height:0;overflow:hidden}
.step p{padding-top:8px;font-size:16px;line-height:1.5;color:var(--steel);max-width:40ch}
.steps-vis{position:relative;aspect-ratio:6/5;max-height:72vh;width:100%}
.sv{position:absolute;inset:0;border:1px solid var(--frost);border-radius:4px;background:var(--mist);overflow:hidden;opacity:0;translate:0 26px;scale:.98;transition:opacity .7s var(--ease),translate .9s var(--ease),scale .9s var(--ease);pointer-events:none}
.sv::before{content:'';position:absolute;inset:0;background-image:radial-gradient(var(--frost) 1px,transparent 1px);background-size:22px 22px;pointer-events:none}
.sv.on{opacity:1;translate:0 0;scale:1;pointer-events:auto}
.sv-tag{position:absolute;top:18px;left:20px;font-size:12px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:var(--slate)}
.sv-svg{position:absolute;inset:48px 20px 20px;width:calc(100% - 40px);height:calc(100% - 68px)}
.pbox rect{fill:#fff;stroke:var(--frost);stroke-width:1}
.pbox .pt{font-size:16px;font-weight:400;fill:var(--mid)}
.pbox .ps{font-size:11.5px;font-weight:400;fill:var(--slate)}
.cbox rect{fill:var(--ink)}
.cbox .ct{font-size:19px;font-weight:400;fill:#fff}
.cbox .cs{font-size:12px;font-weight:400;fill:var(--lilac)}
.cline{fill:none;stroke:var(--lav);stroke-width:1.5;stroke-dasharray:4 6;animation:flow 1.1s linear infinite}
.pkt{fill:var(--ink)}
.rules{position:absolute;left:50%;top:54%;width:min(400px,86%);translate:-50% -50%;background:#fff;border:1px solid var(--frost);border-radius:4px;padding:22px 22px 8px}
.rules-h{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 10px;font-size:15px;font-weight:500}
.tgl-w{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:400;color:var(--steel);white-space:nowrap}
.tgl{position:relative;width:30px;height:17px;border-radius:9999px;background:var(--frost);transition:background-color .4s .9s}
.tgl::after{content:'';position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .4s .9s var(--ease)}
.sv.on .tgl{background:var(--ink)}
.sv.on .tgl::after{transform:translateX(13px)}
.rule-r{padding:14px 0;border-top:1px solid var(--frost)}
.rules-h+.rule-r{margin-top:16px}
.rule-t{display:flex;justify-content:space-between;gap:12px;font-size:14px;font-weight:400;color:var(--steel)}
.rule-t b{color:var(--mid);font-weight:500}
.bar{position:relative;height:4px;margin-top:10px;border-radius:2px;background:var(--frost)}
.bar i{position:absolute;top:0;bottom:0;left:calc(var(--a) * 100%);width:0;border-radius:2px;background:var(--ink);transition:width 1.1s var(--ease)}
.bar i::after{content:'';position:absolute;right:-6px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#fff;border:1.5px solid var(--ink)}
.sv.on .bar i{width:calc((var(--b) - var(--a)) * 100%)}
.rule-r:nth-child(3) .bar i{transition-delay:.1s}.rule-r:nth-child(4) .bar i{transition-delay:.2s}.rule-r:nth-child(5) .bar i{transition-delay:.3s}.rule-r:nth-child(6) .bar i{transition-delay:.4s}
.radar{position:absolute;left:50%;top:44%;width:340px;height:340px;margin:-170px 0 0 -170px;pointer-events:none}
.radar i{position:absolute;inset:0;border-radius:50%;border:1px solid var(--lav);opacity:0}
.sv.on .radar i{animation:radar 3.6s ease-out infinite}
.sv.on .radar i:nth-child(2){animation-delay:1.2s}.sv.on .radar i:nth-child(3){animation-delay:2.4s}
.sv-n{position:absolute;left:50%;top:44%;width:min(340px,84%);translate:-50% -50%}
.sv-n .ncard{transition:transform .8s .2s var(--ease),opacity .8s .2s var(--ease);transform:translateY(-14px);opacity:0}
.sv.on .sv-n .ncard{transform:none;opacity:1}
.chans{position:absolute;left:50%;bottom:72px;translate:-50% 0;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:90%}
.chans span{height:28px;display:inline-flex;align-items:center;padding:0 12px;border-radius:9999px;border:1px solid var(--lilac);background:#fff;font-size:12.5px;font-weight:400;color:var(--ink)}
.lat{position:absolute;left:24px;right:24px;bottom:28px;display:flex;align-items:center;gap:12px;font-size:12.5px;font-weight:400;color:var(--slate);white-space:nowrap}
.lat-bar{position:relative;flex:1;height:1px;background:var(--lav)}
.lat-bar i{position:absolute;top:-3px;width:7px;height:7px;margin-left:-3px;border-radius:50%;background:var(--ink)}
.sv.on .lat-bar i{animation:travel 1.4s var(--ease) infinite}

/* ── blocs fonctionnalité ── */
.feat{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:clamp(40px,6vw,104px);align-items:center}
.feat.alt .feat-vis{order:-1}
.feat .tlink{margin-top:32px}
.flist{margin-top:30px;display:grid;gap:14px}
.flist li{display:flex;align-items:flex-start;gap:12px;font-size:16px;font-weight:400;color:var(--steel)}
.flist .chk{margin-top:3px}
.lp.anim .flist .chk path{animation:none}
.flist[data-in] .chk path,.lp:not(.anim) .flist .chk path{animation:draw .7s var(--ease) forwards;animation-delay:calc(.35s + var(--i,0) * .12s)}

/* écran « verrouillé » */
.lock{position:relative;min-height:520px;padding:30px;border:1px solid var(--frost);border-radius:4px;background:var(--mist);overflow:hidden}
.lock::before{content:'';position:absolute;inset:0;background-image:radial-gradient(var(--frost) 1px,transparent 1px);background-size:22px 22px;pointer-events:none}
.lock>*{position:relative}
.lock-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px}
.lock-time{font-size:clamp(60px,6.4vw,86px);font-weight:300;letter-spacing:-.055em;line-height:.9}
.lock-date{padding-bottom:8px;font-size:14px;font-weight:400;color:var(--slate);text-align:right}
.pos{margin-top:26px;padding:14px 16px;border:1px solid var(--frost);border-radius:4px;background:var(--card)}
.pos-top{display:flex;justify-content:space-between;font-size:11.5px;font-weight:400;letter-spacing:.04em;text-transform:uppercase;color:var(--slate)}
.lock-timer{color:var(--ink);letter-spacing:0}
.pos-mid{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:15px;font-weight:400}
.pos-mid .sym{font-weight:500}
.pos-mid .pnl{margin-left:auto}
.spark{display:block;width:100%;height:52px;margin-top:10px}
.spark-line{fill:none;stroke:var(--ink);stroke-width:1.6;stroke-linejoin:round}
.spark-area{fill:var(--wash)}
.lock-slot{display:grid;margin-top:16px}
.lock-slot>*{grid-area:1/1;min-width:0}
.lock-ghost{visibility:hidden;pointer-events:none}
.lock-stack{display:grid;align-content:start}
.lock-stack.out .nw{animation:nOut .45s var(--ease) both}

/* ── grille détecteurs ── */
.det-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:64px;border-top:1px solid var(--frost);border-left:1px solid var(--frost);border-radius:4px;overflow:hidden}
.det{position:relative;min-height:250px;padding:32px;background:var(--card);border-right:1px solid var(--frost);border-bottom:1px solid var(--frost);overflow:hidden}
[data-spot]::before{content:'';position:absolute;inset:0;z-index:0;background:radial-gradient(380px circle at var(--mx,50%) var(--my,50%),var(--spot),transparent 62%);opacity:0;transition:opacity .45s;pointer-events:none}
[data-spot]:hover::before{opacity:1}
[data-spot]>*{position:relative;z-index:1}
.det::after{content:'';position:absolute;left:0;top:0;z-index:2;width:100%;height:2px;background:var(--ink);transform:scaleX(0);transform-origin:0 50%;transition:transform .6s var(--ease)}
.det:hover::after{transform:scaleX(1)}
.det-top{display:flex;align-items:center;justify-content:space-between}
.det-ic{width:28px;height:28px;fill:none;stroke:var(--ink);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.det-ic *{stroke-dasharray:1;stroke-dashoffset:0}
.det:hover .det-ic *{animation:redraw 1s var(--ease)}
@keyframes redraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.det-lv{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:400;color:var(--slate)}
.det h3{margin-top:34px;font-size:23px;font-weight:300;letter-spacing:-.022em;transition:color .3s}
.det:hover h3{color:var(--ink)}
.det p{margin-top:10px;font-size:15px;line-height:1.5;color:var(--steel)}
.det-more{margin-top:32px;max-width:76ch;font-size:16px;line-height:1.55;color:var(--steel)}
.det-more strong{color:var(--mid)}

/* ── courbe de capital ── */
.cc{border:1px solid var(--frost);border-radius:4px;background:#fff;overflow:hidden}
.cc-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;height:54px;padding:0 18px;border-bottom:1px solid var(--frost);background:var(--mist);font-size:13px;font-weight:500}
.tabs{display:flex;gap:2px;padding:3px;border:1px solid var(--frost);border-radius:4px;background:#fff}
.tab{height:28px;padding:0 11px;border-radius:3px;font-size:12.5px;font-weight:400;color:var(--steel);transition:background-color .3s,color .3s}
.tab:hover{color:var(--ink)}
.tab.on{background:var(--wash);color:var(--ink)}
.cc-k{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid var(--frost)}
.cc-k>div{padding:16px 18px}
.cc-k>div+div{border-left:1px solid var(--frost)}
.cc-k .v{font-size:32px;margin-top:6px}
.chart{position:relative;padding:22px 18px 14px;cursor:crosshair}
.chart svg{display:block;width:100%;height:auto;overflow:visible}
.c-grid line{stroke:var(--frost);stroke-width:1}
.c-line{fill:none;stroke:var(--ink);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.c-area{fill:url(#cgrad)}
.lp.anim .c-line:not(.go){stroke-dasharray:1;stroke-dashoffset:1}
.lp.anim .c-area:not(.go){opacity:0}
.c-line.go{stroke-dasharray:1;animation:redraw 1.8s var(--ease) both}
.c-area.go{animation:rvFade 1.1s .8s both}
.xh{position:absolute;top:22px;bottom:14px;width:1px;background:var(--lav);opacity:0;pointer-events:none;transition:opacity .2s}
.xh-dot{position:absolute;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:#fff;border:2px solid var(--ink);opacity:0;pointer-events:none;transition:opacity .2s}
.xh-tip{position:absolute;top:6px;translate:-50% 0;padding:6px 10px;border:1px solid var(--frost);border-radius:4px;background:rgba(255,255,255,.94);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-size:12.5px;font-weight:400;color:var(--steel);white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .2s}
.xh-tip b{color:var(--mid)}
.chart.hover .xh,.chart.hover .xh-dot,.chart.hover .xh-tip{opacity:1}

/* ── timeline journal vs Caldra ── */
.tl{--lw:190px;position:relative;margin-top:72px;user-select:none}
.tl-hours{position:relative;height:34px;margin-left:var(--lw);font-size:12.5px;font-weight:400;color:var(--slate)}
.tl-hours span{position:absolute;top:0;translate:-50% 0}
.tl-hours span:first-child{translate:0 0}.tl-hours span:last-child{translate:-100% 0}
.tl-lane{display:grid;grid-template-columns:var(--lw) minmax(0,1fr);align-items:center;height:118px;border-top:1px solid var(--frost)}
.tl-lane:last-of-type{border-bottom:1px solid var(--frost)}
.tl-name{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:400}
.tl-name i{width:8px;height:8px;border-radius:50%;background:var(--ink)}
.tl-j .tl-name{color:var(--slate)}.tl-j .tl-name i{background:var(--smoke)}
.tl-track{position:relative;height:100%}
.tl-track::before{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:var(--frost)}
.tl-j .tl-track::before{background:none;border-top:1px dashed var(--lilac)}
.tl-bar{position:absolute;left:0;top:50%;height:2px;margin-top:-1px;width:calc(var(--tp,0) * 100%);background:var(--ink)}
.tl-tick{position:absolute;top:50%;width:1px;height:14px;margin-top:-7px;background:var(--smoke);opacity:0;transition:opacity .3s}
.tl-tick.on{opacity:1}
.ev{position:absolute;top:50%}
.ev-dot{position:absolute;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#fff;border:2px solid var(--ink);scale:0;transition:scale .5s var(--ease)}
.tl-j .ev-dot{border-color:var(--smoke)}
.ev.on .ev-dot{scale:1}
.ev-lbl{position:absolute;bottom:14px;left:-2px;width:max-content;max-width:230px;font-size:13px;line-height:1.35;font-weight:400;color:var(--steel);opacity:0;translate:0 8px;transition:opacity .45s var(--ease),translate .6s var(--ease)}
.ev-lbl b{display:block;color:var(--ink);font-weight:500}
.tl-j .ev-lbl b{color:var(--mid)}
.ev.r .ev-lbl{left:auto;right:-2px;text-align:right}
.ev.on .ev-lbl{opacity:1;translate:0 0}
.ev-note{position:absolute;top:50%;margin-top:12px;font-size:13px;font-weight:400;color:var(--smoke);white-space:nowrap;opacity:0;transition:opacity .5s}
.ev-note.on{opacity:1}
.tl-headwrap{position:absolute;top:0;bottom:0;left:var(--lw);right:0;pointer-events:none}
.tl-head{position:absolute;top:34px;bottom:0;left:calc(var(--tp,0) * 100%);width:1px;background:var(--mid)}
.tl-time{position:absolute;top:-32px;left:0;translate:calc(var(--tp,0) * -100%) 0;white-space:nowrap;padding:3px 8px;border-radius:4px;background:var(--mid);color:#fff;font-size:12px;font-weight:400}
.tl-list{display:none}
.cmp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin-top:56px}
.cmp-col{position:relative;padding:32px;border:1px solid var(--frost);border-radius:4px;background:#fff;overflow:hidden;transition:border-color .35s}
.cmp-col.new{background:var(--wash);border-color:var(--lilac)}
.cmp-col:hover{border-color:var(--lav)}
.cmp-l{font-size:13px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--slate)}
.cmp-col.new .cmp-l{color:var(--ink)}
.cmp-col li{display:flex;align-items:flex-start;gap:12px;padding:14px 0;border-bottom:1px solid var(--frost);font-size:16px;font-weight:400;color:var(--steel);transition:transform .4s var(--ease),color .3s}
.cmp-col.new li{color:var(--mid);border-bottom-color:var(--lilac)}
.cmp-col li:last-child{border-bottom:none}
.cmp-col li:hover{transform:translateX(4px)}
.cmp-col ul{margin-top:14px}
.dash{width:14px;height:1px;margin-top:11px;background:var(--smoke);flex-shrink:0}
.cmp-col .chk{margin-top:3px}

/* ── tarifs ── */
.plans{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;max-width:1000px;margin-top:64px}
.plan{position:relative;padding:36px;border:1px solid var(--frost);border-radius:4px;background:var(--card);overflow:hidden;transition:border-color .35s,transform .6s var(--ease)}
.plan:hover{border-color:var(--lav);transform:translateY(-6px)}
.plan-max{border-color:var(--lilac)}
.plan-max>.plan-top{position:absolute;left:0;right:0;top:0;height:3px;background:var(--ink)}
.plan-name{font-size:14px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--slate)}
.plan-max .plan-name{color:var(--ink)}
.plan-pop{position:absolute;top:32px;right:32px;display:inline-flex;align-items:center;height:26px;padding:0 11px;border-radius:9999px;background:var(--wash);color:var(--ink);font-size:12px;font-weight:500}
.plan-price{display:flex;align-items:baseline;gap:6px;margin-top:22px;font-size:68px;font-weight:300;letter-spacing:-.05em;line-height:1}
.plan-price small{font-size:16px;font-weight:400;letter-spacing:-.01em;color:var(--slate)}
.plan-desc{margin-top:20px;padding-bottom:24px;border-bottom:1px solid var(--frost);font-size:16px;line-height:1.45;color:var(--steel)}
.plan-f{display:grid;gap:13px;margin:24px 0 34px}
.plan-f li{display:flex;align-items:flex-start;gap:12px;font-size:15px;font-weight:400}
.plan-f li.dim{color:var(--slate)}
.plan-f .chk{margin-top:2px}
.lp.anim .plan-f .chk path{animation:none}
.plans[data-in] .plan-f .chk path,.lp:not(.anim) .plan-f .chk path{animation:draw .6s var(--ease) forwards;animation-delay:calc(.5s + var(--i,0) * .07s)}
.plan .btn{width:100%}
.price-note{margin-top:28px;font-size:14px;font-weight:400;color:var(--slate)}

/* ── FAQ ── */
.faq{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(40px,6vw,104px)}
.faq-side{margin-top:28px;font-size:16px;line-height:1.5;color:var(--steel)}
.faq-side a{color:var(--ink)}
.qa{border-top:1px solid var(--frost)}
.qa:last-child{border-bottom:1px solid var(--frost)}
.qa-q{display:flex;align-items:center;justify-content:space-between;gap:24px;width:100%;padding:26px 0;font-size:clamp(18px,1.6vw,21px);font-weight:300;letter-spacing:-.015em;transition:color .3s,padding .4s var(--ease)}
.qa-q:hover{color:var(--ink);padding-left:6px}
.qa-ic{position:relative;width:14px;height:14px;flex-shrink:0}
.qa-ic::before,.qa-ic::after{content:'';position:absolute;left:0;top:50%;width:14px;height:1.5px;margin-top:-.75px;background:currentColor;transition:transform .45s var(--ease)}
.qa-ic::after{transform:rotate(90deg)}
.qa.open .qa-ic::after{transform:rotate(0deg)}
.qa.open .qa-q{color:var(--ink)}
.qa-a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .5s var(--ease)}
.qa.open .qa-a{grid-template-rows:1fr}
.qa-a>div{min-height:0;overflow:hidden}
.qa-a p{padding-bottom:26px;max-width:62ch;font-size:16px;line-height:1.55;color:var(--steel)}

/* ── appel final ── */
.final{padding:clamp(24px,4vw,48px) 0 clamp(88px,10vw,136px)}
.cta-card{position:relative;overflow:hidden;border-radius:4px;background:var(--btn);color:#fff;padding:clamp(52px,7vw,104px) clamp(28px,6vw,88px)}
.cta-card[data-spot]::before{background:radial-gradient(520px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.16),transparent 60%)}
.cta-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.09) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:linear-gradient(100deg,transparent 25%,#000 85%);mask-image:linear-gradient(100deg,transparent 25%,#000 85%);pointer-events:none}
.cta-line{position:absolute;left:0;right:0;bottom:0;width:100%;height:75%;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,.25),#000 60%);mask-image:linear-gradient(90deg,rgba(0,0,0,.25),#000 60%)}
.cta-line path{fill:none;stroke:rgba(255,255,255,.5);stroke-width:1.5;stroke-linejoin:round;stroke-dasharray:1}
.lp.anim .cta-card:not([data-in]) .cta-line path{stroke-dashoffset:1}
.lp.anim .cta-card[data-in] .cta-line path{stroke-dashoffset:1;animation:draw 3s .3s linear forwards}
.cta-card h2{font-size:clamp(36px,4.8vw,64px);font-weight:300;line-height:1.03;letter-spacing:-.035em;max-width:15ch}
.cta-card em{color:#d6d9fc}
.cta-card p{margin-top:22px;max-width:44ch;font-size:clamp(17px,1.6vw,21px);line-height:1.45;color:#d6d9fc}
.cta-card .cta-row{margin-top:40px}

/* ── pied de page ── */
.foot{padding:72px 0 40px;background:var(--mist);border-top:1px solid var(--frost)}
.foot-grid{display:grid;grid-template-columns:1.5fr repeat(3,minmax(0,1fr));gap:40px}
.foot-tag{margin-top:16px;max-width:34ch;font-size:15px;line-height:1.5;color:var(--steel)}
.foot h4{margin-bottom:14px;font-size:13px;font-weight:500;color:var(--mid)}
.fl{display:block;width:max-content;padding:5px 0;font-size:14.5px;font-weight:400;color:var(--steel);transition:color .25s,transform .4s var(--ease)}
.fl:hover{color:var(--ink);transform:translateX(3px)}
.foot-bot{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:56px;padding-top:24px;border-top:1px solid var(--frost);font-size:13px;font-weight:400;color:var(--slate)}

/* ── passages sombres (« nuit ») ──
   .dk redéfinit la palette : tout composant posé dedans passe en sombre.
   .night = bande pleine largeur bleu nuit, grille fine et lumière qui suit le curseur. */
.dk{
  --ink:#a397ff;--ink-2:#c2b9ff;--mid:#f4f6fb;--slate:#8494b2;--steel:#aab6cf;--smoke:#5f7293;
  --mist:rgba(255,255,255,.04);--frost:rgba(255,255,255,.1);--lav:rgba(163,151,255,.42);--lilac:rgba(163,151,255,.28);
  --wash:rgba(110,90,255,.2);--card:#0a213d;--glass:rgba(10,33,61,.88);--ghost:rgba(255,255,255,.04);
  --dim:rgba(255,255,255,.15);--spot:rgba(130,110,255,.22);
  color:var(--mid)
}
.lp .night{position:relative;background:var(--night);isolation:isolate}
.night[data-spot]::before{background:radial-gradient(720px circle at var(--mx,50%) var(--my,20%),rgba(115,95,255,.14),transparent 62%)}
.night>.ngrid{position:absolute;inset:0;z-index:0;pointer-events:none;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:64px 64px;background-position:center top;-webkit-mask-image:radial-gradient(ellipse 75% 55% at 50% 0%,#000 10%,transparent 78%);mask-image:radial-gradient(ellipse 75% 55% at 50% 0%,#000 10%,transparent 78%)}
.dk .det{background:transparent}
.dk .lock{background:linear-gradient(165deg,rgba(83,58,253,.3),rgba(83,58,253,.05) 52%,rgba(255,255,255,.02));border-color:rgba(255,255,255,.12)}
.sess.dk,.plan.dk{background:var(--night);border-color:var(--night)}
.plan.dk:hover{border-color:var(--lav)}
.final.night{padding-top:clamp(88px,10vw,136px)}

/* manifeste : courbe de marché tracée au fil du scroll (--mp = progression 0 → 1) */
.mf-sec{--mp:1}
.night>.mf-line{position:absolute;left:0;right:0;bottom:0;width:100%;height:64%;z-index:0;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,.12),#000 62%);mask-image:linear-gradient(90deg,rgba(0,0,0,.12),#000 62%)}
.ml{fill:none;stroke:rgba(163,151,255,.55);stroke-width:1.5;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--mp))}
.ma{fill:url(#mlg);opacity:calc(var(--mp) * .85)}
.mpg{opacity:clamp(0,(var(--mp) - var(--at)) * 30,1)}

/* ── responsive ── */
@media (max-width:1100px){
  .hero-in{grid-template-columns:1fr}
  .hv{max-width:680px;margin-top:16px}
  .display{max-width:14ch}
}
@media (max-width:999px){
  .steps{height:auto}
  .steps-pin{position:static;height:auto;display:block;padding:clamp(88px,11vw,144px) 0}
  .steps-in{grid-template-columns:1fr}
  .steps-track{display:none}
  .steps-list{padding-left:0}
  .step{opacity:1;cursor:default}
  .step::before{display:none}
  .step-p{grid-template-rows:1fr}
  .steps-vis{aspect-ratio:auto;max-height:none;display:grid;gap:16px}
  .sv{position:relative;inset:auto;height:360px;opacity:1;translate:none;scale:none}
  .sv-rules{height:auto;padding:56px 16px 20px}
  .sv-rules .rules{position:relative;left:auto;top:auto;translate:none;width:100%;max-width:420px;margin:0 auto}
  .feat{grid-template-columns:1fr}
  .feat.alt .feat-vis{order:0}
  .faq{grid-template-columns:1fr}
  .lock{min-height:480px}
}
@media (max-width:860px){
  .nav-links{display:none}
  .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .stat:nth-child(3){padding-left:0}
  .stat:nth-child(3)::before{display:none}
  .det-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .plans,.cmp{grid-template-columns:1fr}
  .foot-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tl{--lw:96px}
  .tl-hours span:nth-child(even){display:none}
  .tl-name{font-size:13.5px}
  .ev-lbl,.ev-note{display:none}
  .tl-list{display:grid;gap:10px;margin-top:24px}
  .tl-list li{display:flex;gap:12px;font-size:14px;line-height:1.4;font-weight:400;color:var(--steel);opacity:.3;transition:opacity .4s}
  .tl-list li.on{opacity:1}
  .tl-list b{color:var(--ink);font-weight:500;flex-shrink:0}
}
@media (max-width:600px){
  .nav-r .btn-g{display:none}
  .hero{padding-top:44px}
  .cta-row{flex-direction:column;align-items:stretch}
  .cta-row .btn{width:100%}
  .kpis{grid-template-columns:1fr 1fr}
  .row{grid-template-columns:42px minmax(0,1fr) 58px 70px}
  .row .qty{display:none}
  .sess-acct{display:none}
  .toast{left:12px;right:12px;bottom:-30px;width:auto}
  .hv-plate{transform:translate(10px,10px)}
  .det-grid{grid-template-columns:1fr}
  .det{min-height:0}
  .foot-grid{grid-template-columns:1fr}
  .lock{padding:22px}
  .cc-bar{height:auto;padding:12px 14px;flex-wrap:wrap}
  .cc-k .v{font-size:24px}
  .sv-svg{inset:48px 10px 14px;width:calc(100% - 20px);height:calc(100% - 62px)}
  .pbox .ps{display:none}
  .pbox .pt{font-size:18px;transform:translateY(8px)}
  .cbox .ct{font-size:22px}
  .cbox .cs{font-size:15px}
}
@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  .lp *,.lp *::before,.lp *::after{animation-duration:.001ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.001ms!important;transition-delay:0s!important}
  .tk-track{animation:none!important}
}
`

/* ── petits blocs réutilisés ─────────────────────────────────────────────── */

const HA = '<svg class="ha" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path class="ha-l" d="M0 5h7"/><path class="ha-t" d="M1 1l4 4-4 4"/></svg>'
const CHK = '<svg class="chk" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" pathLength="1"/></svg>'
const MARK = '<svg class="mark" viewBox="36 40 116 112" aria-hidden="true"><path d="M120 52A52 52 0 1 0 120 140L120 124A36 36 0 1 1 120 68Z"/><circle cx="138" cy="96" r="8" opacity=".6"/></svg>'
const lvl = (n: number) => `<span class="lvl l${n}" aria-hidden="true"><i></i><i></i><i></i></span>`
const EMPTY_ALERTS = `<div class="empty">${CHK}Aucune alerte. Session propre.</div>`

// Notifications de l'écran « position ouverte » (boucle animée + copie invisible qui réserve la place)
const NOTIFS = [
  { lv: 1, title: 'Re-entrée immédiate', msg: 'Repositionné 38 secondes après ta sortie.' },
  { lv: 2, title: 'Revenge sizing détecté', msg: 'Taille ×1,8 après une perte. Respire avant la suite.' },
]
const ncard = (n: typeof NOTIFS[number]) =>
  `<div class="ncard"><div class="n-h"><span class="n-ic">${MARK}</span><span class="n-app">Caldra</span>${lvl(n.lv)}<span class="n-t">maintenant</span></div><div class="n-title">${n.title}</div><div class="n-msg">${n.msg}</div></div>`
const LOCK_GHOST = [...NOTIFS].reverse().map(n => `<div class="nw"><div>${ncard(n)}</div></div>`).join('')

/** Découpe un titre en mots animables ; *mot* = accent indigo. */
function words(src: string): string {
  let i = 0
  return src.split(/(\*[^*]+\*)/).filter(Boolean).map(seg => {
    const em = seg.length > 2 && seg[0] === '*' && seg[seg.length - 1] === '*'
    const text = em ? seg.slice(1, -1) : seg
    return text.split(/(\s+)/).map(tok => {
      if (!tok) return ''
      if (/^\s+$/.test(tok)) return ' '
      return `<span class="w"><span style="--i:${i++}">${em ? `<em>${tok}</em>` : tok}</span></span>`
    }).join('')
  }).join('')
}

/** Paragraphe « manifeste » : chaque mot s'allume au fil du scroll. */
function scrubWords(src: string): string {
  return src.split(/(\*[^*]+\*)/).filter(Boolean).map(seg => {
    const k = seg.length > 2 && seg[0] === '*' && seg[seg.length - 1] === '*'
    const text = k ? seg.slice(1, -1) : seg
    return text.split(/(\s+)/).map(tok => !tok ? '' : /^\s+$/.test(tok) ? ' ' : `<span class="mw${k ? ' mk' : ''}">${tok}</span>`).join('')
  }).join('')
}

/** Générateur pseudo-aléatoire déterministe (même rendu serveur et client). */
function rng(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/* Courbe de prix décorative du hero (viewBox 1440×520) avec deux « chocs ». */
const HERO = (() => {
  const r = rng(11)
  const n = 96
  const pts: [number, number][] = []
  let y = 430
  for (let i = 0; i < n; i++) {
    y += (r() - 0.5) * 30 - 2.4
    if (i === 34) y += 58
    if (i === 62) y += 96
    y = Math.max(110, Math.min(490, y))
    pts.push([(i / (n - 1)) * 1440, y])
  }
  const line = 'M' + pts.map(([x, yy]) => `${x.toFixed(1)} ${yy.toFixed(1)}`).join('L')
  const pings = [34, 62].map(i => ({ x: pts[i][0], y: pts[i][1], delay: 0.4 + 3.2 * (i / (n - 1)) }))
  return { line, area: `${line}L1440 520L0 520Z`, pings }
})()

/* Jeux de données de la courbe de capital (onglets 7 j / 30 j / Tout). */
function equity(seed: number, n: number, drift: number, vol: number): number[] {
  const r = rng(seed)
  const out = [0]
  let v = 0
  for (let i = 1; i < n; i++) { v += (r() - 0.5) * vol + drift; out.push(Math.round(v)) }
  return out
}
function geom(data: number[]) {
  const W = 600, H = 200, pad = 14
  const min = Math.min(...data), max = Math.max(...data)
  const pts = data.map((v, i): [number, number] => [
    (i / (data.length - 1)) * W,
    pad + (1 - (v - min) / (max - min || 1)) * (H - pad * 2),
  ])
  const line = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')
  return { pts, line, area: `${line}L${W} ${H}L0 ${H}Z` }
}
const DATASETS: Record<string, { data: number[]; wr: number; pf: number; avg: number }> = {
  '7j': { data: equity(4, 18, 24, 150), wr: 61, pf: 2.05, avg: 31 },
  '30j': { data: equity(9, 64, 12, 140), wr: 58, pf: 1.84, avg: 27 },
  all: { data: equity(21, 150, 8, 150), wr: 55, pf: 1.62, avg: 24 },
}
const GEOM: Record<string, ReturnType<typeof geom>> = {
  '7j': geom(DATASETS['7j'].data),
  '30j': geom(DATASETS['30j'].data),
  all: geom(DATASETS.all.data),
}

/* ── contenu ─────────────────────────────────────────────────────────────── */

const TICKER: [string, number][] = [
  ['Revenge sizing', 2], ['Re-entrée immédiate', 1], ['Pertes consécutives', 2], ['Drawdown', 3],
  ['Hors horaires', 1], ['Overtrading', 2], ['Trade pendant news', 2], ['Stop non respecté', 2],
  ['Risque dépassé', 2], ['Acharnement directionnel', 3], ["Sizing d'euphorie", 2], ['Sur-exposition', 2],
  ['Aucun stop', 2], ["Cadence qui s'emballe", 2], ['Drawdown franchi', 3], ['Coupe les gains', 2],
  ['Désespoir fin de session', 2], ['Actif inhabituel', 1], ['Gains rendus', 2], ['Dernière cartouche', 2],
  ['Retournement à chaud', 2], ['Objectif du jour atteint', 2], ['Empilement', 2],
]
const TK = TICKER.map(([n, l]) => `<span class="tk-i">${lvl(l)}${n}</span>`).join('')

const DETECTORS = [
  { name: 'Revenge sizing', lv: 2, icon: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>', desc: 'La taille de position grimpe juste après une perte. Caldra compare chaque entrée aux précédentes.' },
  { name: 'Re-entrée immédiate', lv: 1, icon: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.4"/>', desc: "Reprendre un trade quelques secondes après la sortie. L'impulsion, pas l'analyse." },
  { name: 'Série de pertes', lv: 2, icon: '<line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="7.8" y2="7.8"/><line x1="16.2" y1="16.2" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/>', desc: "Pertes consécutives au-delà de ton seuil, le point où l'émotion prend la main." },
  { name: 'Alerte drawdown', lv: 3, icon: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', desc: 'Perte du jour qui approche ou dépasse ta limite. Préventive à 80&nbsp;%, stop à 100&nbsp;%.' },
  { name: 'Hors session', lv: 1, icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', desc: 'Entrée en dehors de tes horaires. Fatigue, ennui ou opportunisme.' },
  { name: 'Suractivité', lv: 2, icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', desc: 'Nombre de trades qui dépasse ta limite de session. Plus tu forces, plus ça dérape.' },
  { name: 'Trade pendant news', lv: 2, icon: '<path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/>', desc: "Entrée à ±10 min d'un événement macro à fort impact. Caldra croise le calendrier éco." },
  { name: 'Stop non respecté', lv: 2, icon: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>', desc: "Perte réalisée au-delà de ton risque par trade. Le stop n'a pas tenu." },
  { name: 'Acharnement directionnel', lv: 3, icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', desc: 'Reprendre le même actif, même sens, après deux pertes d’affilée sur ce setup.' },
]
const DET_HTML = DETECTORS.map(d => `
      <article class="det" data-spot>
        <div class="det-top">
          <svg class="det-ic" viewBox="0 0 24 24" aria-hidden="true">${d.icon.replace(/<(polyline|path|line|circle)/g, '<$1 pathLength="1"')}</svg>
          <span class="det-lv">${lvl(d.lv)}Niveau ${d.lv}</span>
        </div>
        <h3>${d.name}</h3>
        <p>${d.desc}</p>
      </article>`).join('')

/* Timeline : journée de 09:00 à 21:00 (720 min). */
const at = (h: number, m: number) => (h * 60 + m - 540) / 720
const pct = (v: number) => `${(v * 100).toFixed(2)}%`
const TL_HOURS = [9, 11, 13, 15, 17, 19, 21].map(h => `<span style="left:${pct((h - 9) / 12)}">${String(h).padStart(2, '0')}:00</span>`).join('')
const TL_TICKS = ([[10, 54], [11, 21], [11, 37], [11, 38], [13, 42], [13, 58], [14, 5]] as const)
  .map(([h, m]) => `<i class="tl-tick" style="left:${pct(at(h, m))}" data-at="${at(h, m).toFixed(4)}"></i>`).join('')
const TL_EVENTS = [
  { lane: 'c', x: at(11, 38), time: '11:38', title: 'Revenge sizing', text: 'Alerte en direct. Tu reprends ta taille.', right: true },
  { lane: 'c', x: at(14, 5), time: '14:05', title: 'Drawdown à 80&nbsp;%', text: 'Alerte préventive. Tu coupes la session.' },
  { lane: 'j', x: at(20, 30), time: '20:30', title: 'Relecture du soir', text: "Tu découvres l'erreur. Le mal est fait.", right: true },
]
const evHTML = (lane: string) => TL_EVENTS.filter(e => e.lane === lane).map(e => `
          <div class="ev${e.right ? ' r' : ''}" style="left:${pct(e.x)}" data-at="${(e.x - 0.002).toFixed(4)}">
            <i class="ev-dot"></i><div class="ev-lbl"><b>${e.time} · ${e.title}</b>${e.text}</div>
          </div>`).join('')
const TL_LIST = TL_EVENTS.map(e => `<li data-at="${(e.x - 0.002).toFixed(4)}"><b>${e.time}</b><span>${e.lane === 'c' ? 'Caldra' : 'Journal'} · ${e.title}. ${e.text}</span></li>`).join('')

const FAQ = [
  ['Quels brokers sont pris en charge&nbsp;?', 'cTrader, MetaTrader 5, Interactive Brokers et Tradovate. La connexion se fait directement depuis ton compte, sans extension ni logiciel à installer.'],
  ['Caldra peut-il passer des ordres sur mon compte&nbsp;?', 'Non. La connexion est en lecture seule. Caldra lit tes trades pour les analyser, il ne place, ne modifie et ne ferme jamais une position.'],
  ['Mes identifiants sont-ils en sécurité&nbsp;?', 'Pour MetaTrader 5, tu renseignes ton mot de passe investisseur (lecture seule), chiffré en AES-256-GCM avant stockage. Pour cTrader et Interactive Brokers, la connexion passe par leur autorisation officielle&nbsp;: ton mot de passe principal ne transite jamais par Caldra.'],
  ["Qu'est-ce que Caldra fait qu'un journal ne fait pas&nbsp;?", "Il t'alerte pendant la session, au moment où le comportement dérape, pas le soir une fois la perte encaissée. C'est la seule différence qui change une décision."],
]
const FAQ_HTML = FAQ.map(([q, a]) => `
        <div class="qa">
          <button class="qa-q" type="button" aria-expanded="false"><span>${q}</span><i class="qa-ic" aria-hidden="true"></i></button>
          <div class="qa-a"><div><p>${a}</p></div></div>
        </div>`).join('')

const PRO = ['14 détecteurs comportementaux', 'Dashboard temps réel', 'Alertes Discord', 'Personnalisation des règles', 'Rapport mensuel', 'Historique illimité']
const MAX = ['23 détecteurs comportementaux', 'Règles configurables (on/off + seuils)', 'Mode prop firm (FTMO, FundedNext…)', 'Débriefs IA&nbsp;: jour, semaine, mois', 'Alertes Telegram', 'Rapport hebdomadaire']
const feats = (list: string[], offset = 0) => list.map((f, i) => `<li style="--i:${i + offset}">${CHK}<span>${f}</span></li>`).join('')

const HTML = `
<div class="prog" aria-hidden="true"></div>

<div class="banner" id="top">
  <div class="wrap">
    <span class="pulse" aria-hidden="true"></span>
    <span><b>Phase de test</b>&nbsp;: accès gratuit, sans carte bancaire.</span>
    <a href="/signup">En profiter ${HA}</a>
  </div>
</div>

<nav class="nav" aria-label="Navigation principale">
  <div class="wrap">
    <a href="#top" class="logo" aria-label="Caldra, retour en haut"><span class="logo-m">${MARK}</span>Caldra</a>
    <div class="nav-links">
      <a href="#fonctionnement">Fonctionnement</a>
      <a href="#detecteurs">Détecteurs</a>
      <a href="#tarifs">Tarifs</a>
      <a href="#faq">FAQ</a>
    </div>
    <div class="nav-r">
      <a href="/login" class="btn btn-g sm">Connexion</a>
      <a href="/signup" class="btn btn-p sm" data-magnetic>Tester gratuitement ${HA}</a>
    </div>
  </div>
</nav>

<header class="hero">
  <div class="hero-bg" aria-hidden="true">
    <div class="hero-grid"></div>
    <svg class="hero-line" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice">
      <defs><linearGradient id="hlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8e9ff" stop-opacity=".95"/><stop offset="1" stop-color="#e8e9ff" stop-opacity="0"/></linearGradient></defs>
      <path class="hl-area" d="${HERO.area}"/>
      <path class="hl" d="${HERO.line}" pathLength="1"/>
      <path class="hl-glint" d="${HERO.line}" pathLength="1"/>
      ${HERO.pings.map(p => `<g><circle class="ping-ring" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" style="animation-delay:${p.delay.toFixed(2)}s"/><circle class="ping-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" style="animation-delay:${p.delay.toFixed(2)}s"/></g>`).join('')}
    </svg>
  </div>

  <div class="wrap hero-in">
    <div class="hero-txt">
      <a class="pill ent" style="--d:.02s" href="#detecteurs"><span class="pill-tag">Nouveau</span>5 nouvelles alertes, 23 détecteurs ${HA}</a>
      <h1 class="display">${words("Caldra t'arrête *pendant* le trade, pas le lendemain.")}</h1>
      <p class="hero-sub ent" style="--d:.55s">Caldra analyse ton comportement en direct et t'alerte au moment où tu dérailles&nbsp;: revenge sizing, re-entrée impulsive, overtrading, drawdown.</p>
      <div class="cta-row ent" style="--d:.7s">
        <a href="/signup" class="btn btn-p" data-magnetic>Tester gratuitement ${HA}</a>
        <a href="/login" class="btn btn-g" data-magnetic>J'ai déjà un compte</a>
      </div>
      <ul class="checks ent" style="--d:.85s">
        <li style="--i:0">${CHK}Accès testeur gratuit</li>
        <li style="--i:1">${CHK}Sans carte bancaire</li>
        <li style="--i:2">${CHK}Connexion en lecture seule</li>
      </ul>
    </div>

    <div class="hv" aria-label="Aperçu d'une session Caldra en direct" role="img">
      <div class="hv-plate" aria-hidden="true"></div>
      <div class="sess dk" aria-hidden="true">
        <div class="sess-bar">
          <span class="sess-dots"><i></i><i></i><i></i></span>
          <span class="sess-title">Caldra Session</span>
          <span class="sess-acct">BTCUSD · compte démo</span>
          <span class="sess-live"><span class="pulse"></span>en direct</span>
        </div>
        <div class="sess-body">
          <div class="kpis">
            <div class="kpi kpi-s">
              <svg class="ring" viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16" style="stroke-dashoffset:0"/></svg>
              <div><div class="k">Score</div><div class="v" data-k="score">100</div></div>
            </div>
            <div class="kpi"><div class="k">P&amp;L</div><div class="v" data-k="pnl">+60,00</div></div>
            <div class="kpi"><div class="k">Trades</div><div class="v" data-k="n">1</div></div>
            <div class="kpi"><div class="k">Réussite</div><div class="v" data-k="wr">100&nbsp;%</div></div>
          </div>
          <div class="blk-h"><span>Trades de la session</span><span>P&amp;L</span></div>
          <div class="rows">
            <div class="row"><span class="tm">10:54</span><span class="sym">US500</span><span><i class="dir">Long</i></span><span class="qty">1</span><span class="pl">+60,00</span></div>
          </div>
          <div class="blk-h"><span>Alertes</span><span class="blk-live"><span class="pulse"></span>temps réel</span></div>
          <div class="alerts">${EMPTY_ALERTS}</div>
        </div>
      </div>
      <div class="toast" aria-hidden="true">
        <div class="ncard">
          <div class="n-h"><span class="n-ic">${MARK}</span><span class="n-app">Caldra</span>${lvl(2)}<span class="n-t">maintenant</span></div>
          <div class="n-title">Revenge sizing détecté</div>
          <div class="n-msg">Taille ×1,8 après une perte. Respire avant la suite.</div>
        </div>
      </div>
    </div>
  </div>
</header>

<section class="ticker" aria-label="Quelques-uns des 23 détecteurs">
  <div class="tk-track"><div class="tk-set">${TK}</div><div class="tk-set" aria-hidden="true">${TK}</div></div>
</section>

<section class="wrap">
  <div class="integ" data-reveal>
    <span class="integ-l">Connexion directe, en lecture seule</span>
    <div class="integ-list">
      <span class="ig">cTrader</span><span class="ig">MetaTrader 5</span><span class="ig">Interactive Brokers</span><span class="ig soon">+ d'autres à venir</span>
    </div>
  </div>
</section>

<section class="sec dk night mf-sec" data-spot>
  <div class="ngrid" aria-hidden="true"></div>
  <svg class="mf-line" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="mlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#533afd" stop-opacity=".3"/><stop offset="1" stop-color="#533afd" stop-opacity="0"/></linearGradient></defs>
    <path class="ma" d="${HERO.area}"/>
    <path class="ml" d="${HERO.line}" pathLength="1"/>
    ${HERO.pings.map(p => `<g class="mpg" style="--at:${(p.x / 1440).toFixed(3)}"><circle class="ping-ring" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4"/><circle class="ping-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4"/></g>`).join('')}
  </svg>
  <div class="wrap">
    <p class="mf" data-scrub>${scrubWords("Un journal te montre tes erreurs une fois la session finie. Le mal est fait. Caldra lit chaque trade à la seconde où il passe et t'alerte *pendant* que la position est encore ouverte. *Tu peux encore corriger.* C'est là que ça compte.")}</p>
    <div class="stats" data-reveal="kids">
      <div class="stat"><div class="stat-n"><span data-count="23">23</span></div><div class="stat-l">détecteurs comportementaux</div></div>
      <div class="stat"><div class="stat-n">&lt;&thinsp;1&thinsp;s</div><div class="stat-l">entre ton trade et l'alerte</div></div>
      <div class="stat"><div class="stat-n">∞</div><div class="stat-l">d'historique, sur les deux plans</div></div>
      <div class="stat"><div class="stat-n"><span data-count="100">100</span>&thinsp;%</div><div class="stat-l">en lecture seule, aucun ordre passé</div></div>
    </div>
  </div>
</section>

<section class="steps" id="fonctionnement" data-steps>
  <div class="steps-pin">
    <div class="wrap steps-in">
      <div class="steps-txt">
        <div class="shead" data-reveal="words">
          <div class="label">Comment ça marche</div>
          <h2 class="h2">${words('Trois étapes. *Zéro saisie.*')}</h2>
        </div>
        <ol class="steps-list">
          <li class="steps-track" aria-hidden="true"><i class="steps-fill"></i></li>
          <li class="step on" data-i="0">
            <div class="step-n">01</div><h3>Connecte ta plateforme</h3>
            <div class="step-p"><div><p>Connexion directe en lecture seule. Tes trades remontent automatiquement, rien à saisir à la main.</p></div></div>
          </li>
          <li class="step" data-i="1">
            <div class="step-n">02</div><h3>Fixe tes règles</h3>
            <div class="step-p"><div><p>Horaires de session, risque par trade, drawdown max. Tes standards, pas des valeurs génériques.</p></div></div>
          </li>
          <li class="step" data-i="2">
            <div class="step-n">03</div><h3>Trade, Caldra veille</h3>
            <div class="step-p"><div><p>Dès qu'un pattern dangereux apparaît, tu reçois une alerte push + desktop en moins d'une seconde.</p></div></div>
          </li>
        </ol>
      </div>

      <div class="steps-vis" aria-hidden="true">
        <div class="sv on">
          <span class="sv-tag">01 · Connexion</span>
          <svg class="sv-svg" viewBox="0 0 520 370">
            <path id="cp1" class="cline" d="M196 76C262 76 254 185 320 185"/>
            <path id="cp2" class="cline" d="M196 185L320 185"/>
            <path id="cp3" class="cline" d="M196 294C262 294 254 185 320 185"/>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" repeatCount="indefinite"><mpath href="#cp1"/></animateMotion></circle>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" begin=".8s" repeatCount="indefinite"><mpath href="#cp2"/></animateMotion></circle>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" begin="1.6s" repeatCount="indefinite"><mpath href="#cp3"/></animateMotion></circle>
            <g class="pbox" transform="translate(16 46)"><rect width="180" height="60" rx="4"/><text class="pt" x="16" y="27">cTrader</text><text class="ps" x="16" y="45">Autorisation officielle</text></g>
            <g class="pbox" transform="translate(16 155)"><rect width="180" height="60" rx="4"/><text class="pt" x="16" y="27">MetaTrader 5</text><text class="ps" x="16" y="45">Mot de passe investisseur</text></g>
            <g class="pbox" transform="translate(16 264)"><rect width="180" height="60" rx="4"/><text class="pt" x="16" y="27">Interactive Brokers</text><text class="ps" x="16" y="45">Autorisation officielle</text></g>
            <g class="cbox" transform="translate(320 125)"><rect width="184" height="120" rx="4"/><text class="ct" x="20" y="44">Caldra</text><text class="cs" x="20" y="72">23 détecteurs</text><text class="cs" x="20" y="92">analyse en direct</text></g>
          </svg>
        </div>
        <div class="sv sv-rules">
          <span class="sv-tag">02 · Tes règles</span>
          <div class="rules">
            <div class="rules-h"><span>Règles de session</span><span class="tgl-w">Mode prop firm <i class="tgl"></i></span></div>
            <div class="rule-r"><div class="rule-t"><span>Horaires de session</span><b>09:30 → 16:00</b></div><div class="bar"><i style="--a:.2;--b:.66"></i></div></div>
            <div class="rule-r"><div class="rule-t"><span>Risque max par trade</span><b>1&nbsp;%</b></div><div class="bar"><i style="--a:0;--b:.25"></i></div></div>
            <div class="rule-r"><div class="rule-t"><span>Perte max du jour</span><b>300&nbsp;€</b></div><div class="bar"><i style="--a:0;--b:.6"></i></div></div>
            <div class="rule-r"><div class="rule-t"><span>Pertes consécutives</span><b>3</b></div><div class="bar"><i style="--a:0;--b:.5"></i></div></div>
            <div class="rule-r"><div class="rule-t"><span>Trades max par session</span><b>8</b></div><div class="bar"><i style="--a:0;--b:.4"></i></div></div>
          </div>
        </div>
        <div class="sv">
          <span class="sv-tag">03 · Alerte</span>
          <div class="radar"><i></i><i></i><i></i></div>
          <div class="sv-n">
            <div class="ncard">
              <div class="n-h"><span class="n-ic">${MARK}</span><span class="n-app">Caldra</span>${lvl(2)}<span class="n-t">maintenant</span></div>
              <div class="n-title">Drawdown à 80&nbsp;%</div>
              <div class="n-msg">Il te reste 60&nbsp;€ avant ta limite du jour. Ralentis.</div>
            </div>
          </div>
          <div class="chans"><span>Push mobile</span><span>Bureau</span><span>Telegram</span><span>Discord</span></div>
          <div class="lat"><span>Trade reçu</span><span class="lat-bar"><i></i></span><span>alerte en moins d'une seconde</span></div>
        </div>
      </div>
    </div>
  </div>
</section>

<div class="dk night" data-spot>
<div class="ngrid" aria-hidden="true"></div>

<section class="sec" id="alerte">
  <div class="wrap feat">
    <div class="feat-txt">
      <div class="shead" data-reveal="words">
        <div class="label">Le vrai différenciateur</div>
        <h2 class="h2">${words("L'alerte arrive *pendant* que la position est ouverte.")}</h2>
        <p class="lead">Au moment où tu augmentes ta taille après une perte, la notification tombe sur ton téléphone et sur ton écran. Tu peux encore corriger, c'est là que ça compte.</p>
      </div>
      <a href="/signup" class="tlink" data-reveal style="--d:.4s">Tester gratuitement ${HA}</a>
    </div>
    <div class="feat-vis" data-reveal="scale">
      <div class="lock" data-lock aria-hidden="true">
        <div class="lock-head"><div class="lock-time">11:38</div><div class="lock-date">Session de Londres<br>BTCUSD · compte démo</div></div>
        <div class="pos">
          <div class="pos-top"><span>Position ouverte</span><span class="lock-timer">00:14</span></div>
          <div class="pos-mid"><span class="sym">BTCUSD</span><i class="dir">Long</i><span>taille 0,9</span><span class="pnl" data-k="upnl">−12,40</span></div>
          <svg class="spark" viewBox="0 0 240 52" preserveAspectRatio="none"><path class="spark-area" d=""/><path class="spark-line" d="" vector-effect="non-scaling-stroke"/></svg>
        </div>
        <div class="lock-slot">
          <div class="lock-ghost">${LOCK_GHOST}</div>
          <div class="lock-stack"></div>
        </div>
      </div>
    </div>
  </div>
</section>

<div class="wrap"><div class="rule" data-reveal></div></div>

<section class="sec" id="detecteurs">
  <div class="wrap">
    <div class="shead" data-reveal="words">
      <div class="label">Ce qu'on détecte</div>
      <h2 class="h2">${words('Ce sont *tes* règles qui sont surveillées.')}</h2>
      <p class="lead">Horaires, risque par trade, pertes consécutives, drawdown. Tu fixes tes seuils, Caldra veille dessus et les durcit automatiquement en mode prop firm. Voici les détecteurs les plus parlants.</p>
    </div>
    <div class="det-grid" data-reveal="kids">${DET_HTML}
    </div>
    <p class="det-more" data-reveal>+ 14 autres&nbsp;: sizing d'euphorie, désespoir de fin de session, cadence qui s'emballe, sur-exposition, objectif du jour dépassé, tu coupes tes gains et laisses courir tes pertes… <strong>Vingt-trois détecteurs comportementaux en tout.</strong></p>
  </div>
</section>
</div>

<section class="sec" id="journal">
  <div class="wrap feat alt">
    <div class="feat-txt">
      <div class="shead" data-reveal="words">
        <div class="label">Journal automatique</div>
        <h2 class="h2">${words('Le journal se remplit *tout seul.*')}</h2>
        <p class="lead">Tes trades remontent directement de ta plateforme. Win rate, profit factor, courbe de capital, performance par actif&nbsp;: les statistiques d'un journal complet, sans jamais tenir de tableur.</p>
      </div>
      <ul class="flist" data-reveal>
        <li style="--i:0">${CHK}Win rate, profit factor, expectancy, R moyen</li>
        <li style="--i:1">${CHK}Courbe de capital, perf par symbole, jour et heure</li>
        <li style="--i:2">${CHK}Débriefs IA&nbsp;: jour, semaine, mois</li>
      </ul>
    </div>
    <div class="feat-vis" data-reveal="scale">
      <div class="cc" data-chart>
        <div class="cc-bar">
          <span>Caldra Journal</span>
          <div class="tabs" role="tablist" aria-label="Période">
            <button class="tab" type="button" data-set="7j">7 j</button>
            <button class="tab on" type="button" data-set="30j">30 j</button>
            <button class="tab" type="button" data-set="all">Tout</button>
          </div>
        </div>
        <div class="cc-k">
          <div><div class="k">Win rate</div><div class="v"><span data-c="wr">${DATASETS['30j'].wr}</span>&nbsp;%</div></div>
          <div><div class="k">Profit factor</div><div class="v" data-c="pf">${String(DATASETS['30j'].pf).replace('.', ',')}</div></div>
          <div><div class="k">Gain moyen</div><div class="v"><span data-c="avg">${DATASETS['30j'].avg}</span>&nbsp;€</div></div>
        </div>
        <div class="chart">
          <svg viewBox="0 0 600 200" aria-hidden="true">
            <defs><linearGradient id="cgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#533afd" stop-opacity=".16"/><stop offset="1" stop-color="#533afd" stop-opacity="0"/></linearGradient></defs>
            <g class="c-grid"><line x1="0" y1="50" x2="600" y2="50"/><line x1="0" y1="100" x2="600" y2="100"/><line x1="0" y1="150" x2="600" y2="150"/></g>
            <path class="c-area" d="${GEOM['30j'].area}"/>
            <path class="c-line" d="${GEOM['30j'].line}" pathLength="1"/>
          </svg>
          <i class="xh" aria-hidden="true"></i><i class="xh-dot" aria-hidden="true"></i><span class="xh-tip" aria-hidden="true"></span>
        </div>
      </div>
    </div>
  </div>
</section>

<div class="wrap"><div class="rule" data-reveal></div></div>

<section class="sec" id="comparatif">
  <div class="wrap">
    <div class="shead" data-reveal="words">
      <div class="label">Journal classique vs Caldra</div>
      <h2 class="h2">${words('Le journal regarde en arrière. Caldra veille *pendant.*')}</h2>
      <p class="lead">Fais défiler la journée&nbsp;: l'un t'arrête à 11:38, l'autre te montre l'erreur le soir.</p>
    </div>

    <div class="tl" data-timeline aria-hidden="true">
      <div class="tl-hours">${TL_HOURS}</div>
      <div class="tl-lane tl-c">
        <div class="tl-name"><i></i>Caldra</div>
        <div class="tl-track"><i class="tl-bar"></i>${TL_TICKS}${evHTML('c')}</div>
      </div>
      <div class="tl-lane tl-j">
        <div class="tl-name"><i></i>Journal classique</div>
        <div class="tl-track">
          <span class="ev-note" style="left:${pct(at(12, 0))}" data-at="${at(12, 0).toFixed(4)}">Aucun signal pendant la session</span>
          ${evHTML('j')}
        </div>
      </div>
      <div class="tl-headwrap"><div class="tl-head"><span class="tl-time">09:00</span></div></div>
    </div>
    <ul class="tl-list" aria-hidden="true">${TL_LIST}</ul>

    <div class="cmp" data-reveal="kids">
      <div class="cmp-col">
        <div class="cmp-l">Journal classique</div>
        <ul>
          <li><i class="dash"></i>Tu relis ta session le soir</li>
          <li><i class="dash"></i>Tu repères l'erreur une fois le mal fait</li>
          <li><i class="dash"></i>Aucun garde-fou pendant le trade</li>
          <li><i class="dash"></i>Le constat tombe trop tard</li>
        </ul>
      </div>
      <div class="cmp-col new" data-spot>
        <div class="cmp-l">Caldra</div>
        <ul>
          <li>${CHK}L'analyse tourne pendant la session</li>
          <li>${CHK}Tu es prévenu au moment où ça dérape</li>
          <li>${CHK}Un signal t'arrête avant les dégâts</li>
          <li>${CHK}Tu corriges à chaud, pas le lendemain</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<div class="wrap"><div class="rule" data-reveal></div></div>

<section class="sec" id="tarifs">
  <div class="wrap">
    <div class="shead" data-reveal="words">
      <div class="label">Tarifs</div>
      <h2 class="h2">${words('Gratuit pendant la *phase de test.*')}</h2>
      <p class="lead">L'accès est libre et sans carte bancaire pendant toute la phase de test. Ces tarifs s'appliqueront au lancement.</p>
    </div>
    <div class="plans" data-reveal="kids">
      <div class="plan" data-spot>
        <div class="plan-name">Pro</div>
        <div class="plan-price"><span data-count="19">19</span>€<small>/mois</small></div>
        <p class="plan-desc">Surveillance comportementale complète. Alertes immédiates dès qu'un pattern dangereux est détecté.</p>
        <ul class="plan-f">${feats(PRO)}</ul>
        <a href="/signup" class="btn btn-g">Tester gratuitement ${HA}</a>
      </div>
      <div class="plan plan-max dk" data-spot>
        <i class="plan-top" aria-hidden="true"></i>
        <span class="plan-pop">Recommandé</span>
        <div class="plan-name">Max</div>
        <div class="plan-price"><span data-count="29">29</span>€<small>/mois</small></div>
        <p class="plan-desc">Tout le plan Pro, avec la détection comportementale la plus poussée et un suivi hebdomadaire.</p>
        <ul class="plan-f"><li class="dim" style="--i:0">${CHK}<span>Tout le plan Pro, plus&nbsp;:</span></li>${feats(MAX, 1)}</ul>
        <a href="/signup" class="btn btn-p" data-magnetic>Tester gratuitement ${HA}</a>
      </div>
    </div>
    <p class="price-note" data-reveal>Gratuit pendant la phase de test · Aucune carte bancaire requise</p>
  </div>
</section>

<div class="wrap"><div class="rule" data-reveal></div></div>

<section class="sec" id="faq">
  <div class="wrap faq">
    <div>
      <div class="shead" data-reveal="words">
        <div class="label">FAQ</div>
        <h2 class="h2">${words('Questions *fréquentes*')}</h2>
      </div>
      <p class="faq-side" data-reveal>Une autre question&nbsp;? Écris-nous à <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a> ou passe par le <a href="/support">support</a>.</p>
    </div>
    <div data-reveal="kids">${FAQ_HTML}
    </div>
  </div>
</section>

<section class="final dk night">
  <div class="wrap">
    <div class="cta-card" data-reveal="scale" data-spot>
      <div class="cta-grid" aria-hidden="true"></div>
      <svg class="cta-line" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="${HERO.line}" pathLength="1"/></svg>
      <div>
        <h2>${words('Trade ta prochaine session *sous surveillance.*')}</h2>
        <p>Branche ton compte en lecture seule et reçois tes alertes dès la première session.</p>
        <div class="cta-row">
          <a href="/signup" class="btn btn-w" data-magnetic>Tester gratuitement ${HA}</a>
          <a href="/login" class="btn btn-gw">Déjà un compte&nbsp;? Connexion</a>
        </div>
      </div>
    </div>
  </div>
</section>

<footer class="foot dk night">
  <div class="wrap">
    <div class="foot-grid">
      <div>
        <a href="#top" class="logo"><span class="logo-m">${MARK}</span>Caldra</a>
        <p class="foot-tag">Monitoring comportemental pour traders. Caldra t'alerte pendant la session, pas le lendemain.</p>
      </div>
      <div>
        <h4>Produit</h4>
        <a class="fl" href="#fonctionnement">Fonctionnement</a>
        <a class="fl" href="#detecteurs">Détecteurs</a>
        <a class="fl" href="#journal">Journal</a>
        <a class="fl" href="#tarifs">Tarifs</a>
      </div>
      <div>
        <h4>Compte</h4>
        <a class="fl" href="/signup">Créer un compte</a>
        <a class="fl" href="/login">Connexion</a>
        <a class="fl" href="/support">Support</a>
      </div>
      <div>
        <h4>Légal</h4>
        <a class="fl" href="/mentions-legales">CGU</a>
        <a class="fl" href="/confidentialite">Confidentialité</a>
        <a class="fl" href="mailto:contact@getcaldra.com">contact@getcaldra.com</a>
      </div>
    </div>
    <div class="foot-bot"><span>© 2026 Caldra</span><span>Fait pour les traders qui veulent tenir leurs règles.</span></div>
  </div>
</footer>
`

/* ── comportement ────────────────────────────────────────────────────────── */

type Trade = { t: string; s: string; d: 'Long' | 'Short'; q: string; p?: string; open?: boolean }

function initLanding(root: HTMLElement): () => void {
  const offs: Array<() => void> = []
  const timers = new Set<number>()
  let alive = true

  const listen = (t: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    t.addEventListener(type, fn, opts)
    offs.push(() => t.removeEventListener(type, fn, opts))
  }
  const sleep = (ms: number) => new Promise<void>(res => {
    const id = window.setTimeout(() => { timers.delete(id); res() }, ms)
    timers.add(id)
  })
  const q = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector(s) as T | null
  const qa = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => Array.from(el.querySelectorAll(s)) as T[]
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  const fmt = (v: number, d = 0) => v.toFixed(d).replace('.', ',')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const desk = window.matchMedia('(min-width: 1000px)')

  const tween = (from: number, to: number, dur: number, fn: (v: number) => void) => {
    if (reduce) { fn(to); return }
    const t0 = performance.now()
    const step = (t: number) => {
      if (!alive) return
      const k = clamp((t - t0) / dur, 0, 1)
      fn(from + (to - from) * (1 - Math.pow(1 - k, 4)))
      if (k < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  const flash = (el: Element | null) => {
    if (!el || reduce) return
    el.classList.remove('tick'); void (el as HTMLElement).offsetWidth; el.classList.add('tick')
  }

  // Barre d'adresse mobile en blanc tant que la landing est affichée
  const meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
  const prevTheme = meta?.content
  if (meta) meta.content = '#ffffff'
  offs.push(() => { if (meta && prevTheme) meta.content = prevTheme })

  if (!reduce) root.classList.add('anim')

  // ── visibilité (met en pause les boucles hors écran) ──
  const vis = new WeakMap<Element, boolean>()
  const vio = new IntersectionObserver(es => es.forEach(e => vis.set(e.target, e.isIntersecting)), { threshold: 0.05 })
  offs.push(() => vio.disconnect())
  const track = (el: Element | null) => { if (el) { vis.set(el, false); vio.observe(el) } }
  const shown = (el: Element | null) => !!el && !!vis.get(el) && !document.hidden
  const until = async (fn: () => boolean) => { while (alive && !fn()) await sleep(250) }

  // ── apparitions au scroll ──
  qa('[data-reveal="kids"]').forEach(p => Array.from(p.children).forEach((c, i) => (c as HTMLElement).style.setProperty('--i', String(i))))
  const counters = qa('[data-count]')
  if (!reduce) counters.forEach(c => { c.textContent = '0' })
  const hooks = new Map<Element, () => void>()
  const reveal = (el: HTMLElement) => {
    el.setAttribute('data-in', '')
    el.querySelectorAll<HTMLElement>('[data-count]').forEach(c => {
      const to = parseFloat(c.dataset.count || '0')
      tween(0, to, 1500, v => { c.textContent = fmt(v) })
    })
    hooks.get(el)?.()
  }
  const rio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return
    rio.unobserve(e.target)
    reveal(e.target as HTMLElement)
  }), { threshold: 0.14, rootMargin: '0px 0px -6% 0px' })
  offs.push(() => rio.disconnect())
  qa('[data-reveal]').forEach(el => (reduce ? reveal(el) : rio.observe(el)))

  // ── simulation de session (hero) ──
  const hv = q('.hv'), rowsEl = q('.rows'), alertsEl = q('.alerts'), toastEl = q('.toast'), body = q('.sess-body')
  const ringFg = q<SVGCircleElement>('.ring .fg')
  const kScore = q('[data-k="score"]'), kPnl = q('[data-k="pnl"]'), kN = q('[data-k="n"]'), kWr = q('[data-k="wr"]')
  track(hv)
  let score = 100
  const setScore = (v: number) => {
    if (ringFg) ringFg.style.strokeDashoffset = String(100.53 * (1 - v / 100))
    const from = score
    score = v
    tween(from, v, 900, x => { if (kScore) kScore.textContent = String(Math.round(x)) })
    flash(kScore)
  }
  const setK = (pnl: string, n: number, wr: string) => {
    if (kPnl && kPnl.textContent !== pnl) { kPnl.textContent = pnl; flash(kPnl) }
    if (kN) kN.textContent = String(n)
    if (kWr) kWr.textContent = wr
  }
  const addRow = (r: Trade, animate = true) => {
    if (!rowsEl) return
    const el = document.createElement('div')
    el.className = 'row' + (animate ? ' new' : '') + (r.open ? ' is-open' : '')
    el.innerHTML = `<span class="tm">${r.t}</span><span class="sym">${r.s}</span><span><i class="dir${r.d === 'Short' ? ' s' : ''}">${r.d}</i></span><span class="qty">${r.q}</span>`
      + (r.open ? '<span class="pl open"><i class="dotp"></i>ouvert</span>' : `<span class="pl">${r.p}</span>`)
    rowsEl.prepend(el)
    // la ligne du bas sort une fois l'animation d'entrée terminée
    const extra = Array.from(rowsEl.children).slice(4)
    if (!animate) extra.forEach(x => x.remove())
    else sleep(750).then(() => extra.forEach(x => x.remove()))
  }
  const addAlert = (l: number, name: string, t: string, m: string) => {
    if (!alertsEl) return
    alertsEl.querySelector('.empty')?.remove()
    alertsEl.querySelectorAll('.al.hot').forEach(x => x.classList.remove('hot'))
    const w = document.createElement('div')
    w.className = 'alw new'
    w.innerHTML = `<div><div class="al hot"><div class="al-top">${lvl(l)}${name}<time>${t}</time></div><div class="al-msg">${m}</div></div></div>`
    alertsEl.prepend(w)
    const extra = Array.from(alertsEl.children).slice(2)
    sleep(700).then(() => extra.forEach(x => x.remove()))
  }
  const toast = (v: boolean) => toastEl?.classList.toggle('on', v)
  const resetSim = () => {
    if (rowsEl) rowsEl.innerHTML = ''
    addRow({ t: '10:54', s: 'US500', d: 'Long', q: '1', p: '+60,00' }, false)
    if (alertsEl) alertsEl.innerHTML = EMPTY_ALERTS
    score = 100
    if (ringFg) ringFg.style.strokeDashoffset = '0'
    if (kScore) kScore.textContent = '100'
    setK('+60,00', 1, '100 %')
    toast(false)
  }
  const SIM: Array<[number, () => void]> = [
    [1600, () => { addRow({ t: '11:21', s: 'BTCUSD', d: 'Short', q: '0,5', p: '+35,00' }); setK('+95,00', 2, '100 %') }],
    [1600, () => { addRow({ t: '11:37', s: 'BTCUSD', d: 'Long', q: '0,5', p: '−42,00' }); setK('+53,00', 3, '67 %') }],
    [1400, () => { addRow({ t: '11:38', s: 'BTCUSD', d: 'Long', q: '0,9', open: true }); setK('+53,00', 4, '67 %') }],
    [700, () => { addAlert(1, 'Re-entrée immédiate', '11:38', 'Repositionné 38 secondes après ta sortie.'); setScore(97) }],
    [1100, () => { addAlert(2, 'Revenge sizing', '11:38', 'Taille ×1,8 juste après une perte. Reprends ta taille habituelle.'); setScore(89); toast(true) }],
    [3800, () => toast(false)],
  ]
  if (reduce) {
    SIM.slice(0, 5).forEach(([, fn]) => fn())
    toast(false)
  } else {
    ;(async () => {
      while (alive) {
        for (const [wait, fn] of SIM) {
          await sleep(wait)
          await until(() => shown(hv))
          if (!alive) return
          fn()
        }
        await sleep(2400)
        body?.classList.add('fade')
        await sleep(480)
        if (!alive) return
        resetSim()
        body?.classList.remove('fade')
      }
    })()
  }

  // ── écran « position ouverte » + notifications ──
  const lock = q('[data-lock]'), stack = q('.lock-stack'), timerEl = q('.lock-timer'), upnl = q('[data-k="upnl"]')
  const sLine = q<SVGPathElement>('.spark-line'), sArea = q<SVGPathElement>('.spark-area')
  track(lock)
  const rnd = rng(3)
  let spark: number[] = []
  let sv = 22
  for (let i = 0; i < 48; i++) { sv = clamp(sv + (rnd() - 0.47) * 5, 6, 46); spark.push(sv) }
  const drawSpark = () => {
    const pts = spark.map((v, i) => `${((i / (spark.length - 1)) * 240).toFixed(1)} ${v.toFixed(1)}`)
    const d = 'M' + pts.join('L')
    sLine?.setAttribute('d', d)
    sArea?.setAttribute('d', `${d}L240 52L0 52Z`)
  }
  drawSpark()
  let secs = 14
  const pushNotif = (n: typeof NOTIFS[number]) => {
    if (!stack) return
    stack.querySelectorAll('.n-t').forEach(t => { t.textContent = 'il y a 2 s' })
    stack.insertAdjacentHTML('afterbegin', `<div class="nw new"><div>${ncard(n)}</div></div>`)
  }
  if (reduce) {
    NOTIFS.forEach(pushNotif)
  } else {
    const iv = window.setInterval(() => {
      if (!shown(lock)) return
      sv = clamp(sv + (rnd() - 0.46) * 5, 6, 46)
      spark = spark.slice(1).concat(sv)
      drawSpark()
      if (upnl) upnl.textContent = '−' + fmt(8 + (sv - 6) * 0.25, 2)
    }, 700)
    const iv2 = window.setInterval(() => {
      if (!shown(lock) || !timerEl) return
      secs++
      timerEl.textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
    }, 1000)
    offs.push(() => { clearInterval(iv); clearInterval(iv2) })
    ;(async () => {
      while (alive) {
        await until(() => shown(lock))
        if (stack) stack.innerHTML = ''
        await sleep(900); if (!alive) return
        pushNotif(NOTIFS[0])
        await sleep(2000); if (!alive) return
        pushNotif(NOTIFS[1])
        await sleep(4400); if (!alive) return
        stack?.classList.add('out')
        await sleep(480)
        stack?.classList.remove('out')
        if (stack) stack.innerHTML = ''
        secs = 14
      }
    })()
  }

  // ── courbe de capital : onglets + tracé + réticule ──
  const cc = q('[data-chart]'), cLine = q<SVGPathElement>('.c-line'), cArea = q<SVGPathElement>('.c-area'), chart = q('.chart')
  const xh = q('.xh'), xhDot = q('.xh-dot'), xhTip = q('.xh-tip')
  const kWr2 = q('[data-c="wr"]'), kPf = q('[data-c="pf"]'), kAvg = q('[data-c="avg"]')
  let cur = '30j'
  const playChart = () => {
    [cLine, cArea].forEach(el => { if (!el) return; el.classList.remove('go'); void el.getBoundingClientRect(); el.classList.add('go') })
  }
  const ccWrap = cc?.closest('[data-reveal]')
  if (ccWrap) hooks.set(ccWrap, playChart)
  qa('.tab').forEach(tab => listen(tab, 'click', () => {
    const key = (tab as HTMLElement).dataset.set || '30j'
    if (key === cur) return
    const a = DATASETS[cur], b = DATASETS[key]
    cur = key
    qa('.tab').forEach(t => t.classList.toggle('on', t === tab))
    cLine?.setAttribute('d', GEOM[key].line)
    cArea?.setAttribute('d', GEOM[key].area)
    tween(a.wr, b.wr, 700, v => { if (kWr2) kWr2.textContent = fmt(v) })
    tween(a.pf, b.pf, 700, v => { if (kPf) kPf.textContent = fmt(v, 2) })
    tween(a.avg, b.avg, 700, v => { if (kAvg) kAvg.textContent = fmt(v) })
    playChart()
  }))
  if (chart && xh && xhDot && xhTip) {
    listen(chart, 'pointermove', (e: PointerEvent) => {
      const svg = chart.querySelector('svg')
      if (!svg) return
      const r = svg.getBoundingClientRect(), cr = chart.getBoundingClientRect()
      const g = GEOM[cur], data = DATASETS[cur].data
      const i = Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (g.pts.length - 1))
      const [x, y] = g.pts[i]
      const px = r.left - cr.left + (x / 600) * r.width
      const py = r.top - cr.top + (y / 200) * r.height
      xh.style.left = `${px}px`
      xhDot.style.left = `${px}px`
      xhDot.style.top = `${py}px`
      xhTip.style.left = `${clamp(px, 80, cr.width - 80)}px`
      const v = data[i]
      xhTip.innerHTML = `<b>${v >= 0 ? '+' : '−'}${Math.abs(v).toLocaleString('fr-FR')} €</b> · trade ${i + 1}`
      chart.classList.add('hover')
    })
    listen(chart, 'pointerleave', () => chart.classList.remove('hover'))
  }

  // ── étapes épinglées ──
  const stepsSec = q('[data-steps]'), stepEls = qa('.step'), svs = qa('.sv'), stepsFill = q('.steps-fill')
  let active = 0
  const setStep = (i: number) => {
    if (i === active) return
    active = i
    stepEls.forEach((s, k) => s.classList.toggle('on', k === i))
    svs.forEach((s, k) => s.classList.toggle('on', k === i))
  }
  const allSteps = () => {
    active = -1
    stepEls.forEach(s => s.classList.add('on'))
    svs.forEach(s => s.classList.add('on'))
  }
  stepEls.forEach((s, i) => listen(s, 'click', () => {
    if (!desk.matches || !stepsSec) return
    const top = stepsSec.getBoundingClientRect().top + window.scrollY
    const total = stepsSec.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + total * ((i + 0.5) / stepEls.length), behavior: reduce ? 'auto' : 'smooth' })
  }))

  // ── éléments pilotés par le scroll ──
  const bar = q('.prog'), nav = q('.nav'), mf = q('[data-scrub]'), mws = qa('.mw')
  const mfSec = mf?.closest('section') as HTMLElement | null, nights = qa('.night')
  const tl = q('[data-timeline]'), tlTime = q('.tl-time')
  const tlEls = qa('[data-timeline] [data-at], .tl-list [data-at]')
  let lastY = window.scrollY, lit = -1, ticking = false

  const frame = () => {
    ticking = false
    if (!alive) return
    const y = window.scrollY, vh = window.innerHeight
    const max = document.documentElement.scrollHeight - vh
    if (bar) bar.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`

    if (nav) {
      nav.classList.toggle('scrolled', y > 8)
      if (y > lastY + 4 && y > 520) nav.classList.add('hide')
      else if (y < lastY - 4 || y < 520) nav.classList.remove('hide')
      // le menu passe en sombre quand il survole une bande « nuit » ; on mesure à sa place
      // d'affichage (jamais au-dessus de 0) pour qu'il ait la bonne couleur en réapparaissant
      const nr = nav.getBoundingClientRect(), probe = Math.max(nr.top, 0) + nr.height / 2
      nav.classList.toggle('dk', nights.some(s => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe }))
    }
    lastY = y

    if (mf && mws.length && !reduce) {
      const r = mf.getBoundingClientRect()
      const p = clamp((vh * 0.86 - r.top) / (r.height + vh * 0.34), 0, 1)
      const n = Math.round(p * mws.length)
      if (n !== lit) { lit = n; mws.forEach((w, i) => w.classList.toggle('lit', i < n)) }
      mfSec?.style.setProperty('--mp', p.toFixed(3))
    }

    if (stepsSec) {
      if (desk.matches) {
        const r = stepsSec.getBoundingClientRect()
        const total = r.height - vh
        const p = total > 0 ? clamp(-r.top / total, 0, 1) : 0
        if (stepsFill) stepsFill.style.transform = `scaleY(${p})`
        if (active === -1) { active = -2; stepEls.forEach(s => s.classList.remove('on')); svs.forEach(s => s.classList.remove('on')) }
        setStep(Math.min(stepEls.length - 1, Math.floor(p * stepEls.length)))
      } else if (active !== -1) {
        allSteps()
      }
    }

    if (tl) {
      const r = tl.getBoundingClientRect()
      const p = reduce ? 1 : clamp((vh * 0.82 - r.top) / (vh * 0.5), 0, 1)
      tl.style.setProperty('--tp', p.toFixed(4))
      const mins = 540 + Math.round(p * 720)
      if (tlTime) tlTime.textContent = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
      tlEls.forEach(el => el.classList.toggle('on', p >= parseFloat((el as HTMLElement).dataset.at || '2')))
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame) } }
  listen(window, 'scroll', onScroll, { passive: true })
  listen(window, 'resize', onScroll, { passive: true })
  frame()

  // ── navigation : section active ──
  // (toutes les sections sont suivies : hors des 4 cibles du menu, aucun lien n'est actif)
  const links = qa<HTMLAnchorElement>('.nav-links a')
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === `#${e.target.id}`))
  }), { rootMargin: '-45% 0px -50% 0px' })
  offs.push(() => spy.disconnect())
  qa('section[id], header.hero').forEach(s => spy.observe(s))

  // ── FAQ ──
  qa('.qa-q').forEach(b => listen(b, 'click', () => {
    const item = b.parentElement
    if (!item) return
    const open = !item.classList.contains('open')
    item.classList.toggle('open', open)
    b.setAttribute('aria-expanded', String(open))
  }))

  // ── survol : spotlight, tilt 3D, magnétisme ──
  listen(root, 'pointermove', (e: PointerEvent) => {
    // la lumière suit le curseur sur l'élément survolé ET sur ses parents (carte dans une bande nuit)
    let t = (e.target as Element)?.closest?.('[data-spot]') as HTMLElement | null
    while (t) {
      const r = t.getBoundingClientRect()
      t.style.setProperty('--mx', `${e.clientX - r.left}px`)
      t.style.setProperty('--my', `${e.clientY - r.top}px`)
      t = t.parentElement?.closest('[data-spot]') as HTMLElement | null
    }
  })

  if (fine && !reduce) {
    const hero = q('.hero'), sess = q('.sess'), plate = q('.hv-plate'), grid = q('.hero-grid')
    if (hero && sess) {
      listen(hero, 'pointermove', (e: PointerEvent) => {
        const cx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1)
        const cy = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1)
        sess.style.transform = `rotateY(${(cx * 6).toFixed(2)}deg) rotateX(${(-cy * 5).toFixed(2)}deg)`
        if (plate) plate.style.transform = `translate(${(22 - cx * 12).toFixed(1)}px,${(22 - cy * 10).toFixed(1)}px)`
        if (grid) grid.style.transform = `translate(${(-cx * 16).toFixed(1)}px,${(-cy * 12).toFixed(1)}px)`
        if (toastEl) toastEl.style.translate = `${(cx * 10).toFixed(1)}px ${(cy * 8).toFixed(1)}px`
      })
      listen(hero, 'pointerleave', () => {
        sess.style.transform = ''
        if (plate) plate.style.transform = ''
        if (grid) grid.style.transform = ''
        if (toastEl) toastEl.style.translate = ''
      })
    }
    qa('[data-magnetic]').forEach(el => {
      listen(el, 'pointermove', (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        el.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px)`
      })
      listen(el, 'pointerleave', () => { el.style.transform = '' })
    })
  }

  return () => {
    alive = false
    timers.forEach(id => clearTimeout(id))
    offs.forEach(f => f())
  }
}

export default function Home() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    return initLanding(el)
  }, [])

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div ref={ref} className="lp" dangerouslySetInnerHTML={{ __html: HTML }} />
    </>
  )
}
