'use client'

import { useEffect, useRef } from 'react'
import { SiteStyle } from '@/components/site/SiteKit'

/* ──────────────────────────────────────────────────────────────────────────
   Landing Caldra (rendue par app/page.tsx, qui porte aussi les métadonnées
   et les données structurées), style « observatoire de nuit »
   Fond noir, cartes carbone #0c0d10 (rayon 16px), titres et interface en
   Geist (la police de l'app), boutons blancs (rayon 6px),
   aucune ombre portée. Violet #9984d8 et vert #3fcb7f réservés aux données
   et aux états (courbes, niveaux d'alerte, direct). Les bases communes
   (couleurs, menu, boutons, tarifs, appel final, pied de page) viennent du
   kit components/site/SiteKit.tsx, partagé avec tarifs et pages compte.

   Le markup est une chaîne HTML statique (rendue côté serveur) ; toutes les
   animations sont pilotées par initLanding() :
   - capture produit inclinée en 3D qui se redresse au scroll
   - simulation de session en direct dans le hero (trades + alertes + push)
   - apparitions au scroll (mots des titres, cartes en cascade, compteurs)
   - texte « manifeste » qui s'allume au fil du scroll
   - section « Comment ça marche » épinglée (sticky) avec 3 visuels
   - timeline d'une journée de trading scrubbée par le scroll
   - survol : spotlight sous le curseur, tilt 3D, boutons magnétiques,
     réticule sur la courbe de capital, ticker en pause
   prefers-reduced-motion : tout est visible, aucune boucle ni mouvement.
   ────────────────────────────────────────────────────────────────────────── */

const CSS = `
html{scroll-behavior:smooth;scroll-padding-top:80px}

/* ── keyframes propres à la landing ── */
@keyframes ring{0%{transform:scale(1);opacity:.7}100%{transform:scale(5.5);opacity:0}}
@keyframes flow{to{stroke-dashoffset:-20}}
@keyframes tk{to{transform:translateX(-50%)}}
@keyframes rowIn{from{height:0;opacity:0;background-color:rgba(153,132,216,.16)}50%{opacity:1;background-color:rgba(153,132,216,.16)}to{height:36px;opacity:1;background-color:rgba(153,132,216,0)}}
@keyframes growRow{from{grid-template-rows:0fr;opacity:0}to{grid-template-rows:1fr;opacity:1}}
@keyframes nOut{to{opacity:0;translate:0 10px}}
@keyframes tick{0%{color:var(--violet-2)}100%{color:#fff}}
@keyframes radar{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.6);opacity:0}}
@keyframes travel{0%{left:0;opacity:0}10%{opacity:1}90%{opacity:1}100%{left:100%;opacity:0}}
@keyframes redraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes breathe{50%{opacity:.7;scale:1.05}}
@keyframes clipIn{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}

.lp .ent{animation:rvUp 1s var(--ease) both;animation-delay:var(--d,0s)}
.prog{position:fixed;top:0;left:0;right:0;height:2px;z-index:90;background:#fff;opacity:.85;transform:scaleX(0);transform-origin:0 50%;pointer-events:none}
.lp .night::after{content:'';position:absolute;left:0;right:0;top:0;height:1px;z-index:1;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(153,132,216,.55) 50%,transparent)}
.lp .rule{transform-origin:50% 50%;transition:transform 1.4s var(--ease)}
.lp.anim .rule:not([data-in]){transform:scaleX(0)}
.lp.anim .rule[data-in]{animation:none}

/* ── hero : pile centrée + capture produit ── */
.hero{position:relative;padding:clamp(56px,7vw,96px) 0 0;overflow:hidden}
.hero-bg{position:absolute;inset:0;z-index:0;pointer-events:none}
.hero-grid{position:absolute;inset:-64px;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:64px 64px;background-position:center top;-webkit-mask-image:radial-gradient(ellipse 55% 45% at 50% 22%,#000 10%,transparent 75%);mask-image:radial-gradient(ellipse 55% 45% at 50% 22%,#000 10%,transparent 75%);transition:transform 1s var(--ease)}
.hero-in{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center}
.pill{display:inline-flex;align-items:center;gap:10px;height:32px;padding:0 14px 0 12px;border:1px solid var(--line-2);border-radius:999px;background:rgba(255,255,255,.025);font-size:13px;font-weight:500;color:var(--ash);transition:border-color .3s,background-color .3s,color .3s}
.pill b{color:#fff}
.pill:hover{border-color:var(--line-3);background:rgba(255,255,255,.05);color:#fff}
.display{margin-top:28px;max-width:14em;font-family:var(--display);font-weight:600;font-size:clamp(40px,5vw,64px);line-height:1.05;letter-spacing:-.05em;text-wrap:balance}
.display .w>span{animation:wUp 1.15s var(--ease) both;animation-delay:calc(.12s + var(--i,0) * 55ms)}
.hero-sub{margin-top:24px;max-width:600px;font-size:18px;line-height:1.56;color:var(--ash);text-wrap:pretty}
.hero .cta-row{justify-content:center;gap:14px}
.checks{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 24px;margin-top:28px;font-size:13px;color:var(--ash)}
.checks li{display:inline-flex;align-items:center;gap:8px}
.checks .chk{width:14px;height:14px}
.checks .chk path{animation-delay:calc(1.05s + var(--i,0) * .14s)}

.hv-wrap{position:relative;z-index:1;margin-top:clamp(56px,7vw,88px)}
.hv{position:relative;max-width:1120px;margin:0 auto;perspective:2200px;animation:rvScale 1.3s .35s var(--ease) both}
.hv-glow{position:absolute;left:50%;top:-34%;width:128%;height:78%;translate:-50% 0;z-index:0;pointer-events:none;background:radial-gradient(ellipse 50% 50% at 50% 50%,rgba(163,102,255,.38),rgba(123,78,245,.24) 34%,rgba(82,49,184,.12) 58%,transparent 78%);animation:breathe 9s ease-in-out infinite}
.hv-tilt{position:relative;z-index:1;transform-origin:50% 0;transform:rotateX(calc(var(--tilt,1) * 16deg)) scale(calc(1 - var(--tilt,1) * .05));-webkit-mask-image:linear-gradient(to bottom,#000 78%,transparent);mask-image:linear-gradient(to bottom,#000 78%,transparent)}
.sess{position:relative;border:1px solid var(--line-2);border-top-color:rgba(255,255,255,.22);border-radius:16px;background:var(--card);overflow:hidden;text-align:left;transition:transform .9s var(--ease)}
.sess-bar{display:flex;align-items:center;gap:12px;height:46px;padding:0 18px;border-bottom:1px solid var(--line);font-size:13px;white-space:nowrap}
.sess-dots{display:flex;gap:6px}
.sess-dots i{width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.1)}
.sess-title{font-weight:500}
.sess-acct{color:var(--steel);overflow:hidden;text-overflow:ellipsis}
.sess-live{margin-left:auto;display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ash)}
.sess-body{display:grid;grid-template-columns:minmax(0,1.62fr) minmax(0,1fr);gap:16px;padding:18px;transition:opacity .45s var(--ease)}
.sess-body.fade{opacity:0}
.sess-main,.sess-side{min-width:0}
.kpis{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:10px}
.kpi{min-width:0;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:#000}
.k{font-size:12px;color:var(--ash);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v{margin-top:6px;font-size:24px;font-weight:600;letter-spacing:-.045em;line-height:1.1;white-space:nowrap;font-variant-numeric:tabular-nums}
.v.tick{animation:tick 1s var(--ease)}
.s-chart{margin-top:12px;padding:12px 14px 10px;border:1px solid var(--line);border-radius:12px;background:#000}
.s-chart .blk-h{margin:0 0 8px}
.sc-box{position:relative;height:96px}
.sc-box svg{display:block;width:100%;height:100%;overflow:visible;animation:clipIn 2.4s .9s var(--ease) both}
.sc-box .c-grid line{vector-effect:non-scaling-stroke}
.sc-line{fill:none;stroke:var(--violet);stroke-width:1.75;stroke-linejoin:round;stroke-linecap:round}
.sc-area{fill:url(#scg)}
.sc-dot{position:absolute;left:100%;width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:50%;background:var(--mint);box-shadow:0 0 0 3px rgba(63,203,127,.16),0 0 10px rgba(63,203,127,.6);animation:rvFade .4s 3.1s both}
.blk-h{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:16px 0 8px;font-size:12px;color:var(--ash);white-space:nowrap}
.blk-live{display:inline-flex;align-items:center;gap:7px;color:#fff}
.rows{height:144px;overflow:hidden}
.row{display:grid;grid-template-columns:46px minmax(0,1fr) 62px 40px 76px;align-items:center;gap:8px;height:36px;padding:0 8px;border-top:1px solid var(--line);font-size:13px;color:var(--ash);overflow:hidden;font-variant-numeric:tabular-nums}
.row.new{animation:rowIn .7s var(--ease) both}
.row.is-open{background:rgba(255,255,255,.025)}
.row .sym{color:#fff;font-weight:500}
.row .pl{text-align:right;color:#fff}
.row .pl.open{display:inline-flex;align-items:center;justify-content:flex-end;gap:7px;color:var(--ash)}
.dotp{width:6px;height:6px;border-radius:50%;background:var(--mint);box-shadow:0 0 8px rgba(63,203,127,.6)}
.dir{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;border:1px solid var(--line-2);font-size:11px;font-weight:500;font-style:normal;color:#fff}
.dir.s{color:var(--ash)}
.score{display:flex;align-items:center;gap:16px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:#000}
.score .ring{width:56px;height:56px}
.score .ring .fg{transition:stroke-dashoffset 1s var(--ease)}
.score .v{font-size:30px}
.alerts{min-height:252px;display:grid;align-content:start;overflow:hidden}
.empty{display:flex;align-items:center;gap:10px;height:52px;padding:0 14px;border:1px dashed var(--line-2);border-radius:12px;color:var(--ash);font-size:13px}
.empty .chk{width:14px;height:14px;stroke:var(--mint)}
.empty .chk path{animation:none;stroke-dashoffset:0}
.alw{display:grid;grid-template-rows:1fr}
.alw>div{min-height:0;overflow:hidden}
.alw.new{animation:growRow .6s var(--ease) both}
.al{margin-bottom:8px;padding:11px 12px;border:1px solid var(--line);border-radius:12px;background:#000;transition:background-color 1.2s,border-color 1.2s}
.alw.new .al{animation:nIn .7s var(--ease) both}
.al.hot{background:rgba(123,78,245,.12);border-color:rgba(153,132,216,.4)}
.al-top{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500}
.al-top time{margin-left:auto;font-weight:400;color:var(--steel);font-variant-numeric:tabular-nums}
.al-msg{margin-top:4px;font-size:12.5px;line-height:1.45;color:var(--ash)}
.toast{position:absolute;right:-18px;bottom:22%;width:330px;z-index:3;opacity:0;transform:translateY(18px) scale(.97);transition:opacity .5s var(--ease),transform .7s var(--ease),translate .9s var(--ease);pointer-events:none}
.toast.on{opacity:1;transform:none}
.nw{display:grid;grid-template-rows:1fr}
.nw>div{min-height:0;overflow:hidden}
.nw .ncard{margin-bottom:10px}
.nw.new{animation:growRow .6s var(--ease) both}
.nw.new .ncard{animation:nIn .75s var(--ease) both}

/* ── ticker détecteurs + plateformes ── */
.ticker{position:relative;z-index:1;border-top:1px solid var(--line);border-bottom:1px solid var(--line);overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent);mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent)}
.tk-track{display:flex;width:max-content;animation:tk 80s linear infinite}
.ticker:hover .tk-track{animation-play-state:paused}
.tk-set{display:flex}
.tk-i{display:inline-flex;align-items:center;gap:10px;height:56px;padding:0 26px;border-right:1px solid var(--line);font-size:14px;color:var(--ash);white-space:nowrap;transition:color .25s,background-color .25s}
.tk-i:hover{color:#fff;background:rgba(255,255,255,.025)}
.integ{display:flex;flex-direction:column;align-items:center;gap:18px;padding:52px 0 clamp(72px,9vw,112px);text-align:center}
.integ-l{font-size:13px;color:var(--steel)}
.integ-list{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:14px 48px}
.ig{position:relative;font-size:21px;font-weight:600;letter-spacing:-.045em;color:#fff;opacity:.88;transition:opacity .25s}
.ig::after{content:'';position:absolute;left:0;right:0;bottom:-5px;height:1px;background:#fff;transform:scaleX(0);transform-origin:0 50%;transition:transform .45s var(--ease)}
.ig:hover{opacity:1}
.ig:hover::after{transform:scaleX(1)}
.ig.soon{font-size:16px;font-weight:400;letter-spacing:-.03em;color:var(--steel);opacity:1}
.ig.soon::after{display:none}

/* ── manifeste : mots qui s'allument + courbe tracée au scroll (--mp = 0 → 1) ── */
.mf-sec{--mp:1}
.mf{margin:0 auto;max-width:25em;font-family:var(--display);font-weight:500;font-size:clamp(24px,2.8vw,36px);line-height:1.3;letter-spacing:-.035em;text-align:center;text-wrap:pretty}
.mw{color:rgba(255,255,255,.14);transition:color .4s var(--ease)}
.st:not(.anim) .mw,.mw.lit{color:var(--ash)}
.st:not(.anim) .mw.mk,.mw.mk.lit{color:#fff}
.night>.mf-line{position:absolute;left:0;right:0;bottom:0;width:100%;height:62%;z-index:0;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,.1),#000 50%,rgba(0,0,0,.1));mask-image:linear-gradient(90deg,rgba(0,0,0,.1),#000 50%,rgba(0,0,0,.1))}
.ml{fill:none;stroke:rgba(153,132,216,.5);stroke-width:1.5;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--mp))}
.ma{fill:url(#mlg);opacity:calc(var(--mp) * .9)}
.mpg{opacity:clamp(0,(var(--mp) - var(--at)) * 30,1)}
.ping-dot{fill:var(--violet)}
.ping-ring{fill:none;stroke:var(--violet);stroke-width:1.2;transform-box:fill-box;transform-origin:center;opacity:0;animation:ring 2.6s ease-out infinite}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:clamp(64px,8vw,96px)}
.stat{position:relative;padding:20px;border:1px solid var(--line);border-radius:16px;background:var(--card);transition:border-color .35s,transform .6s var(--ease)}
.stat:hover{border-color:var(--line-2);transform:translateY(-3px)}
.stat-l{font-size:14px;color:var(--ash)}
.stat-n{margin-top:18px;font-size:clamp(34px,3.4vw,44px);font-weight:600;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums}

/* ── comment ça marche (épinglé) ── */
.steps{position:relative;height:330vh}
.steps-pin{position:sticky;top:0;height:100vh;display:flex;align-items:center;overflow:hidden}
.steps-in{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:clamp(40px,6vw,96px);align-items:center;width:100%}
.steps-list{position:relative;margin-top:40px;padding-left:30px}
.steps-track{position:absolute;left:0;top:10px;bottom:10px;width:1px;background:var(--line-2)}
.steps-fill{position:absolute;inset:0;background:var(--violet);transform-origin:50% 0;transform:scaleY(0)}
.step{position:relative;padding:14px 0;cursor:pointer;opacity:.36;transition:opacity .5s var(--ease)}
.step.on,.step:hover{opacity:1}
.step::before{content:'';position:absolute;left:-34px;top:21px;width:9px;height:9px;border-radius:50%;background:#000;border:1.5px solid var(--line-3);transition:border-color .4s,background-color .4s}
.step.on::before{border-color:#fff;background:#fff}
.step-n{font-size:13px;font-weight:500;color:var(--ash);font-variant-numeric:tabular-nums}
.step h3{margin-top:4px;font-size:clamp(20px,1.9vw,24px);font-weight:500;letter-spacing:-.035em}
.step-p{display:grid;grid-template-rows:0fr;transition:grid-template-rows .6s var(--ease)}
.step.on .step-p{grid-template-rows:1fr}
.step-p>div{min-height:0;overflow:hidden}
.step p{padding-top:8px;max-width:40ch;font-size:16px;line-height:1.55;color:var(--ash)}
.steps-vis{position:relative;aspect-ratio:6/5;max-height:72vh;width:100%}
.sv{position:absolute;inset:0;border:1px solid var(--line-2);border-radius:16px;background:var(--card);overflow:hidden;opacity:0;translate:0 26px;scale:.98;transition:opacity .7s var(--ease),translate .9s var(--ease),scale .9s var(--ease);pointer-events:none}
.sv::before{content:'';position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.08) 1px,transparent 1px);background-size:22px 22px;-webkit-mask-image:radial-gradient(ellipse 75% 70% at 50% 45%,#000 30%,transparent 85%);mask-image:radial-gradient(ellipse 75% 70% at 50% 45%,#000 30%,transparent 85%);pointer-events:none}
.sv::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 70% 45% at 50% 0%,rgba(123,78,245,.16),transparent 70%);pointer-events:none}
.sv>*{z-index:1}
.sv.on{opacity:1;translate:0 0;scale:1;pointer-events:auto}
.sv-tag{position:absolute;top:18px;left:20px;font-size:12.5px;font-weight:500;color:var(--ash)}
.sv-tag b{margin-right:8px;color:#fff;font-weight:500}
.sv-svg{position:absolute;inset:48px 20px 20px;width:calc(100% - 40px);height:calc(100% - 68px)}
.pbox rect{fill:#000;stroke:rgba(255,255,255,.16);stroke-width:1}
.pbox .pt{font-size:16px;font-weight:500;fill:#fff;letter-spacing:-.03em}
.pbox .ps{font-size:11.5px;fill:var(--ash)}
.cbox rect{fill:#fff}
.cbox .ct{font-size:19px;font-weight:600;fill:#000;letter-spacing:-.03em}
.cbox .cs{font-size:12px;fill:#4a4d55}
.cline{fill:none;stroke:rgba(153,132,216,.55);stroke-width:1.5;stroke-dasharray:4 6;animation:flow 1.1s linear infinite}
.pkt{fill:var(--violet)}
.rules{position:absolute;left:50%;top:54%;width:min(400px,86%);translate:-50% -50%;background:#000;border:1px solid var(--line-2);border-radius:14px;padding:20px 20px 6px}
.rules-h{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 10px;font-size:15px;font-weight:500}
.tgl-w{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:400;color:var(--ash);white-space:nowrap}
.tgl{position:relative;width:30px;height:17px;border-radius:999px;background:rgba(255,255,255,.14);transition:background-color .4s .9s}
.tgl::after{content:'';position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .4s .9s var(--ease)}
.sv.on .tgl{background:var(--mint)}
.sv.on .tgl::after{transform:translateX(13px)}
.rule-r{padding:13px 0;border-top:1px solid var(--line)}
.rules-h+.rule-r{margin-top:16px}
.rule-t{display:flex;justify-content:space-between;gap:12px;font-size:14px;color:var(--ash)}
.rule-t b{color:#fff;font-weight:500;font-variant-numeric:tabular-nums}
.bar{position:relative;height:4px;margin-top:10px;border-radius:2px;background:rgba(255,255,255,.1)}
.bar i{position:absolute;top:0;bottom:0;left:calc(var(--a) * 100%);width:0;border-radius:2px;background:var(--violet);transition:width 1.1s var(--ease)}
.bar i::after{content:'';position:absolute;right:-6px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#fff;border:2px solid var(--violet)}
.sv.on .bar i{width:calc((var(--b) - var(--a)) * 100%)}
.rule-r:nth-child(3) .bar i{transition-delay:.1s}.rule-r:nth-child(4) .bar i{transition-delay:.2s}.rule-r:nth-child(5) .bar i{transition-delay:.3s}.rule-r:nth-child(6) .bar i{transition-delay:.4s}
.radar{position:absolute;left:50%;top:44%;width:340px;height:340px;margin:-170px 0 0 -170px;pointer-events:none}
.radar i{position:absolute;inset:0;border-radius:50%;border:1px solid rgba(153,132,216,.5);opacity:0}
.sv.on .radar i{animation:radar 3.6s ease-out infinite}
.sv.on .radar i:nth-child(2){animation-delay:1.2s}.sv.on .radar i:nth-child(3){animation-delay:2.4s}
.sv-n{position:absolute;left:50%;top:44%;width:min(340px,84%);translate:-50% -50%}
.sv-n .ncard{transition:transform .8s .2s var(--ease),opacity .8s .2s var(--ease);transform:translateY(-14px);opacity:0}
.sv.on .sv-n .ncard{transform:none;opacity:1}
.chans{position:absolute;left:50%;bottom:72px;translate:-50% 0;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:90%}
.chans span{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2);background:#000;font-size:12.5px;font-weight:500;color:var(--ash)}
.lat{position:absolute;left:24px;right:24px;bottom:28px;display:flex;align-items:center;gap:12px;font-size:12.5px;color:var(--steel);white-space:nowrap}
.lat-bar{position:relative;flex:1;height:1px;background:rgba(153,132,216,.4)}
.lat-bar i{position:absolute;top:-3px;width:7px;height:7px;margin-left:-3px;border-radius:50%;background:var(--violet)}
.sv.on .lat-bar i{animation:travel 1.4s var(--ease) infinite}

/* ── blocs fonctionnalité ── */
.feat{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:clamp(40px,6vw,104px);align-items:center}
.feat.alt .feat-vis{order:-1}
.feat .tlink{margin-top:30px}
.flist{margin-top:28px;display:grid;gap:14px}
.flist li{display:flex;align-items:flex-start;gap:12px;font-size:16px;color:var(--ash)}
.flist .chk{margin-top:4px}
.st.anim .flist .chk path{animation:none}
.st.anim .flist[data-in] .chk path{animation:draw .7s var(--ease) forwards;animation-delay:calc(.35s + var(--i,0) * .12s)}

/* écran « position ouverte » sur fond de lavis violet */
.lock{position:relative;min-height:520px;padding:30px;border:1px solid var(--line-2);border-radius:16px;overflow:hidden;background:radial-gradient(ellipse 95% 70% at 15% 0%,rgba(163,102,255,.36),rgba(123,78,245,.2) 32%,rgba(82,49,184,.08) 58%,transparent 80%),var(--card)}
.lock::before{content:'';position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:22px 22px;-webkit-mask-image:linear-gradient(to bottom,#000,transparent 85%);mask-image:linear-gradient(to bottom,#000,transparent 85%);pointer-events:none}
.lock>*{position:relative}
.lock-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px}
.lock-time{font-size:clamp(60px,6.4vw,84px);font-weight:600;letter-spacing:-.06em;line-height:.9;font-variant-numeric:tabular-nums}
.lock-date{padding-bottom:8px;font-size:14px;color:var(--ash);text-align:right}
.pos{margin-top:26px;padding:14px 16px;border:1px solid var(--line-2);border-radius:14px;background:rgba(0,0,0,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.pos-top{display:flex;justify-content:space-between;font-size:12px;color:var(--ash)}
.lock-timer{color:#fff;font-variant-numeric:tabular-nums}
.pos-mid{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:15px}
.pos-mid .sym{font-weight:600}
.pos-mid .pnl{margin-left:auto;font-variant-numeric:tabular-nums}
.spark{display:block;width:100%;height:52px;margin-top:10px}
.spark-line{fill:none;stroke:var(--violet);stroke-width:1.6;stroke-linejoin:round}
.spark-area{fill:rgba(153,132,216,.12)}
.lock-slot{display:grid;margin-top:16px}
.lock-slot>*{grid-area:1/1;min-width:0}
.lock-ghost{visibility:hidden;pointer-events:none}
.lock-stack{display:grid;align-content:start}
.lock-stack.out .nw{animation:nOut .45s var(--ease) both}

/* ── grille détecteurs ── */
.det-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:56px}
.det{position:relative;min-height:228px;padding:24px;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden;transition:border-color .35s,transform .6s var(--ease)}
.det:hover{border-color:var(--line-2);transform:translateY(-3px)}
.det-top{display:flex;align-items:center;justify-content:space-between}
.det-ic{width:26px;height:26px;fill:none;stroke:#fff;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.det-ic *{stroke-dasharray:1;stroke-dashoffset:0}
.det:hover .det-ic *{animation:redraw 1s var(--ease)}
.det-lv{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ash)}
.det h3{margin-top:30px;font-size:19px;font-weight:500;letter-spacing:-.035em}
.det p{margin-top:8px;font-size:14.5px;line-height:1.55;color:var(--ash)}
.det-more{max-width:72ch;margin:32px auto 0;text-align:center;font-size:15.5px;line-height:1.6;color:var(--ash)}
.det-key{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;max-width:820px;margin:36px auto 0;font-size:14px;color:var(--ash);text-align:center}
.dk-l{flex-basis:100%;margin-bottom:4px;line-height:1.5}
.dk{display:inline-flex;align-items:center;gap:9px;height:34px;padding:0 14px;border:1px solid var(--line-2);border-radius:999px;background:var(--card);font-variant-numeric:tabular-nums;white-space:nowrap}
.dk b{font-weight:500;color:#fff}
.det-key+.det-grid{margin-top:32px}
.det-more strong{color:#fff}

/* ── courbe de capital ── */
.cc{border:1px solid var(--line-2);border-radius:16px;background:var(--card);overflow:hidden}
.cc-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;height:56px;padding:0 18px;border-bottom:1px solid var(--line);font-size:14px;font-weight:500}
.tabs{display:flex;gap:2px;padding:3px;border:1px solid var(--line);border-radius:8px;background:#000}
.tab{height:28px;padding:0 12px;border-radius:5px;font-size:12.5px;font-weight:500;color:var(--ash);transition:background-color .3s,color .3s}
.tab:hover{color:#fff}
.tab.on{background:#fff;color:#000}
.cc-k{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid var(--line)}
.cc-k>div{min-width:0;padding:16px 18px}
.cc-k>div+div{border-left:1px solid var(--line)}
.cc-k .v{font-size:30px}
.chart{position:relative;padding:22px 18px 14px;cursor:crosshair}
.chart svg{display:block;width:100%;height:auto;overflow:visible}
.c-grid line{stroke:rgba(255,255,255,.07);stroke-width:1}
.c-line{fill:none;stroke:var(--violet);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.c-area{fill:url(#cgrad)}
.st.anim .c-line:not(.go){stroke-dasharray:1;stroke-dashoffset:1}
.st.anim .c-area:not(.go){opacity:0}
.c-line.go{stroke-dasharray:1;animation:redraw 1.8s var(--ease) both}
.c-area.go{animation:rvFade 1.1s .8s both}
.xh{position:absolute;top:22px;bottom:14px;width:1px;background:rgba(255,255,255,.28);opacity:0;pointer-events:none;transition:opacity .2s}
.xh-dot{position:absolute;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:#000;border:2px solid #fff;opacity:0;pointer-events:none;transition:opacity .2s}
.xh-tip{position:absolute;top:6px;translate:-50% 0;padding:6px 10px;border:1px solid var(--line-2);border-radius:8px;background:rgba(12,13,16,.92);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-size:12.5px;color:var(--ash);white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .2s;font-variant-numeric:tabular-nums}
.xh-tip b{color:#fff;font-weight:500}
.chart.hover .xh,.chart.hover .xh-dot,.chart.hover .xh-tip{opacity:1}

/* ── timeline journal vs Caldra ── */
.tl{--lw:190px;position:relative;margin-top:64px;user-select:none}
.tl-hours{position:relative;height:34px;margin-left:var(--lw);font-size:12.5px;color:var(--steel);font-variant-numeric:tabular-nums}
.tl-hours span{position:absolute;top:0;translate:-50% 0}
.tl-hours span:first-child{translate:0 0}.tl-hours span:last-child{translate:-100% 0}
.tl-lane{display:grid;grid-template-columns:var(--lw) minmax(0,1fr);align-items:center;height:118px;border-top:1px solid var(--line)}
.tl-lane:last-of-type{border-bottom:1px solid var(--line)}
.tl-name{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:500}
.tl-name i{width:8px;height:8px;border-radius:50%;background:var(--violet)}
.tl-j .tl-name{color:var(--ash)}.tl-j .tl-name i{background:var(--steel)}
.tl-track{position:relative;height:100%}
.tl-track::before{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:var(--line-2)}
.tl-j .tl-track::before{background:none;border-top:1px dashed var(--line-3)}
.tl-bar{position:absolute;left:0;top:50%;height:2px;margin-top:-1px;width:calc(var(--tp,0) * 100%);background:var(--violet)}
.tl-tick{position:absolute;top:50%;width:1px;height:14px;margin-top:-7px;background:var(--steel);opacity:0;transition:opacity .3s}
.tl-tick.on{opacity:1}
.ev{position:absolute;top:50%}
.ev-dot{position:absolute;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#000;border:2px solid var(--violet);scale:0;transition:scale .5s var(--ease)}
.tl-j .ev-dot{border-color:var(--steel)}
.ev.on .ev-dot{scale:1}
.ev-lbl{position:absolute;bottom:14px;left:-2px;width:max-content;max-width:230px;font-size:13px;line-height:1.4;color:var(--ash);opacity:0;translate:0 8px;transition:opacity .45s var(--ease),translate .6s var(--ease)}
.ev-lbl b{display:block;color:#fff;font-weight:500}
.ev-lbl .tm{margin-right:7px;color:var(--ash);font-variant-numeric:tabular-nums}
.tl-j .ev-lbl b{color:var(--bone)}
.ev.r .ev-lbl{left:auto;right:-2px;text-align:right}
.ev.on .ev-lbl{opacity:1;translate:0 0}
.ev-note{position:absolute;top:50%;margin-top:12px;font-size:13px;color:var(--steel);white-space:nowrap;opacity:0;transition:opacity .5s}
.ev-note.on{opacity:1}
.tl-headwrap{position:absolute;top:0;bottom:0;left:var(--lw);right:0;pointer-events:none}
.tl-head{position:absolute;top:34px;bottom:0;left:calc(var(--tp,0) * 100%);width:1px;background:#fff}
.tl-time{position:absolute;top:-32px;left:0;translate:calc(var(--tp,0) * -100%) 0;white-space:nowrap;padding:3px 8px;border-radius:6px;background:#fff;color:#000;font-size:12px;font-weight:500;font-variant-numeric:tabular-nums}
.tl-list{display:none}
.cmp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:56px}
.cmp-col{position:relative;padding:28px;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden;transition:border-color .35s}
.cmp-col:hover{border-color:var(--line-2)}
.cmp-col.new{border-color:rgba(153,132,216,.34);background:radial-gradient(ellipse 90% 65% at 50% 0%,rgba(123,78,245,.2),transparent 72%),var(--card)}
.cmp-col.new:hover{border-color:rgba(153,132,216,.6)}
.cmp-l{font-size:15px;font-weight:500;color:var(--ash)}
.cmp-col.new .cmp-l{color:#fff}
.cmp-col ul{margin-top:12px}
.cmp-col li{display:flex;align-items:flex-start;gap:12px;padding:14px 0;border-bottom:1px solid var(--line);font-size:15.5px;color:var(--ash);transition:transform .4s var(--ease),color .3s}
.cmp-col.new li{color:#fff}
.cmp-col li:last-child{border-bottom:none}
.cmp-col li:hover{transform:translateX(4px)}
.dash{width:14px;height:1px;margin-top:11px;background:var(--steel);flex-shrink:0}
.cmp-col .chk{margin-top:4px}

/* ── FAQ ── */
.faq{max-width:800px;margin:0 auto}
.faq-list{margin-top:48px}
.qa{border-top:1px solid var(--line)}
.qa:last-child{border-bottom:1px solid var(--line)}
.qa-q{display:flex;align-items:center;justify-content:space-between;gap:24px;width:100%;padding:24px 0;font-size:clamp(17px,1.5vw,19px);font-weight:500;letter-spacing:-.03em;text-align:left;transition:padding .4s var(--ease)}
.qa-q:hover{padding-left:6px}
.qa-ic{position:relative;width:14px;height:14px;flex-shrink:0;color:var(--ash);transition:color .3s}
.qa-ic::before,.qa-ic::after{content:'';position:absolute;left:0;top:50%;width:14px;height:1.5px;margin-top:-.75px;background:currentColor;transition:transform .45s var(--ease)}
.qa-ic::after{transform:rotate(90deg)}
.qa.open .qa-ic{color:#fff}
.qa.open .qa-ic::after{transform:rotate(0deg)}
.qa-a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .5s var(--ease)}
.qa.open .qa-a{grid-template-rows:1fr}
.qa-a>div{min-height:0;overflow:hidden}
.qa-a p{padding-bottom:24px;max-width:64ch;font-size:16px;line-height:1.6;color:var(--ash)}
.faq-side{margin-top:32px;text-align:center;font-size:15px;color:var(--ash)}
.faq-side a{color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3);transition:text-decoration-color .25s}
.faq-side a:hover{text-decoration-color:#fff}

/* ── responsive ── */
@media (max-width:1100px){
  .toast{right:10px}
}
@media (max-width:999px){
  .steps{height:auto}
  .steps-pin{position:static;height:auto;display:block;padding:clamp(88px,11vw,128px) 0}
  .steps-in{grid-template-columns:1fr}
  .steps-track{display:none}
  .steps-list{padding-left:0}
  .step{opacity:1;cursor:default}
  .step::before{display:none}
  .step-p{grid-template-rows:1fr}
  .steps-vis{aspect-ratio:auto;max-height:none;display:grid;gap:14px}
  .sv{position:relative;inset:auto;height:360px;opacity:1;translate:none;scale:none}
  .sv-rules{height:auto;padding:56px 16px 20px}
  .sv-rules .rules{position:relative;left:auto;top:auto;translate:none;width:100%;max-width:420px;margin:0 auto}
  .feat{grid-template-columns:1fr}
  .feat.alt .feat-vis{order:0}
  .lock{min-height:480px}
}
@media (max-width:860px){
  .det-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cmp{grid-template-columns:1fr}
  .tl{--lw:96px}
  .tl-hours span:nth-child(even){display:none}
  .tl-name{font-size:13.5px}
  .ev-lbl,.ev-note{display:none}
  .tl-list{display:grid;gap:10px;margin-top:24px}
  .tl-list li{display:flex;gap:12px;font-size:14px;line-height:1.45;color:var(--ash);opacity:.3;transition:opacity .4s}
  .tl-list li.on{opacity:1}
  .tl-list b{color:#fff;font-weight:500;flex-shrink:0}
}
@media (max-width:760px){
  .sess-body{grid-template-columns:1fr;gap:0}
  .s-chart{display:none}
  .rows{height:108px}
  .score{margin-top:16px}
  .alerts{min-height:150px}
}
@media (max-width:600px){
  /* page plus courte sur téléphone : marges resserrées, visuels et détecteurs en défilement horizontal */
  .lp .sec{padding:64px 0}
  .steps-pin{padding:64px 0}
  .integ{padding:36px 0 56px}
  .stats{grid-template-columns:1fr;gap:0;margin-top:48px;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden}
  .stat{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 16px;border:0;border-radius:0;background:none}
  .stat+.stat{border-top:1px solid var(--line)}
  .stat:hover{transform:none}
  .stat-n{margin-top:0;font-size:28px;flex-shrink:0}
  .steps-list{margin-top:28px}
  .step{padding:10px 0}
  .steps-vis{display:flex;width:auto;gap:12px;margin:8px calc(-1 * clamp(20px,4vw,40px)) 0;padding:0 clamp(20px,4vw,40px) 4px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
  .steps-vis::-webkit-scrollbar{display:none}
  .sv,.sv-rules{flex:0 0 86%;height:300px;scroll-snap-align:center}
  .sv-rules{padding:50px 14px 14px;overflow:hidden}
  .sv-rules .rule-r:nth-child(n+5){display:none}
  .radar{width:260px;height:260px;margin:-130px 0 0 -130px}
  .chans{bottom:62px}
  .det-key{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:28px;gap:8px}
  .dk-l{grid-column:1 / -1}
  .dk{flex-wrap:wrap;justify-content:center;height:auto;padding:9px 4px;gap:3px 7px;border-radius:12px;font-size:13.5px}
  .dk-p{flex-basis:100%}
  .det-grid{display:flex;gap:12px;margin:28px calc(-1 * clamp(20px,4vw,40px)) 0;padding:0 clamp(20px,4vw,40px) 4px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
  .det-key+.det-grid{margin-top:24px}
  .det-grid::-webkit-scrollbar{display:none}
  .det-grid>.det{flex:0 0 80%;scroll-snap-align:center}
  .det h3{margin-top:22px}
  .cmp{margin-top:40px}
  .cmp-col{padding:22px}
  .cmp-col li{padding:12px 0;font-size:15px}
  .tl{margin-top:40px}
  .faq-list{margin-top:32px}
  .qa-q{padding:20px 0}
  .hero{padding-top:44px}
  .pill{height:auto;min-height:32px;padding:6px 14px 6px 12px;line-height:1.35;text-align:left}
  .pill>span{text-wrap:balance}
  .hero .cta-row{width:100%;max-width:340px}
  .sess-body{padding:14px}
  .sess-acct{display:none}
  .kpi{padding:10px}
  .kpis .v{font-size:18px}
  .k{font-size:11px}
  .row{grid-template-columns:42px minmax(0,1fr) 58px 70px}
  .row .qty{display:none}
  .toast{left:12px;right:12px;bottom:12%;width:auto}
  .stat{padding:16px}
  .stats{grid-template-columns:1fr}
  .det{min-height:0}
  .lock{padding:22px}
  .cc-bar{height:auto;padding:12px 14px;flex-wrap:wrap}
  .cc-k .v{font-size:22px}
  .sv-svg{inset:48px 10px 14px;width:calc(100% - 20px);height:calc(100% - 62px)}
  .pbox .ps{display:none}
  .pbox .pt{font-size:18px;transform:translateY(8px)}
  .cbox .ct{font-size:22px}
  .cbox .cs{font-size:15px}
}
@media (prefers-reduced-motion:reduce){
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

/** Découpe un titre en mots animables ; *mots* = seconde partie en gris cendre. */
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

/* Courbe de marché décorative (viewBox 1440×520) avec deux « chocs ». */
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
  const pings = [34, 62].map(i => ({ x: pts[i][0], y: pts[i][1] }))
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
/* Courbe de la session (capture du hero), point vert = position en cours. */
const SESSION = geom(equity(7, 44, 2.6, 70))
const SESSION_END = ((SESSION.pts[SESSION.pts.length - 1][1] / 200) * 100).toFixed(1)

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
  { name: 'Revenge sizing', lv: 2, icon: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>', desc: "Ta taille dépasse 1,5 fois la précédente juste après une perte, quel que soit l'actif." },
  { name: 'Re-entrée immédiate', lv: 1, icon: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.4"/>', desc: "Tu reprends une position avant la fin du délai que tu t'es fixé entre deux entrées." },
  { name: 'Pertes consécutives', lv: 2, icon: '<line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="7.8" y2="7.8"/><line x1="16.2" y1="16.2" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/>', desc: "Tu atteins le nombre de pertes consécutives que tu t'autorises sur une session." },
  { name: 'Drawdown', lv: 3, icon: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', desc: 'Ta perte du jour atteint 80&nbsp;% de ta limite, puis la limite elle-même.' },
  { name: 'Hors horaires', lv: 1, icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', desc: "Tu ouvres un trade en dehors des horaires de session que tu t'es fixés." },
  { name: 'Overtrading', lv: 2, icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', desc: 'Tu approches puis dépasses le nombre maximum de trades fixé pour ta session.' },
  { name: 'Trade pendant news', lv: 2, icon: '<path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/>', desc: "Tu entres à moins de 10 minutes d'une annonce économique à fort impact." },
  { name: 'Stop non respecté', lv: 2, icon: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>', desc: "Ta perte sur un trade dépasse le risque maximum que tu t'autorises par position." },
  { name: 'Acharnement directionnel', lv: 3, icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', desc: 'Tu reprends le même actif dans le même sens alors que tes deux derniers trades dessus ont perdu.' },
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
  { lane: 'c', x: at(11, 38), time: '11:38', title: 'Revenge sizing', text: 'Alerte immédiate, tu reviens à ta taille habituelle.', right: true },
  { lane: 'c', x: at(14, 5), time: '14:05', title: 'Drawdown à 80&nbsp;%', text: "Tu reçois l'alerte et tu arrêtes la session." },
  { lane: 'j', x: at(20, 30), time: '20:30', title: 'Relecture du soir', text: "Tu découvres l'erreur, la perte est déjà encaissée.", right: true },
]
const evHTML = (lane: string) => TL_EVENTS.filter(e => e.lane === lane).map(e => `
          <div class="ev${e.right ? ' r' : ''}" style="left:${pct(e.x)}" data-at="${(e.x - 0.002).toFixed(4)}">
            <i class="ev-dot"></i><div class="ev-lbl"><b><span class="tm">${e.time}</span>${e.title}</b>${e.text}</div>
          </div>`).join('')
const TL_LIST = TL_EVENTS.map(e => `<li data-at="${(e.x - 0.002).toFixed(4)}"><b>${e.time}</b><span>${e.lane === 'c' ? 'Caldra' : 'Journal'}&nbsp;: ${e.title}. ${e.text}</span></li>`).join('')

const FAQ = [
  ['Avec quelles plateformes ça marche&nbsp;?', 'cTrader, MetaTrader 5, Interactive Brokers et Tradovate (futures). Tu te connectes depuis ton compte, rien à installer. Pour Tradovate, tu autorises Caldra sur la page officielle de NinjaTrader.'],
  ['Ça marche avec les prop firms&nbsp;?', "Oui, comptes d'évaluation et financés compris, sur Tradovate, MetaTrader 5 et cTrader. Avec le plan Max, le mode prop firm reprend les règles de ton challenge (perte du jour, perte totale, objectif) et t'alerte avant que tu franchisses une limite."],
  ['Mes identifiants sont-ils en sécurité&nbsp;?', 'La connexion est en lecture seule&nbsp;: Caldra ne peut passer aucun ordre. Pour MetaTrader 5, tu donnes ton mot de passe investisseur, qui ne permet que la lecture, chiffré en AES-256-GCM avant stockage. Pour cTrader et Interactive Brokers, tu passes par leur autorisation officielle&nbsp;: ton mot de passe principal ne transite jamais par Caldra. Pour Tradovate, tu autorises Caldra sur la page officielle de NinjaTrader, en lecture seule&nbsp;: ton mot de passe ne transite jamais par Caldra.'],
  ["Qu'est-ce que Caldra fait qu'un journal ne fait pas&nbsp;?", "Un journal t'aide à comprendre une session passée. Caldra intervient pendant la session, quand l'écart vient d'arriver et que tu peux encore agir. Et il tient aussi ton journal, avec toutes ses statistiques."],
  ['Que se passe-t-il à la fin de la phase de test&nbsp;?', "Rien n'est débité&nbsp;: tu n'as donné aucune carte. Avant la fin de la phase de test, tu reçois un email. Tu choisis alors un plan, Pro à 19&nbsp;€ ou Max à 29&nbsp;€ par mois, ou tu t'arrêtes là."],
]
const FAQ_HTML = FAQ.map(([q, a]) => `
        <div class="qa">
          <button class="qa-q" type="button" aria-expanded="false"><span>${q}</span><i class="qa-ic" aria-hidden="true"></i></button>
          <div class="qa-a"><div><p>${a}</p></div></div>
        </div>`).join('')

// Mêmes lignes que la page Tarifs (app/pricing/page.tsx) : Max = tout Pro + ses ajouts.
const PRO = ['14 détecteurs comportementaux', 'Notifications sur téléphone et ordinateur', 'Tes limites du jour&nbsp;: perte, nombre de trades, horaires', 'Journal automatique et ses statistiques', 'Alertes Discord', 'Rapport mensuel', 'Historique illimité']
const MAX = ['23 détecteurs comportementaux', 'Chaque détecteur réglable&nbsp;: activé ou non, seuils', 'Mode prop firm', 'Débriefs IA&nbsp;: jour, semaine, mois', 'Alertes Telegram', 'Rapport hebdomadaire']
const feats = (list: string[], offset = 0) => list.map((f, i) => `<li style="--i:${i + offset}">${CHK}<span>${f}</span></li>`).join('')

const HTML = `
<a class="skip" href="#contenu">Aller au contenu</a>
<div class="prog" aria-hidden="true"></div>

<nav class="nav" aria-label="Navigation principale">
  <div class="wrap">
    <div class="nav-l"><a href="#top" class="logo" aria-label="Caldra, retour en haut"><span class="logo-m">${MARK}</span>Caldra</a></div>
    <div class="nav-links">
      <a href="#fonctionnement">Fonctionnement</a>
      <a href="#detecteurs">Détecteurs</a>
      <a href="#tarifs">Tarifs</a>
      <a href="#faq">FAQ</a>
    </div>
    <div class="nav-r">
      <a href="/login" class="btn btn-t sm">Connexion</a>
      <a href="/signup" class="btn btn-p sm" data-magnetic>Tester gratuitement</a>
    </div>
  </div>
</nav>

<main id="contenu" tabindex="-1">
<header class="hero" id="top">
  <div class="hero-bg" aria-hidden="true"><div class="hero-grid"></div></div>

  <div class="wrap hero-in">
    <a class="pill ent" style="--d:.02s" href="/signup"><span class="live-dot" aria-hidden="true"></span><span><b>Phase de test</b>&nbsp;: accès gratuit, sans carte bancaire</span>${HA}</a>
    <h1 class="display">${words("Caldra t'arrête pendant le trade, *pas le lendemain.*")}</h1>
    <p class="hero-sub ent" style="--d:.55s">Taille qui grimpe après une perte, re-entrée trop rapide, limite du jour qui approche&nbsp;: Caldra le repère en direct sur ton compte et te prévient aussitôt.</p>
    <div class="cta-row ent" style="--d:.7s">
      <a href="/signup" class="btn btn-p lg" data-magnetic>Tester gratuitement</a>
      <a href="/login" class="btn btn-t lg">J'ai déjà un compte ${HA}</a>
    </div>
    <ul class="checks ent" style="--d:.85s">
      <li style="--i:0">${CHK}Lecture seule, aucun ordre passé</li>
      <li style="--i:1">${CHK}Alertes sur téléphone et ordinateur</li>
      <li style="--i:2">${CHK}cTrader, MT5, IBKR et Tradovate</li>
      <li style="--i:3">${CHK}Un email avant la fin de la phase de test</li>
    </ul>
  </div>

  <div class="wrap hv-wrap">
    <div class="hv" aria-label="Aperçu d'une session Caldra en direct" role="img">
      <div class="hv-glow" aria-hidden="true"></div>
      <div class="hv-tilt" aria-hidden="true">
        <div class="sess">
          <div class="sess-bar">
            <span class="sess-dots"><i></i><i></i><i></i></span>
            <span class="sess-title">Caldra Session</span>
            <span class="sess-acct">BTCUSD, compte démo</span>
            <span class="sess-live"><span class="live-dot"></span>en direct</span>
          </div>
          <div class="sess-body">
            <div class="sess-main">
              <div class="kpis">
                <div class="kpi"><div class="k">P&amp;L</div><div class="v" data-k="pnl">+60,00</div></div>
                <div class="kpi"><div class="k">Trades</div><div class="v" data-k="n">1</div></div>
                <div class="kpi"><div class="k">Réussite</div><div class="v" data-k="wr">100&nbsp;%</div></div>
              </div>
              <div class="s-chart">
                <div class="blk-h"><span>Courbe de session</span><span>09:30 → 16:00</span></div>
                <div class="sc-box">
                  <svg viewBox="0 0 600 200" preserveAspectRatio="none">
                    <defs><linearGradient id="scg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9984d8" stop-opacity=".3"/><stop offset="1" stop-color="#9984d8" stop-opacity="0"/></linearGradient></defs>
                    <g class="c-grid"><line x1="0" y1="66" x2="600" y2="66"/><line x1="0" y1="133" x2="600" y2="133"/></g>
                    <path class="sc-area" d="${SESSION.area}"/>
                    <path class="sc-line" d="${SESSION.line}" vector-effect="non-scaling-stroke"/>
                  </svg>
                  <i class="sc-dot" style="top:${SESSION_END}%"></i>
                </div>
              </div>
              <div class="blk-h"><span>Trades de la session</span><span>P&amp;L</span></div>
              <div class="rows">
                <div class="row"><span class="tm">10:54</span><span class="sym">US500</span><span><i class="dir">Long</i></span><span class="qty">1</span><span class="pl">+60,00</span></div>
              </div>
            </div>
            <div class="sess-side">
              <div class="score">
                <svg class="ring" viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16" style="stroke-dashoffset:0"/></svg>
                <div><div class="k">Score de discipline</div><div class="v" data-k="score">100</div></div>
              </div>
              <div class="blk-h"><span>Alertes</span><span class="blk-live"><span class="live-dot"></span>temps réel</span></div>
              <div class="alerts">${EMPTY_ALERTS}</div>
            </div>
          </div>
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
    <span class="integ-l">Se branche directement sur ta plateforme</span>
    <div class="integ-list">
      <span class="ig">cTrader</span><span class="ig">MetaTrader 5</span><span class="ig">Interactive Brokers</span><span class="ig">Tradovate</span><span class="ig soon">+ d'autres à venir</span>
    </div>
  </div>
</section>

<section class="sec night mf-sec" data-spot>
  <div class="ngrid" aria-hidden="true"></div>
  <svg class="mf-line" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="mlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9984d8" stop-opacity=".22"/><stop offset="1" stop-color="#9984d8" stop-opacity="0"/></linearGradient></defs>
    <path class="ma" d="${HERO.area}"/>
    <path class="ml" d="${HERO.line}" pathLength="1"/>
    ${HERO.pings.map(p => `<g class="mpg" style="--at:${(p.x / 1440).toFixed(3)}"><circle class="ping-ring" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4"/><circle class="ping-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4"/></g>`).join('')}
  </svg>
  <div class="wrap">
    <p class="mf" data-scrub>${scrubWords("Le soir, ton journal te montre l'erreur de 11&nbsp;h&nbsp;38, quand elle t'a déjà coûté. Caldra lit chaque trade à la seconde où il passe et te prévient *pendant que la position est encore ouverte,* quand tu peux encore la couper.")}</p>
    <div class="stats" data-reveal="kids">
      <div class="stat"><div class="stat-l">Détecteurs de comportement</div><div class="stat-n"><span data-count="23">23</span></div></div>
      <div class="stat"><div class="stat-l">Entre ton trade et l'alerte</div><div class="stat-n">&lt;&thinsp;1&thinsp;s</div></div>
      <div class="stat"><div class="stat-l">Historique conservé, quel que soit le plan</div><div class="stat-n">∞</div></div>
    </div>
  </div>
</section>

<section class="steps" id="fonctionnement" data-steps>
  <div class="steps-pin">
    <div class="wrap steps-in">
      <div class="steps-txt">
        <div class="shead" data-reveal="words">
          <span class="chip">Comment ça marche</span>
          <h2 class="h2">${words('Trois étapes, *rien à saisir.*')}</h2>
        </div>
        <ol class="steps-list">
          <li class="steps-track" aria-hidden="true"><i class="steps-fill"></i></li>
          <li class="step on" data-i="0">
            <div class="step-n">01</div><h3>Connecte ton compte</h3>
            <div class="step-p"><div><p>cTrader, MetaTrader 5, Interactive Brokers ou Tradovate, en lecture seule. Tes trades arrivent tout seuls, sans export ni copier-coller.</p></div></div>
          </li>
          <li class="step" data-i="1">
            <div class="step-n">02</div><h3>Pose tes limites</h3>
            <div class="step-p"><div><p>Perte max du jour, risque par trade, horaires, nombre de trades. Caldra se règle sur tes chiffres, pas sur une moyenne.</p></div></div>
          </li>
          <li class="step" data-i="2">
            <div class="step-n">03</div><h3>Trade comme d'habitude</h3>
            <div class="step-p"><div><p>Dès que tu sors de tes limites, l'alerte arrive sur ton téléphone et ton écran en moins d'une seconde.</p></div></div>
          </li>
        </ol>
      </div>

      <div class="steps-vis" aria-hidden="true">
        <div class="sv on">
          <span class="sv-tag"><b>01</b>Connexion</span>
          <svg class="sv-svg" viewBox="0 0 520 370">
            <path id="cp1" class="cline" d="M196 50C262 50 254 185 320 185"/>
            <path id="cp2" class="cline" d="M196 140C258 140 258 185 320 185"/>
            <path id="cp3" class="cline" d="M196 230C258 230 258 185 320 185"/>
            <path id="cp4" class="cline" d="M196 320C262 320 254 185 320 185"/>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" repeatCount="indefinite"><mpath href="#cp1"/></animateMotion></circle>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" begin=".6s" repeatCount="indefinite"><mpath href="#cp2"/></animateMotion></circle>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" begin="1.2s" repeatCount="indefinite"><mpath href="#cp3"/></animateMotion></circle>
            <circle class="pkt" r="3.5"><animateMotion dur="2.4s" begin="1.8s" repeatCount="indefinite"><mpath href="#cp4"/></animateMotion></circle>
            <g class="pbox" transform="translate(16 22)"><rect width="180" height="56" rx="10"/><text class="pt" x="16" y="25">cTrader</text><text class="ps" x="16" y="42">Autorisation officielle</text></g>
            <g class="pbox" transform="translate(16 112)"><rect width="180" height="56" rx="10"/><text class="pt" x="16" y="25">MetaTrader 5</text><text class="ps" x="16" y="42">Mot de passe investisseur</text></g>
            <g class="pbox" transform="translate(16 202)"><rect width="180" height="56" rx="10"/><text class="pt" x="16" y="25">Interactive Brokers</text><text class="ps" x="16" y="42">Autorisation officielle</text></g>
            <g class="pbox" transform="translate(16 292)"><rect width="180" height="56" rx="10"/><text class="pt" x="16" y="25">Tradovate</text><text class="ps" x="16" y="42">Autorisation NinjaTrader</text></g>
            <g class="cbox" transform="translate(320 125)"><rect width="184" height="120" rx="12"/><text class="ct" x="20" y="44">Caldra</text><text class="cs" x="20" y="72">23 détecteurs</text><text class="cs" x="20" y="92">analyse en direct</text></g>
          </svg>
        </div>
        <div class="sv sv-rules">
          <span class="sv-tag"><b>02</b>Tes règles</span>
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
          <span class="sv-tag"><b>03</b>Alerte</span>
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

<div class="night" data-spot>
<div class="ngrid" aria-hidden="true"></div>

<section class="sec" id="alerte">
  <div class="wrap feat">
    <div class="feat-txt">
      <div class="shead" data-reveal="words">
        <span class="chip">En pleine session</span>
        <h2 class="h2">${words("Ton téléphone vibre *au moment où tu dérapes.*")}</h2>
        <p class="lead">11&nbsp;h&nbsp;37, tu perds 42&nbsp;€ sur BTCUSD. Une minute plus tard, tu reprends le même trade avec une taille presque doublée. Caldra te le signale dans la seconde, position encore ouverte.</p>
      </div>
      <a href="/signup" class="tlink" data-reveal style="--d:.4s">Tester gratuitement ${HA}</a>
    </div>
    <div class="feat-vis" data-reveal="scale">
      <div class="lock" data-lock aria-hidden="true">
        <div class="lock-head"><div class="lock-time">11:38</div><div class="lock-date">Session de Londres<br>BTCUSD, compte démo</div></div>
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
    <div class="shead c" data-reveal="words">
      <span class="chip">Ce qu'on détecte</span>
      <h2 class="h2">${words('Tes propres limites, *surveillées trade par trade.*')}</h2>
      <p class="lead">Les seuils viennent de tes règles&nbsp;: perte max du jour, risque par trade, horaires, pertes d'affilée. En mode prop firm, Caldra les resserre autour des limites de ton challenge. En voici neuf sur 23.</p>
    </div>
    <div class="det-key" data-reveal>
      <span class="dk-l">Chaque alerte retire des points à ton score de session, noté sur 100. Le niveau 3 est le plus grave.</span>
      <span class="dk">${lvl(3)}<b>Niveau 3</b><span class="dk-p">−18 points</span></span>
      <span class="dk">${lvl(2)}<b>Niveau 2</b><span class="dk-p">−8 points</span></span>
      <span class="dk">${lvl(1)}<b>Niveau 1</b><span class="dk-p">−3 points</span></span>
    </div>
    <div class="det-grid" data-reveal="kids">${DET_HTML}
    </div>
    <p class="det-more" data-reveal>Et 14 autres, comme la taille qui gonfle après un gain, les entrées qui s'accélèrent quand la session tourne mal ou les gains que tu rends au marché. <strong>23 détecteurs en tout.</strong></p>
  </div>
</section>
</div>

<section class="sec" id="journal">
  <div class="wrap feat alt">
    <div class="feat-txt">
      <div class="shead" data-reveal="words">
        <span class="chip">Journal automatique</span>
        <h2 class="h2">${words('Le journal se remplit *tout seul.*')}</h2>
        <p class="lead">Chaque trade arrive de ta plateforme avec son heure, sa taille et son résultat. Tu as les statistiques d'un journal complet sans ouvrir un tableur.</p>
      </div>
      <ul class="flist" data-reveal>
        <li style="--i:0">${CHK}Win rate, profit factor, expectancy et R moyen</li>
        <li style="--i:1">${CHK}Courbe de capital, résultats par actif, par jour et par heure</li>
        <li style="--i:2">${CHK}Débrief IA de ta journée, de ta semaine et de ton mois</li>
      </ul>
    </div>
    <div class="feat-vis" data-reveal="scale">
      <div class="cc" data-chart>
        <div class="cc-bar">
          <span>Caldra Journal</span>
          <div class="tabs" role="tablist" aria-label="Période">
            <button class="tab" type="button" role="tab" aria-selected="false" aria-controls="cc-panel" tabindex="-1" aria-label="7 jours" data-set="7j">7 j</button>
            <button class="tab on" type="button" role="tab" aria-selected="true" aria-controls="cc-panel" aria-label="30 jours" data-set="30j">30 j</button>
            <button class="tab" type="button" role="tab" aria-selected="false" aria-controls="cc-panel" tabindex="-1" data-set="all">Tout</button>
          </div>
        </div>
        <div class="cc-k" id="cc-panel" role="tabpanel" aria-label="Statistiques de la période">
          <div><div class="k">Win rate</div><div class="v"><span data-c="wr">${DATASETS['30j'].wr}</span>&nbsp;%</div></div>
          <div><div class="k">Profit factor</div><div class="v" data-c="pf">${String(DATASETS['30j'].pf).replace('.', ',')}</div></div>
          <div><div class="k">Gain moyen</div><div class="v"><span data-c="avg">${DATASETS['30j'].avg}</span>&nbsp;€</div></div>
        </div>
        <div class="chart">
          <svg viewBox="0 0 600 200" aria-hidden="true">
            <defs><linearGradient id="cgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9984d8" stop-opacity=".22"/><stop offset="1" stop-color="#9984d8" stop-opacity="0"/></linearGradient></defs>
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
    <div class="shead c" data-reveal="words">
      <span class="chip">Journal classique ou Caldra</span>
      <h2 class="h2">${words('Ton journal te le dit le soir, *Caldra sur le moment.*')}</h2>
      <p class="lead">Fais défiler la journée&nbsp;: Caldra te prévient à 11&nbsp;h&nbsp;38, le journal te montre l'erreur à 20&nbsp;h&nbsp;30.</p>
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
          <li><i class="dash"></i>Tu repères l'erreur une fois la perte encaissée</li>
          <li><i class="dash"></i>Rien ne t'arrête pendant le trade</li>
          <li><i class="dash"></i>La leçon ne sert qu'à la session suivante</li>
        </ul>
      </div>
      <div class="cmp-col new" data-spot>
        <div class="cmp-l">Caldra</div>
        <ul>
          <li>${CHK}Chaque trade est lu au moment où il passe</li>
          <li>${CHK}Tu es prévenu dès le premier écart</li>
          <li>${CHK}Tu peux couper avant que la perte grossisse</li>
          <li>${CHK}Tu corriges pendant la session, pas le lendemain</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<div class="wrap"><div class="rule" data-reveal></div></div>

<section class="sec" id="tarifs">
  <div class="wrap">
    <div class="shead c" data-reveal="words">
      <span class="chip">Tarifs</span>
      <h2 class="h2">${words('Gratuit pendant la *phase de test.*')}</h2>
      <p class="lead">Pendant la phase de test, tu as tout le plan Max sans payer et sans carte bancaire. Ces tarifs s'appliqueront au lancement, et un email te préviendra avant.</p>
    </div>
    <div class="plans" data-reveal="kids" style="margin-top:56px">
      <div class="plan" data-spot>
        <div class="plan-name">Pro</div>
        <div class="plan-price"><span data-count="19">19</span>&nbsp;€<small>/mois</small></div>
        <p class="plan-desc">Les 14 détecteurs essentiels, revenge sizing compris, avec une alerte dès le premier écart.</p>
        <ul class="plan-f">${feats(PRO)}</ul>
        <a href="/signup?plan=pro" class="btn btn-o">Tester gratuitement</a>
      </div>
      <div class="plan plan-max" data-spot>
        <i class="plan-top" aria-hidden="true"></i>
        <span class="plan-pop">Recommandé</span>
        <div class="plan-name">Max</div>
        <div class="plan-price"><span data-count="29">29</span>&nbsp;€<small>/mois</small></div>
        <p class="plan-desc">Les 23 détecteurs, le mode prop firm, les débriefs IA et un rapport chaque semaine.</p>
        <ul class="plan-f"><li class="dim" style="--i:0">${CHK}<span>Tout le plan Pro, plus&nbsp;:</span></li>${feats(MAX, 1)}</ul>
        <a href="/signup?plan=max" class="btn btn-p" data-magnetic>Tester gratuitement</a>
      </div>
    </div>
    <p class="price-note" data-reveal>Envie du détail&nbsp;? <a href="/pricing">Compare les deux plans ligne par ligne</a></p>
  </div>
</section>

<div class="wrap"><div class="rule" data-reveal></div></div>

<section class="sec" id="faq">
  <div class="wrap faq">
    <div class="shead c" data-reveal="words">
      <span class="chip">FAQ</span>
      <h2 class="h2">${words('Avant de connecter *ton compte.*')}</h2>
    </div>
    <div class="faq-list" data-reveal="kids">${FAQ_HTML}
    </div>
    <p class="faq-side" data-reveal>Une autre question&nbsp;? Écris-nous à <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a> ou passe par le <a href="/support">support</a>.</p>
  </div>
</section>

<section class="final">
  <div class="wrap">
    <div class="cta-card" data-reveal="scale" data-spot>
      <div class="cta-glow" aria-hidden="true"></div>
      <div class="cta-grid" aria-hidden="true"></div>
      <svg class="cta-line" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="${HERO.line}" pathLength="1"/></svg>
      <div>
        <h2>${words('Trade ta prochaine session *sous surveillance.*')}</h2>
        <p>Connecte ton compte en lecture seule, les alertes tournent dès ton premier trade.</p>
        <div class="cta-row">
          <a href="/signup" class="btn btn-p lg" data-magnetic>Tester gratuitement</a>
          <a href="/login" class="btn btn-t lg">Déjà un compte&nbsp;? Connexion ${HA}</a>
        </div>
      </div>
    </div>
  </div>
</section>
</main>

<footer class="foot">
  <div class="wrap">
    <div class="foot-grid">
      <div>
        <a href="#top" class="logo"><span class="logo-m">${MARK}</span>Caldra</a>
        <p class="foot-tag">Caldra surveille ta discipline de trader en direct, sur cTrader, MetaTrader 5, Interactive Brokers et Tradovate.</p>
      </div>
      <div>
        <h4>Produit</h4>
        <a class="fl" href="#fonctionnement">Fonctionnement</a>
        <a class="fl" href="#detecteurs">Détecteurs</a>
        <a class="fl" href="#journal">Journal</a>
        <a class="fl" href="#tarifs">Tarifs</a>
      </div>
      <div>
        <h4>Ressources</h4>
        <a class="fl" href="/plateformes">Plateformes</a>
        <a class="fl" href="/guides">Guides</a>
        <a class="fl" href="/outils/perte-journaliere">Calculateur de perte</a>
      </div>
      <div>
        <h4>Compte</h4>
        <a class="fl" href="/signup">Créer un compte</a>
        <a class="fl" href="/login">Connexion</a>
        <a class="fl" href="/support">Support</a>
      </div>
      <div>
        <h4>Légal</h4>
        <a class="fl" href="/mentions-legales">Mentions légales</a>
        <a class="fl" href="/cgu">CGU</a>
        <a class="fl" href="/cgv">CGV</a>
        <a class="fl" href="/confidentialite">Confidentialité</a>
        <a class="fl" href="/cookies">Cookies</a>
        <a class="fl" href="/resiliation">Résilier votre contrat</a>
      </div>
    </div>
    <p class="foot-risk">Caldra analyse ton comportement de trading et ne fournit aucun conseil en investissement. Le trading avec effet de levier comporte un risque élevé de perte en capital. Contact&nbsp;: <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a></p>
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

  // Barre d'adresse mobile en noir tant que la landing est affichée
  const meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
  const prevTheme = meta?.content
  if (meta) meta.content = '#000000'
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
  const ringFg = q<SVGCircleElement>('.score .ring .fg')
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
    const extra = Array.from(alertsEl.children).slice(3)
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
    setK('+60,00', 1, '100 %')
    toast(false)
  }
  const SIM: Array<[number, () => void]> = [
    [1600, () => { addRow({ t: '11:21', s: 'BTCUSD', d: 'Short', q: '0,5', p: '+35,00' }); setK('+95,00', 2, '100 %') }],
    [1600, () => { addRow({ t: '11:37', s: 'BTCUSD', d: 'Long', q: '0,5', p: '−42,00' }); setK('+53,00', 3, '67 %') }],
    [1400, () => { addRow({ t: '11:38', s: 'BTCUSD', d: 'Long', q: '0,9', open: true }); setK('+53,00', 4, '67 %') }],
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
    qa('.tab').forEach(t => {
      const on = t === tab
      t.classList.toggle('on', on)
      t.setAttribute('aria-selected', String(on))
      t.setAttribute('tabindex', on ? '0' : '-1')
    })
    cLine?.setAttribute('d', GEOM[key].line)
    cArea?.setAttribute('d', GEOM[key].area)
    tween(a.wr, b.wr, 700, v => { if (kWr2) kWr2.textContent = fmt(v) })
    tween(a.pf, b.pf, 700, v => { if (kPf) kPf.textContent = fmt(v, 2) })
    tween(a.avg, b.avg, 700, v => { if (kAvg) kAvg.textContent = fmt(v) })
    playChart()
  }))
  // flèches gauche et droite entre les onglets (motif ARIA des onglets)
  const tabEls = qa<HTMLButtonElement>('.tab')
  tabEls.forEach((tab, i) => listen(tab, 'keydown', (e: KeyboardEvent) => {
    const k = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabEls.length - 1 : null
    if (k === null) return
    e.preventDefault()
    const next = tabEls[(k + tabEls.length) % tabEls.length]
    next.focus()
    next.click()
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
      xhTip.innerHTML = `<b>${v >= 0 ? '+' : '−'}${Math.abs(v).toLocaleString('fr-FR')} €</b>&ensp;trade ${i + 1}`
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
  const mfSec = mf?.closest('section') as HTMLElement | null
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
    }
    lastY = y

    // la capture du hero part inclinée et se redresse au fil du scroll
    if (hv) hv.style.setProperty('--tilt', reduce ? '0' : (1 - clamp(y / (vh * 0.6), 0, 1)).toFixed(3))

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
    const hero = q('.hero'), sess = q('.sess'), grid = q('.hero-grid')
    if (hero && sess) {
      listen(hero, 'pointermove', (e: PointerEvent) => {
        const cx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1)
        const cy = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1)
        sess.style.transform = `perspective(1600px) rotateY(${(cx * 4).toFixed(2)}deg) rotateX(${(-cy * 3).toFixed(2)}deg)`
        if (grid) grid.style.transform = `translate(${(-cx * 16).toFixed(1)}px,${(-cy * 12).toFixed(1)}px)`
        if (toastEl) toastEl.style.translate = `${(cx * 10).toFixed(1)}px ${(cy * 8).toFixed(1)}px`
      })
      listen(hero, 'pointerleave', () => {
        sess.style.transform = ''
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

export default function HomeClient() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    return initLanding(el)
  }, [])

  return (
    <>
      <SiteStyle />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div ref={ref} className="st lp" dangerouslySetInnerHTML={{ __html: HTML }} />
    </>
  )
}
