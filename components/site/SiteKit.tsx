'use client'

import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'

/* ──────────────────────────────────────────────────────────────────────────
   Kit visuel des pages publiques (landing, tarifs, connexion, inscription,
   mot de passe). Style « observatoire de nuit » : fond noir #000, cartes
   #0c0d10 un cran plus claires (rayon 16px), texte blanc et gris cendre
   #b3b3b3, titres et interface en Geist, la police de l'app
   (chargée par app/layout.tsx), boutons blancs (rayon 6px), aucune ombre portée.
   Deux accents réservés aux données et aux états, jamais en décor ni en
   fond de bouton : violet #9984d8 (courbes, niveaux, focus) et vert
   #3fcb7f (direct, validation).

   Le CSS est injecté par dangerouslySetInnerHTML : un enfant texte de <style>
   est échappé au rendu serveur (' devient &#x27;) et casse le CSS.
   ────────────────────────────────────────────────────────────────────────── */

export const SITE_CSS = `


html{background:#000;color-scheme:dark}
body{background:#000!important}

.st{
  --bg:#000;--card:#0c0d10;--raise:#15161a;
  --line:rgba(255,255,255,.08);--line-2:rgba(255,255,255,.13);--line-3:rgba(255,255,255,.24);
  --bone:#e8eaee;--ash:#b3b3b3;--steel:#808080;
  --violet:#9984d8;--violet-2:#c3b6f2;--mint:#3fcb7f;--err:#f0907f;
  --spot:rgba(153,132,216,.12);
  --display:var(--font-geist-sans),'Geist',ui-sans-serif,system-ui,sans-serif;
  --f:var(--font-geist-sans),'Geist',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
  --ease:cubic-bezier(.2,.8,.2,1);
  position:relative;min-height:100vh;font-family:var(--f);font-weight:400;font-size:16px;line-height:1.5;letter-spacing:-.011em;
  color:#fff;background:var(--bg);color-scheme:dark;
  overflow-x:clip;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale
}
:where(.st) *,:where(.st) *::before,:where(.st) *::after{box-sizing:border-box;margin:0;padding:0}
:where(.st) a{color:inherit;text-decoration:none}
:where(.st) button{font:inherit;color:inherit;letter-spacing:inherit;background:none;border:0;cursor:pointer;text-align:inherit}
:where(.st) ul,:where(.st) ol{list-style:none}
:where(.st) em{font-style:normal;color:var(--ash)}
:where(.st) b,:where(.st) strong{font-weight:500}
.st ::selection{background:rgba(153,132,216,.38);color:#fff}
.st :focus-visible{outline:2px solid var(--violet);outline-offset:3px}
.wrap{width:100%;max-width:1200px;margin:0 auto;padding:0 clamp(20px,4vw,40px)}
/* lien d'évitement : caché jusqu'à ce qu'on y arrive au clavier */
.skip{position:fixed;left:16px;top:12px;z-index:100;display:inline-flex;align-items:center;height:44px;padding:0 18px;border-radius:6px;background:#fff;color:#000;font-size:14px;font-weight:500;transform:translateY(-170%);transition:transform .25s var(--ease)}
.skip:focus{transform:none}
#contenu:focus{outline:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* lumière qui suit le curseur (déclarée tôt : à égalité, les composants l'emportent) */
[data-spot]::before{content:'';position:absolute;inset:0;z-index:0;background:radial-gradient(400px circle at var(--mx,50%) var(--my,50%),var(--spot),transparent 62%);opacity:0;transition:opacity .45s;pointer-events:none}
[data-spot]:hover::before{opacity:1}
[data-spot]>*{position:relative;z-index:1}

/* ── keyframes ── */
@keyframes rvUp{from{opacity:0;translate:0 28px}to{opacity:1;translate:0 0}}
@keyframes rvScale{from{opacity:0;translate:0 28px;scale:.965}to{opacity:1;translate:0 0;scale:1}}
@keyframes rvFade{from{opacity:0}to{opacity:1}}
@keyframes wUp{from{translate:0 120%}to{translate:0 0}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes nIn{from{opacity:0;translate:0 -12px;scale:.97}to{opacity:1;translate:0 0;scale:1}}
@keyframes spinC{to{rotate:360deg}}
@keyframes ringIn{from{stroke-dashoffset:100.53}}

/* ── apparitions : au scroll (JS, classe .anim) ou dès l'affichage (.stag, CSS seul) ── */
.st.anim [data-reveal]:not([data-in]){opacity:0}
.st.anim [data-reveal][data-in]{animation:rvUp 1.05s var(--ease) both;animation-delay:var(--d,0s)}
.st.anim [data-reveal="scale"][data-in]{animation-name:rvScale}
.st.anim [data-reveal="fade"][data-in]{animation-name:rvFade}
.st.anim [data-reveal="kids"]:not([data-in]),.st.anim [data-reveal="words"]:not([data-in]){opacity:1}
.st.anim [data-reveal="kids"][data-in],.st.anim [data-reveal="words"][data-in]{animation:none}
.st.anim [data-reveal="kids"]:not([data-in])>*{opacity:0}
.st.anim [data-reveal="kids"][data-in]>*{animation:rvUp .95s var(--ease) both;animation-delay:calc(var(--i,0) * 90ms)}
.w{display:inline-block;overflow:hidden;vertical-align:top;padding:.1em 0 .16em;margin:-.1em 0 -.16em}
.w>span{display:inline-block}
.st.anim [data-reveal]:not([data-in]) .w>span{translate:0 120%}
.st.anim [data-reveal][data-in] .w>span{animation:wUp 1.05s var(--ease) both;animation-delay:calc(var(--i,0) * 45ms)}
.st.anim .shead:not([data-in]) .chip,.st.anim .shead:not([data-in]) .lead{opacity:0}
.st.anim .shead[data-in] .chip{animation:rvUp .8s var(--ease) both}
.st.anim .shead[data-in] .lead{animation:rvUp 1s .3s var(--ease) both}
.stag>*{animation:rvUp .9s var(--ease) both}
.stag>:nth-child(2){animation-delay:.07s}
.stag>:nth-child(3){animation-delay:.14s}
.stag>:nth-child(4){animation-delay:.21s}
.stag>:nth-child(5){animation-delay:.28s}
.stag>:nth-child(n+6){animation-delay:.35s}

/* ── flèche de survol (liens texte uniquement) ── */
.ha{display:inline-block;flex-shrink:0;overflow:visible;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.ha-l{opacity:0;transition:opacity .2s}
.ha-t{transition:transform .25s var(--ease)}
a:hover>.ha .ha-l,button:hover>.ha .ha-l{opacity:1}
a:hover>.ha .ha-t,button:hover>.ha .ha-t{transform:translateX(3px)}
.ha.back{transform:scaleX(-1)}

/* ── navigation : barre transparente, voile flouté une fois la page défilée ── */
.nav{position:sticky;top:0;z-index:70;border-bottom:1px solid transparent;transition:background-color .35s,border-color .35s,transform .55s var(--ease)}
.nav.scrolled{background:rgba(0,0,0,.72);-webkit-backdrop-filter:saturate(160%) blur(14px);backdrop-filter:saturate(160%) blur(14px);border-bottom-color:var(--line)}
.nav.hide{transform:translateY(-101%)}
.nav .wrap{display:flex;align-items:center;gap:24px;height:64px}
.nav-l{flex:1 1 0;display:flex;min-width:max-content}
.nav-links{display:flex;gap:28px}
.nav-links a{position:relative;padding:6px 0;font-size:14px;color:var(--ash);transition:color .25s}
.nav-links a::after{content:'';position:absolute;left:0;right:0;bottom:0;height:1px;background:currentColor;transform:scaleX(0);transform-origin:100% 50%;transition:transform .45s var(--ease)}
.nav-links a:hover,.nav-links a.on{color:#fff}
.nav-links a:hover::after,.nav-links a.on::after{transform:scaleX(1);transform-origin:0 50%}
.nav-r{flex:1 1 0;display:flex;align-items:center;justify-content:flex-end;gap:6px;min-width:max-content}
.logo{display:inline-flex;align-items:center;gap:9px;font-size:17px;font-weight:600;letter-spacing:-.04em;color:#fff}
.logo-m{display:grid;place-items:center;width:24px;height:24px;flex-shrink:0}
.mark{display:block;fill:currentColor}
.logo-m .mark{width:22px;height:22px}
.logo:hover .mark{animation:spinC .9s var(--ease)}

/* ── boutons : blanc plein (action principale), contour, texte ── */
.btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:8px;height:42px;padding:0 20px;border-radius:6px;border:1px solid transparent;font-size:14px;font-weight:500;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;isolation:isolate;transition:background-color .25s,border-color .25s,color .25s,opacity .25s,transform .45s var(--ease)}
.btn.sm{height:36px;padding:0 14px;font-size:13.5px}
.btn.lg{height:46px;padding:0 24px;font-size:15px}
.btn-p{background:#fff;color:#000;border-color:#fff}
.btn-p::after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,transparent 30%,rgba(153,132,216,.3) 50%,transparent 70%);transform:translateX(-110%);transition:transform .8s var(--ease)}
.btn-p:hover{background:var(--bone);border-color:var(--bone)}
.btn-p:hover::after{transform:translateX(110%)}
.btn-o{color:#fff;border-color:var(--line-3);background:transparent}
.btn-o:hover{border-color:#fff}
.btn-t{color:#fff;padding:0 8px;overflow:visible}
.btn-t:hover{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;text-decoration-color:var(--line-3)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-p:disabled:hover{background:#fff;border-color:#fff}
.btn:disabled::after{display:none}
.tlink{display:inline-flex;align-items:center;gap:8px;color:#fff;font-size:15px;font-weight:500}
.tlink:hover{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;text-decoration-color:var(--line-3)}

/* ── états, pastilles ── */
.live-dot{position:relative;display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--mint);box-shadow:0 0 0 3px rgba(63,203,127,.15),0 0 12px rgba(63,203,127,.55);flex-shrink:0}
.chip{display:inline-flex;align-items:center;gap:8px;height:28px;padding:0 12px;border:1px solid var(--line-2);border-radius:999px;font-size:13px;font-weight:500;color:var(--ash);white-space:nowrap}

/* ── textes ── */
.h1{margin-top:24px;font-family:var(--display);font-weight:600;font-size:clamp(38px,4.6vw,58px);line-height:1.06;letter-spacing:-.045em;text-wrap:balance}
.h2{margin-top:20px;font-family:var(--display);font-weight:600;font-size:clamp(30px,3.4vw,44px);line-height:1.1;letter-spacing:-.04em;max-width:16em;text-wrap:balance}
.lead{margin-top:22px;max-width:620px;font-size:18px;line-height:1.56;color:var(--ash);text-wrap:pretty}
.shead.c{display:flex;flex-direction:column;align-items:center;text-align:center}
.shead.c .h2{max-width:19em}
.sec{position:relative;padding:clamp(88px,10vw,128px) 0}
.rule{height:1px;background:var(--line)}
.chk{width:15px;height:15px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.chk path{stroke-dasharray:1;stroke-dashoffset:1;animation:draw .7s var(--ease) forwards;animation-delay:calc(.5s + var(--i,0) * .12s)}

/* ── en-tête de page ── */
.phead{position:relative;overflow:hidden;padding:clamp(72px,9vw,120px) 0 0}
.phead-in{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center}
.phead .h1{max-width:13em}

/* ── tarifs ── */
.plans-sec{padding:clamp(48px,6vw,72px) 0 clamp(80px,10vw,120px)}
.plans{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;max-width:960px;margin:0 auto}
.plan{position:relative;display:flex;flex-direction:column;padding:32px;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden;text-align:left;transition:border-color .35s,transform .6s var(--ease)}
.plan:hover{border-color:var(--line-2);transform:translateY(-4px)}
.plan-max{border-color:rgba(153,132,216,.34);background:radial-gradient(ellipse 90% 55% at 50% 0%,rgba(123,78,245,.24),rgba(82,49,184,.08) 55%,transparent 80%),var(--card)}
.plan-max:hover{border-color:rgba(153,132,216,.6)}
.plan-max>.plan-top{position:absolute;left:24px;right:24px;top:0;height:1px;background:linear-gradient(90deg,transparent,var(--violet),transparent)}
.plan-name{font-size:15px;font-weight:500;color:var(--ash)}
.plan-max .plan-name{color:#fff}
.plan>.plan-pop{position:absolute;top:28px;right:28px;display:inline-flex;align-items:center;height:26px;padding:0 11px;border-radius:999px;border:1px solid rgba(153,132,216,.5);font-size:12.5px;font-weight:500;color:#fff}
.plan-price{display:flex;align-items:baseline;gap:6px;margin-top:20px;font-size:56px;font-weight:600;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums}
.plan-price small{font-size:15px;font-weight:400;letter-spacing:-.02em;color:var(--ash)}
.plan-desc{margin-top:16px;padding-bottom:24px;border-bottom:1px solid var(--line);font-size:15px;line-height:1.55;color:var(--ash)}
.plan-f{display:grid;gap:12px;margin:24px 0 32px}
.plan-f li{display:flex;align-items:flex-start;gap:12px;font-size:15px}
.plan-f li.dim{color:var(--ash)}
.plan-f .chk{margin-top:3px}
.st.anim .plan-f .chk path{animation:none}
.plans[data-in] .plan-f .chk path{animation:draw .6s var(--ease) forwards;animation-delay:calc(.5s + var(--i,0) * .07s)}
.plan .btn{width:100%;margin-top:auto}
.price-note{margin-top:28px;text-align:center;font-size:14px;color:var(--ash)}
.price-note a{color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3)}

/* ── comparatif des plans ── */
.cmp-wrap{max-width:960px;margin:48px auto 0;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden}
.cmp-t{width:100%;border-collapse:collapse;table-layout:fixed}
.cmp-t .c1{width:52%}
.cmp-t th,.cmp-t td{padding:15px 22px;border-top:1px solid var(--line);font-size:15px;font-weight:400;text-align:center;vertical-align:middle}
.cmp-t thead th{border-top:none;background:var(--raise);font-size:14px;font-weight:500;color:#fff}
.cmp-t thead th small{display:block;margin-top:2px;font-size:13px;font-weight:400;color:var(--ash)}
.cmp-t tbody th{text-align:left;color:var(--bone)}
.cmp-t tbody tr{transition:background-color .3s}
.cmp-t tbody tr:hover{background:rgba(255,255,255,.02)}
.cmp-t td:last-child,.cmp-t thead th:last-child{background:rgba(123,78,245,.07)}
.cmp-t .chk{display:inline-block;width:16px;height:16px;vertical-align:middle}
.cmp-t .chk path{animation:none;stroke-dashoffset:0}
.cmp-v{font-weight:600;font-variant-numeric:tabular-nums}
.no{display:inline-block;width:14px;height:1px;background:var(--steel);vertical-align:middle}

/* ── questions fréquentes (details/summary, sans script) ── */
.fq{max-width:800px;margin:48px auto 0}
.fq details{border-top:1px solid var(--line)}
.fq details:last-child{border-bottom:1px solid var(--line)}
.fq summary{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:22px 0;font-size:clamp(17px,1.5vw,19px);font-weight:500;letter-spacing:-.03em;cursor:pointer;list-style:none;transition:padding .4s var(--ease)}
.fq summary::-webkit-details-marker{display:none}
.fq summary:hover{padding-left:6px}
.fq summary i{position:relative;width:14px;height:14px;flex-shrink:0;color:var(--ash);transition:color .3s}
.fq summary i::before,.fq summary i::after{content:'';position:absolute;left:0;top:50%;width:14px;height:1.5px;margin-top:-.75px;background:currentColor;transition:transform .45s var(--ease)}
.fq summary i::after{transform:rotate(90deg)}
.fq details[open] summary i{color:#fff}
.fq details[open] summary i::after{transform:rotate(0deg)}
.fq p{padding-bottom:22px;max-width:64ch;font-size:16px;line-height:1.6;color:var(--ash)}
.fq p a{color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3)}

/* ── appel final : carte carbone + lavis violet ── */
.final{position:relative;padding:clamp(72px,9vw,120px) 0}
.cta-card{position:relative;overflow:hidden;isolation:isolate;border:1px solid var(--line);border-radius:16px;background:var(--card);padding:clamp(56px,8vw,112px) clamp(24px,5vw,72px);text-align:center}
.cta-card>.cta-glow{position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(ellipse 65% 75% at 50% 0%,rgba(163,102,255,.34),rgba(123,78,245,.2) 32%,rgba(82,49,184,.09) 58%,transparent 80%)}
.cta-card>.cta-grid{position:absolute;inset:0;z-index:0;pointer-events:none;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:56px 56px;background-position:center top;-webkit-mask-image:radial-gradient(ellipse 60% 70% at 50% 0%,#000 10%,transparent 75%);mask-image:radial-gradient(ellipse 60% 70% at 50% 0%,#000 10%,transparent 75%)}
.cta-card>.cta-line{position:absolute;left:0;right:0;bottom:0;width:100%;height:58%;z-index:0;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent)}
.cta-line path{fill:none;stroke:rgba(153,132,216,.42);stroke-width:1.5;stroke-linejoin:round;stroke-dasharray:1}
.st.anim .cta-card:not([data-in]) .cta-line path{stroke-dashoffset:1}
.st.anim .cta-card[data-in] .cta-line path{stroke-dashoffset:1;animation:draw 3s .3s linear forwards}
.cta-card[data-spot]::before{background:radial-gradient(520px circle at var(--mx,50%) var(--my,50%),rgba(153,132,216,.14),transparent 60%)}
.cta-card h2{margin:0 auto;max-width:15em;font-family:var(--display);font-weight:600;font-size:clamp(32px,3.8vw,48px);line-height:1.08;letter-spacing:-.045em;text-wrap:balance}
.cta-card p{margin:20px auto 0;max-width:46ch;font-size:18px;line-height:1.55;color:var(--ash)}
.cta-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:36px}
.cta-card .cta-row{justify-content:center}

/* ── pied de page ── */
.foot{position:relative;padding:72px 0 40px;border-top:1px solid var(--line)}
.foot-grid{display:grid;grid-template-columns:1.5fr repeat(4,minmax(0,1fr));gap:40px}
.foot-tag{margin-top:16px;max-width:34ch;font-size:14.5px;line-height:1.55;color:var(--ash)}
.foot h4{margin-bottom:14px;font-size:13px;font-weight:500;color:#fff}
.fl{display:block;width:max-content;padding:5px 0;font-size:14px;color:var(--ash);transition:color .25s,transform .4s var(--ease)}
.fl:hover{color:#fff;transform:translateX(3px)}
.foot-bot{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:56px;padding-top:24px;border-top:1px solid var(--line);font-size:13px;color:var(--steel)}
.foot-risk{margin-top:28px;max-width:760px;font-size:12.5px;line-height:1.6;color:var(--steel)}
.foot-risk+.foot-bot{margin-top:24px}
.foot-risk a{color:var(--ash);text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3)}

/* ── bandes « nuit » : lavis violet en haut + grille très fine ── */
.st .night{position:relative;isolation:isolate}
.night>.ngrid{position:absolute;inset:0;z-index:0;pointer-events:none;background-image:radial-gradient(ellipse 50% 40% at 50% 0%,rgba(123,78,245,.2),rgba(82,49,184,.06) 55%,transparent 75%),linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:100% 100%,64px 64px,64px 64px;background-position:center top;-webkit-mask-image:radial-gradient(ellipse 80% 60% at 50% 0%,#000 15%,transparent 80%);mask-image:radial-gradient(ellipse 80% 60% at 50% 0%,#000 15%,transparent 80%)}
.night[data-spot]::before{background:radial-gradient(700px circle at var(--mx,50%) var(--my,20%),rgba(153,132,216,.08),transparent 62%)}

/* ── pages compte : panneau carbone à gauche, formulaire sur le noir ── */
.auth{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);min-height:100vh;min-height:100dvh}
.st .auth-aside{position:sticky;top:0;height:100vh;height:100dvh;display:flex;flex-direction:column;justify-content:space-between;gap:40px;padding:32px clamp(28px,4.5vw,64px) 28px;overflow:hidden;background:var(--card);border-right:1px solid var(--line)}
.auth-aside>.ngrid{background-image:radial-gradient(ellipse 85% 55% at 25% 0%,rgba(163,102,255,.3),rgba(123,78,245,.16) 35%,rgba(82,49,184,.06) 60%,transparent 80%),linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:100% 100%,56px 56px,56px 56px;-webkit-mask-image:radial-gradient(ellipse 110% 75% at 25% 0%,#000 20%,transparent 85%);mask-image:radial-gradient(ellipse 110% 75% at 25% 0%,#000 20%,transparent 85%)}
.aa-body{max-width:460px}
.aa-h{font-family:var(--display);font-weight:600;font-size:clamp(30px,2.8vw,40px);line-height:1.1;letter-spacing:-.04em;text-wrap:balance}
.aa-p{margin-top:18px;max-width:40ch;font-size:17px;line-height:1.55;color:var(--ash)}
.aa-pts{display:grid;gap:12px;margin-top:26px}
.aa-pts li{display:flex;align-items:flex-start;gap:12px;font-size:15px;line-height:1.45;color:var(--bone)}
.aa-pts .chk{margin-top:3px}
.aa-foot{display:flex;flex-wrap:wrap;gap:8px 20px;font-size:13px;color:var(--steel)}
.aa-foot a{transition:color .25s}
.aa-foot a:hover{color:#fff}
.auth-main{display:flex;flex-direction:column;min-width:0;padding:24px clamp(24px,5vw,72px) 40px}
.am-top{display:flex;justify-content:flex-end;align-items:center;min-height:40px}
.am-top .tlink{font-size:14px}
.am-top-q{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:14px;color:var(--ash)}
.am-box{width:100%;max-width:400px;margin:auto;padding:48px 0}
.am-h{font-family:var(--display);font-weight:600;font-size:clamp(28px,2.4vw,34px);line-height:1.1;letter-spacing:-.04em}
.am-sub{margin-top:12px;font-size:16px;line-height:1.5;color:var(--ash)}
.am-sub b{color:#fff}
.am-form{display:grid;gap:16px;margin-top:32px}
.am-form .btn{width:100%}
.am-form .btn-p{margin-top:8px;height:46px;font-size:15px}
.am-alt{margin-top:32px;padding-top:22px;border-top:1px solid var(--line);font-size:14.5px;color:var(--ash)}
.am-alt a{color:#fff;font-weight:500}
.am-alt a:hover{text-decoration:underline;text-underline-offset:3px}
.price-consent{display:grid;gap:12px;max-width:640px;margin:28px auto 0}
.consent{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;line-height:1.55;color:var(--ash);cursor:pointer;text-wrap:pretty}
.consent input{flex:none;width:16px;height:16px;margin-top:2px;accent-color:#fff;cursor:pointer}
.consent a{color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3)}
.am-legal{font-size:12.5px;line-height:1.5;color:var(--steel)}
.am-legal a{color:var(--ash);text-decoration:underline;text-underline-offset:2px}
.am-legal a:hover{color:#fff}
.done-ic{display:grid;place-items:center;width:52px;height:52px;margin-bottom:26px;border-radius:50%;border:1px solid rgba(63,203,127,.35);background:rgba(63,203,127,.08)}
.done-ic .chk{width:22px;height:22px;stroke:var(--mint)}
.done-ic .chk path{animation-delay:.35s}

/* ── champs ── */
.fld{display:grid;gap:8px;min-width:0}
.fld label{font-size:13.5px;font-weight:500;color:var(--bone)}
.fld label small{margin-left:4px;font-size:12.5px;font-weight:400;color:var(--steel)}
.fld-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.fld-row a{font-size:13px;color:var(--ash)}
.fld-row a:hover{color:#fff;text-decoration:underline;text-underline-offset:3px}
.inp{display:block;width:100%;height:44px;padding:0 14px;border:1px solid var(--line-2);border-radius:6px;background:var(--card);color:#fff;font:inherit;font-size:15px;letter-spacing:-.01em;outline:none;transition:border-color .25s,box-shadow .25s,background-color .25s}
.inp::placeholder{color:#5d6168;opacity:1}
.inp:hover{border-color:var(--line-3)}
.inp:focus{border-color:var(--violet);background:#07080a;box-shadow:0 0 0 3px rgba(153,132,216,.18)}
.inp.bad,.inp.bad:focus{border-color:var(--err)}
.inp.bad:focus{box-shadow:0 0 0 3px rgba(240,144,127,.15)}
.inp:-webkit-autofill,.inp:-webkit-autofill:hover,.inp:-webkit-autofill:focus{-webkit-text-fill-color:#fff;-webkit-box-shadow:0 0 0 1000px #15161a inset;caret-color:#fff;transition:background-color 9999s}
select.inp{appearance:none;-webkit-appearance:none;padding-right:40px;cursor:pointer;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23b3b3b3' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center}
select.inp option{background:#15161a;color:#fff}
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.grid-cp{display:grid;grid-template-columns:128px minmax(0,1fr);gap:14px}
.pw{position:relative}
.pw .inp{padding-right:92px}
.pw-show{position:absolute;top:4px;right:4px;height:36px;padding:0 12px;border:0;border-radius:4px;background:transparent;color:var(--ash);font:inherit;font-size:13px;font-weight:500;cursor:pointer;transition:color .2s,background-color .2s}
.pw-show:hover{color:#fff;background:rgba(255,255,255,.06)}
.hint{font-size:13px;color:var(--ash)}
.hint.bad{color:var(--err)}
.msg{padding:12px 14px;border-radius:6px;font-size:14px;line-height:1.5}
.msg-err{background:rgba(240,144,127,.07);border:1px solid rgba(240,144,127,.3);color:#f4ab9e}
.msg-ok{background:rgba(63,203,127,.07);border:1px solid rgba(63,203,127,.28);color:#c4eed6}
.msg-info{background:rgba(153,132,216,.06);border:1px solid rgba(153,132,216,.26);color:var(--bone)}
.msg a{color:#fff;font-weight:500;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}
.msg b{color:#fff;font-weight:500}
.meter{display:flex;align-items:center;gap:10px}
.meter-b{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden}
.meter-b i{display:block;height:100%;border-radius:2px;transition:width .35s var(--ease),background-color .35s}
.meter span{min-width:72px;text-align:right;font-size:13px}

/* ── aperçu produit (panneau des pages compte) ── */
.aa-vis{position:relative;margin-top:40px;max-width:420px}
.mini{border:1px solid var(--line-2);border-radius:14px;background:#000;overflow:hidden}
.mini-bar{display:flex;align-items:center;gap:10px;height:40px;padding:0 14px;border-bottom:1px solid var(--line);font-size:12.5px;white-space:nowrap;overflow:hidden}
.mini-bar .dots{display:flex;gap:5px}
.mini-bar .dots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.12)}
.mini-bar b{font-weight:500}
.mini-bar .sub{color:var(--steel);overflow:hidden;text-overflow:ellipsis}
.mini-bar .live{margin-left:auto;display:inline-flex;align-items:center;gap:7px;color:var(--ash)}
.mini-k{display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:1px;background:var(--line)}
.mini-k>div{min-width:0;padding:14px;background:#000}
.mini-k small{display:block;font-size:11.5px;color:var(--ash)}
.mini-k strong{display:block;margin-top:4px;font-size:21px;font-weight:600;letter-spacing:-.045em;font-variant-numeric:tabular-nums}
.mini-k .sc{display:flex;align-items:center;gap:12px}
.ring{transform:rotate(-90deg);flex-shrink:0}
.ring circle{fill:none;stroke-width:3}
.ring .bg{stroke:rgba(255,255,255,.1)}
.ring .fg{stroke:var(--violet);stroke-linecap:round;stroke-dasharray:100.53}
.mini .ring{width:38px;height:38px}
.mini .ring .fg{stroke-dashoffset:8.04;animation:ringIn 1.6s .4s var(--ease) both}
.aa-vis .ncard{position:relative;margin:-16px 0 0 28px;animation:nIn .8s 1.1s var(--ease) both}

/* ── notification (partagée) ── */
.ncard{background:rgba(14,15,18,.86);-webkit-backdrop-filter:blur(12px) saturate(140%);backdrop-filter:blur(12px) saturate(140%);border:1px solid var(--line-2);border-radius:14px;padding:12px 14px;text-align:left}
.n-h{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--ash)}
.n-ic{width:20px;height:20px;border-radius:5px;background:#fff;color:#000;display:grid;place-items:center;flex-shrink:0}
.n-ic .mark{width:13px;height:13px}
.n-app{color:#fff;font-weight:500}
.n-t{margin-left:auto;color:var(--steel)}
.n-title{margin-top:8px;font-size:14.5px;font-weight:500;letter-spacing:-.03em}
.n-msg{margin-top:3px;font-size:13.5px;line-height:1.45;color:var(--ash)}
.lvl{display:inline-flex;align-items:flex-end;gap:2px;height:11px;flex-shrink:0}
.lvl i{width:3px;border-radius:1px;background:rgba(255,255,255,.16)}
.lvl i:nth-child(1){height:4px}.lvl i:nth-child(2){height:7.5px}.lvl i:nth-child(3){height:11px}
.lvl.l1 i:nth-child(1),.lvl.l2 i:nth-child(-n+2),.lvl.l3 i{background:var(--violet)}

/* ── responsive ── */
@media (max-width:1100px){
  .auth{grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr)}
}
@media (max-width:900px){
  .auth{grid-template-columns:1fr}
  .st .auth-aside{position:relative;height:auto;gap:0;padding:20px 20px 28px;border-right:0;border-bottom:1px solid var(--line)}
  .aa-p,.aa-pts,.aa-vis,.aa-foot{display:none}
  .aa-body{margin-top:24px}
  .aa-h{font-size:clamp(26px,7vw,32px)}
  .auth-main{padding:16px 20px 56px}
  .am-box{margin:0 auto;padding:24px 0 0}
}
@media (max-width:860px){
  .nav-links{display:none}
  /* cibles tactiles d'au moins 44 px sur téléphone et tablette */
  .btn,.btn.sm{height:44px}
  .btn.sm{padding:0 16px}
  .plans{grid-template-columns:1fr}
  .foot-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:600px){
  .cta-row{flex-direction:column;align-items:stretch}
  .cta-row .btn{width:100%}
  .foot-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 24px}
  .foot-grid>:first-child{grid-column:1 / -1}
  .foot{padding-top:56px}
  .foot-bot{margin-top:40px}
  .plan{padding:26px 22px}
  .plan>.plan-pop{top:22px;right:20px}
  .plan-price{font-size:48px}
  .cmp-t th,.cmp-t td{padding:12px 10px;font-size:14px}
  .cmp-t thead th{font-size:13px}
  .cmp-t .c1{width:46%}
  .grid-cp{grid-template-columns:108px minmax(0,1fr)}
}
@media (max-width:480px){
  .nav-r .btn-t{display:none}
}
@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  .st *,.st *::before,.st *::after{animation:none!important;transition-duration:.01ms!important;transition-delay:0s!important}
  .chk path{stroke-dashoffset:0!important}
}
`

/** Injecte le CSS du kit (sans échappement, contrairement à un enfant texte). */
export function SiteStyle() {
  return <style dangerouslySetInnerHTML={{ __html: SITE_CSS }} />
}

/** Index d'animation (--i) pour les apparitions en cascade. */
export const vi = (i: number) => ({ '--i': i } as CSSProperties)

export function Mark() {
  return (
    <svg className="mark" viewBox="36 40 116 112" aria-hidden="true">
      <path d="M120 52A52 52 0 1 0 120 140L120 124A36 36 0 1 1 120 68Z" />
      <circle cx="138" cy="96" r="8" opacity=".6" />
    </svg>
  )
}

export function Logo() {
  return (
    <a href="/" className="logo" aria-label="Caldra, accueil">
      <span className="logo-m"><Mark /></span>Caldra
    </a>
  )
}

export function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg className={back ? 'ha back' : 'ha'} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path className="ha-l" d="M0 5h7" />
      <path className="ha-t" d="M1 1l4 4-4 4" />
    </svg>
  )
}

export function Check() {
  return (
    <svg className="chk" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 4.8" pathLength={1} />
    </svg>
  )
}

export function Lvl({ n }: { n: 1 | 2 | 3 }) {
  return <span className={`lvl l${n}`} aria-hidden="true"><i /><i /><i /></span>
}

/**
 * Animations des pages publiques : apparitions au scroll ([data-reveal]),
 * lumière qui suit le curseur ([data-spot]) et voile du menu une fois la
 * page défilée. Rien ne bouge si l'utilisateur réduit les animations.
 */
export function useSiteMotion(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const offs: (() => void)[] = []
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const els = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(el => el.setAttribute('data-in', ''))
    } else {
      root.classList.add('anim')
      root.querySelectorAll('[data-reveal="kids"]').forEach(p =>
        Array.from(p.children).forEach((c, i) => (c as HTMLElement).style.setProperty('--i', String(i))))
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (!en.isIntersecting) return
          en.target.setAttribute('data-in', '')
          io.unobserve(en.target)
        })
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
      els.forEach(el => io.observe(el))
      offs.push(() => io.disconnect())
    }

    const onMove = (e: PointerEvent) => {
      let t = (e.target as Element | null)?.closest?.('[data-spot]') as HTMLElement | null
      while (t && root.contains(t)) {
        const r = t.getBoundingClientRect()
        t.style.setProperty('--mx', `${e.clientX - r.left}px`)
        t.style.setProperty('--my', `${e.clientY - r.top}px`)
        t = t.parentElement?.closest('[data-spot]') as HTMLElement | null
      }
    }
    root.addEventListener('pointermove', onMove, { passive: true })
    offs.push(() => root.removeEventListener('pointermove', onMove))

    const nav = root.querySelector<HTMLElement>('.nav')
    if (nav) {
      const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8)
      window.addEventListener('scroll', onScroll, { passive: true })
      onScroll()
      offs.push(() => window.removeEventListener('scroll', onScroll))
    }

    return () => {
      offs.forEach(off => off())
      root.classList.remove('anim')
    }
  }, [ref])
}

/** Lien d'évitement : premier élément focusable de la page, mène à <main id="contenu">. */
export function SkipLink() {
  return <a className="skip" href="#contenu">Aller au contenu</a>
}

export function SiteNav({ authed, onLogout, current }: { authed?: boolean | null; onLogout?: () => void; current?: 'pricing' }) {
  const here = current === 'pricing'
  return (
    <nav className="nav" aria-label="Navigation principale">
      <div className="wrap">
        <div className="nav-l"><Logo /></div>
        <div className="nav-links">
          <a href="/#fonctionnement">Fonctionnement</a>
          <a href="/#detecteurs">Détecteurs</a>
          <a href="/pricing" className={here ? 'on' : undefined} aria-current={here ? 'page' : undefined}>Tarifs</a>
          <a href="/#faq">FAQ</a>
        </div>
        <div className="nav-r">
          {authed ? (
            <>
              <button type="button" onClick={onLogout} className="btn btn-t sm">Se déconnecter</button>
              <a href="/dashboard" className="btn btn-p sm">Tableau de bord</a>
            </>
          ) : (
            <>
              <a href="/login" className="btn btn-t sm">Connexion</a>
              <a href="/signup" className="btn btn-p sm">Tester gratuitement</a>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export function FinalCta() {
  return (
    <section className="final">
      <div className="wrap">
        <div className="cta-card" data-reveal="scale" data-spot>
          <div className="cta-glow" aria-hidden="true" />
          <div className="cta-grid" aria-hidden="true" />
          <div>
            <h2>Trade ta prochaine session <em>sous surveillance.</em></h2>
            <p>Connecte ton compte en lecture seule, les alertes tournent dès ton premier trade.</p>
            <div className="cta-row">
              <a href="/signup" className="btn btn-p lg">Tester gratuitement</a>
              <a href="/login" className="btn btn-t lg">Déjà un compte&nbsp;? Connexion <Arrow /></a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <Logo />
            <p className="foot-tag">Caldra surveille ta discipline de trader en direct, sur cTrader, MetaTrader 5, Interactive Brokers et Tradovate.</p>
          </div>
          <div>
            <h4>Produit</h4>
            <a className="fl" href="/#fonctionnement">Fonctionnement</a>
            <a className="fl" href="/#detecteurs">Détecteurs</a>
            <a className="fl" href="/#journal">Journal</a>
            <a className="fl" href="/pricing">Tarifs</a>
          </div>
          <div>
            <h4>Ressources</h4>
            <a className="fl" href="/plateformes">Plateformes</a>
            <a className="fl" href="/guides">Guides</a>
            <a className="fl" href="/outils/perte-journaliere">Calculateur de perte</a>
          </div>
          <div>
            <h4>Compte</h4>
            <a className="fl" href="/signup">Créer un compte</a>
            <a className="fl" href="/login">Connexion</a>
            <a className="fl" href="/support">Support</a>
          </div>
          <div>
            <h4>Légal</h4>
            <a className="fl" href="/mentions-legales">Mentions légales</a>
            <a className="fl" href="/cgu">CGU</a>
            <a className="fl" href="/cgv">CGV</a>
            <a className="fl" href="/confidentialite">Confidentialité</a>
            <a className="fl" href="/cookies">Cookies</a>
            <a className="fl" href="/resiliation">Résilier votre contrat</a>
          </div>
        </div>
        <p className="foot-risk">Caldra analyse ton comportement de trading et ne fournit aucun conseil en investissement. Le trading avec effet de levier comporte un risque élevé de perte en capital. Contact&nbsp;: <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a></p>
        <div className="foot-bot"><span>© 2026 Caldra</span><span>Fait pour les traders qui veulent tenir leurs règles.</span></div>
      </div>
    </footer>
  )
}

/** Aperçu produit du panneau : carte de session + notification qui arrive. */
function SessionPreview() {
  return (
    <div className="aa-vis" aria-hidden="true">
      <div className="mini">
        <div className="mini-bar">
          <span className="dots"><i /><i /><i /></span>
          <b>Caldra Session</b>
          <span className="sub">BTCUSD, compte démo</span>
          <span className="live"><span className="live-dot" />en direct</span>
        </div>
        <div className="mini-k">
          <div className="sc">
            <svg className="ring" viewBox="0 0 38 38"><circle className="bg" cx="19" cy="19" r="16" /><circle className="fg" cx="19" cy="19" r="16" /></svg>
            <div><small>Score</small><strong>92</strong></div>
          </div>
          <div><small>P&amp;L</small><strong>+60,00</strong></div>
          <div><small>Trades</small><strong>3</strong></div>
        </div>
      </div>
      <div className="ncard">
        <div className="n-h"><span className="n-ic"><Mark /></span><span className="n-app">Caldra</span><Lvl n={2} /><span className="n-t">maintenant</span></div>
        <div className="n-title">Revenge sizing détecté</div>
        <div className="n-msg">Taille ×1,8 après une perte. Respire avant la suite.</div>
      </div>
    </div>
  )
}

/**
 * Gabarit des pages compte (connexion, inscription, mot de passe) : panneau
 * carbone avec le message et l'aperçu produit, formulaire sur le fond noir.
 */
export function AuthShell({ aside, top, children }: {
  aside: { title: ReactNode; text?: ReactNode; points?: ReactNode[] }
  top?: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useSiteMotion(ref)
  return (
    <div className="st auth" ref={ref}>
      <SiteStyle />
      <aside className="auth-aside night" data-spot>
        <div className="ngrid" aria-hidden="true" />
        <Logo />
        <div className="aa-body stag">
          <h1 className="aa-h">{aside.title}</h1>
          {aside.text && <p className="aa-p">{aside.text}</p>}
          {aside.points && (
            <ul className="aa-pts">
              {aside.points.map((p, i) => <li key={i} style={vi(i)}><Check /><span>{p}</span></li>)}
            </ul>
          )}
          <SessionPreview />
        </div>
        <div className="aa-foot">
          <span>© 2026 Caldra</span>
          <a href="/cgu">CGU</a>
          <a href="/confidentialite">Confidentialité</a>
          <a href="/support">Support</a>
        </div>
      </aside>
      <main className="auth-main">
        <div className="am-top">{top ?? <a href="/" className="tlink"><Arrow back />Retour au site</a>}</div>
        <div className="am-box stag">{children}</div>
      </main>
    </div>
  )
}
