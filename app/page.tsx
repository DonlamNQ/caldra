'use client'

import { useEffect } from 'react'

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Michroma&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
:root{
  --bg:#050505;--bg2:#0a0a0a;--panel:#0d0d0d;--panel2:#141414;
  --line:#1e1e1e;--line2:#2a2a2a;
  --tx:#ededed;--t2:#9a9a9a;--t3:#6a6a6a;--t4:#444444;
  --v:#8b5cf6;--v2:#b39dfb;--vdim:#7c3aed;--vsoft:rgba(139,92,246,.1);--vline:rgba(139,92,246,.3);
  --green:#3ecf8e;--amber:#f5a623;--orange:#e07b2e;--red:#e2503c;
  --display:'Michroma','Urbanist',system-ui,sans-serif;--sans:'Inter',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  --maxw:1180px;
}
body{font-family:var(--sans);background:var(--bg);color:var(--tx);line-height:1.6;overflow-x:hidden;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
::selection{background:rgba(139,92,246,.32);color:#fff}
.mono{font-family:var(--mono);font-variant-numeric:tabular-nums}
.wrap{max-width:var(--maxw);margin:0 auto;padding:0 clamp(1.3rem,4vw,2.5rem)}

/* reveal */
[data-reveal]{opacity:0;transform:translateY(24px);transition:opacity .75s cubic-bezier(.16,1,.3,1),transform .75s cubic-bezier(.16,1,.3,1)}
[data-reveal].in{opacity:1;transform:none}

/* liner border (signature Alpha) */
.liner{border-radius:18px;background:linear-gradient(var(--panel),var(--panel)) padding-box,linear-gradient(155deg,rgba(255,255,255,.18),rgba(255,255,255,.03) 42%,rgba(139,92,246,.22)) border-box;border:1px solid transparent}

/* banner */
.banner{display:flex;align-items:center;justify-content:center;gap:9px;min-height:38px;padding:8px 16px;background:var(--bg2);border-bottom:1px solid var(--line);font-size:12.5px;color:var(--t2);text-align:center;font-family:var(--display);font-weight:600}
.banner b{color:var(--tx);font-weight:800}
.banner .dot{width:6px;height:6px;border-radius:50%;background:var(--green);flex-shrink:0}

/* nav */
nav{position:sticky;top:0;z-index:100;background:rgba(5,5,5,.72);backdrop-filter:blur(14px);border-bottom:1px solid var(--line);transition:transform .4s cubic-bezier(.16,1,.3,1)}
nav.hide{transform:translateY(-100%)}
nav .wrap{display:flex;align-items:center;justify-content:space-between;height:68px}
.logo{font-family:var(--display);font-size:22px;font-weight:800;letter-spacing:-.6px;color:#fff}
.logo b{color:var(--v2);font-weight:800}
.nav-links{display:flex;gap:32px}
.nav-links a{font-family:var(--display);font-size:15px;font-weight:600;color:var(--t2);transition:color .15s}.nav-links a:hover{color:var(--tx)}
.nav-right{display:flex;align-items:center;gap:20px}
.nav-login{font-family:var(--display);font-size:15px;font-weight:600;color:var(--t2);transition:color .15s}.nav-login:hover{color:var(--tx)}

/* pill buttons w/ sliding arrow */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;background:var(--v);color:#fff;font-family:var(--display);font-size:15px;font-weight:700;padding:13px 24px;border-radius:999px;border:none;cursor:pointer;transition:background .18s,transform .18s,box-shadow .18s;box-shadow:0 6px 24px rgba(139,92,246,.28)}
.btn:hover{background:var(--vdim);transform:translateY(-1px);box-shadow:0 10px 32px rgba(139,92,246,.4)}
.btn.lg{padding:16px 30px;font-size:16.5px}
.btn.sm{padding:10px 19px;font-size:14px;box-shadow:none}
.btn .arw{transition:transform .22s}.btn:hover .arw{transform:translateX(4px)}
.btn-ghost{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line2);color:var(--tx);font-family:var(--display);font-size:15px;font-weight:700;padding:13px 24px;border-radius:999px;transition:border-color .18s,background .18s}
.btn-ghost:hover{border-color:var(--v);background:rgba(255,255,255,.03)}
.btn-ghost.lg{padding:16px 30px;font-size:16.5px}

/* section + headings */
.sec{padding:clamp(3.4rem,6vw,6rem) 0}
.sec.bt{border-top:1px solid var(--line)}
.tag{display:inline-flex;align-items:center;gap:10px;font-family:var(--mono);font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:var(--t2);margin-bottom:1.4rem}
.tag::before{content:'';width:7px;height:7px;border-radius:2px;background:var(--v);flex-shrink:0}
.h2{font-family:var(--display);font-size:clamp(1.8rem,3.6vw,2.8rem);font-weight:800;letter-spacing:-1px;line-height:1.08;color:#fff;max-width:20ch}
.h2 em{font-style:normal;color:inherit}
.lead{font-size:clamp(15px,1.6vw,17.5px);color:var(--t2);line-height:1.65;max-width:56ch;margin-top:1.2rem}
.center{text-align:center}.center .tag{margin-left:auto;margin-right:auto}.center .h2{margin-left:auto;margin-right:auto}.center .lead{margin-left:auto;margin-right:auto}

/* HERO cinematique */
.hero{position:relative;overflow:hidden;text-align:center;padding:clamp(4.5rem,9vw,8rem) 0 clamp(3rem,5vw,4.5rem)}
.hero-bg{position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(78% 52% at 50% 118%,rgba(139,92,246,.42) 0%,rgba(124,58,237,.18) 42%,rgba(5,5,5,0) 76%)}
.hero-bg::before{content:'';position:absolute;left:50%;bottom:-18%;width:min(760px,90vw);height:360px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(179,157,251,.28),rgba(139,92,246,0) 72%);filter:blur(42px);animation:breathe 7s ease-in-out infinite}
.hero-bg::after{content:'';position:absolute;inset:0;background:radial-gradient(60% 40% at 50% 0%,rgba(255,255,255,.04),rgba(5,5,5,0) 60%)}
@keyframes breathe{0%,100%{transform:translateX(-50%) scale(1);opacity:.9}50%{transform:translateX(-50%) scale(1.08);opacity:1}}
.hero .wrap{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center}
.hero h1{font-family:var(--display);font-size:clamp(2.4rem,5.6vw,4.6rem);font-weight:800;letter-spacing:-1.8px;line-height:1.02;color:#fff;max-width:16ch}
.hero h1 em{font-style:normal;color:inherit}
.hero-sub{font-size:clamp(16px,1.8vw,20px);color:var(--t2);max-width:52ch;margin-top:1.6rem;line-height:1.55}
.hero-cta{margin-top:2.2rem;display:flex;align-items:center;gap:1rem;flex-wrap:wrap;justify-content:center}
.hero-note{margin-top:1.9rem;font-size:13px;color:var(--t3);display:flex;gap:1.4rem;flex-wrap:wrap;justify-content:center}
.hero-note span{display:inline-flex;align-items:center;gap:7px}
.hero-note svg{width:14px;height:14px;stroke:var(--green);fill:none;stroke-width:2.4}

/* product screenshot */
.shot-wrap{margin-top:clamp(2.8rem,5vw,4rem);position:relative;z-index:1}
.app{border-radius:16px;overflow:hidden;background:linear-gradient(var(--panel),var(--panel)) padding-box,linear-gradient(155deg,rgba(255,255,255,.2),rgba(255,255,255,.03) 42%,rgba(139,92,246,.26)) border-box;border:1px solid transparent;box-shadow:0 40px 110px rgba(0,0,0,.55)}
.app-bar{display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid var(--line);background:var(--bg2)}
.app-bar .nm{font-family:var(--display);font-size:13px;font-weight:700;color:var(--tx)}
.app-bar .acct{font-family:var(--mono);font-size:11px;color:var(--t3)}
.app-bar .live{margin-left:auto;display:inline-flex;align-items:center;gap:7px;font-family:var(--mono);font-size:11px;color:var(--t2)}
.app-bar .live i{width:6px;height:6px;border-radius:50%;background:var(--green);font-style:normal}
.app-grid{display:grid;grid-template-columns:1.6fr 1fr}
.app-main{padding:18px;border-right:1px solid var(--line)}
.app-side{padding:18px;background:var(--bg2)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
.kpi{background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:12px}
.kpi .k{font-family:var(--mono);font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--t3);margin-bottom:7px}
.kpi .v{font-family:var(--mono);font-size:21px;font-weight:600;color:var(--tx)}
.kpi .v.score{color:var(--v2)}
.tape-h{font-family:var(--mono);font-size:9.5px;letter-spacing:1.4px;text-transform:uppercase;color:var(--t3);margin-bottom:10px}
table.tape{width:100%;border-collapse:collapse;font-family:var(--mono);font-size:12px}
table.tape th{text-align:left;font-weight:500;font-size:8.5px;letter-spacing:1px;text-transform:uppercase;color:var(--t3);padding:0 8px 9px;border-bottom:1px solid var(--line)}
table.tape td{padding:9px 8px;border-bottom:1px solid var(--line);color:var(--t2);white-space:nowrap}
table.tape .sym{color:var(--tx);font-weight:600}
.dir{font-size:8px;letter-spacing:1px;padding:2px 5px;border-radius:3px;border:1px solid var(--line2)}
.dir.l{color:var(--green);border-color:rgba(62,207,142,.3)}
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
.alert.fresh .flag{font-family:var(--mono);font-size:8.5px;letter-spacing:1px;text-transform:uppercase;color:var(--v2);margin-top:6px}

/* stats bar */
.statsbar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:clamp(1.5rem,4vw,3.6rem);padding:2.6rem 0}
.statb{text-align:center}
.statb .n{font-family:var(--display);font-size:clamp(1.9rem,3.4vw,2.7rem);font-weight:800;letter-spacing:-1px;color:#fff;line-height:1}
.statb .n em{font-style:normal;color:inherit}
.statb .l{font-family:var(--mono);font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:var(--t3);margin-top:.7rem}
.statsep{width:1px;height:42px;background:var(--line2)}

/* integrations */
.logos{display:flex;align-items:center;justify-content:center;gap:clamp(1.4rem,4vw,3.4rem);flex-wrap:wrap;padding:1rem 0 .5rem}
.logos-lbl{font-family:var(--mono);font-size:10.5px;letter-spacing:1.5px;text-transform:uppercase;color:var(--t4)}
.logo-item{display:inline-flex;align-items:center;gap:9px;font-family:var(--display);font-size:16px;font-weight:600;color:var(--t2)}
.logo-item .d{width:7px;height:7px;border-radius:50%;background:var(--green)}
.logo-item.soon{color:var(--t4)}.logo-item.soon .d{background:var(--t4)}

/* stages */
.stages{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;margin-top:3rem}
.stage{padding:clamp(1.6rem,2.8vw,2.2rem);transition:transform .2s}
.stage:hover{transform:translateY(-4px)}
.stage-n{font-family:var(--display);font-size:clamp(2.6rem,4vw,3.4rem);font-weight:800;color:rgba(255,255,255,.07);line-height:1;margin-bottom:.9rem}
.stage-h{font-family:var(--display);font-size:20px;font-weight:700;color:#fff;margin-bottom:.6rem}
.stage-d{font-size:14.5px;color:var(--t2);line-height:1.6}

/* feature rows */
.feat{display:grid;grid-template-columns:1fr 1.12fr;gap:clamp(2rem,5vw,4.5rem);align-items:center;margin-top:3rem}
.feat.alt .feat-txt{order:2}
.feat-txt .btn{margin-top:1.8rem}
.feat-list{margin-top:1.6rem;display:flex;flex-direction:column;gap:.9rem}
.feat-li{display:flex;align-items:flex-start;gap:12px;font-size:15px;color:var(--t2)}
.feat-li svg{width:17px;height:17px;stroke:var(--v2);fill:none;stroke-width:2.2;flex-shrink:0;margin-top:3px}

/* phone push */
.combo{display:grid;grid-template-columns:1fr 230px;gap:22px;align-items:center}
.phone{background:#000;border:1px solid var(--line2);border-radius:28px;padding:14px 12px 20px;position:relative}
.phone::before{content:'';position:absolute;top:9px;left:50%;transform:translateX(-50%);width:66px;height:5px;border-radius:3px;background:#1b1b2a}
.phone-time{text-align:center;font-family:var(--mono);font-size:30px;font-weight:500;color:#fff;margin:18px 0 4px}
.phone-date{text-align:center;font-size:11px;color:#8890a8;margin-bottom:18px}
.push{background:rgba(24,24,36,.92);border:1px solid var(--line2);border-radius:14px;padding:12px 13px}
.push .ph{display:flex;align-items:center;gap:8px;margin-bottom:7px}
.push .ic{width:18px;height:18px;border-radius:5px;background:var(--v)}
.push .ap{font-size:10px;font-weight:600;letter-spacing:.3px;color:#c7cbd9}
.push .pt{margin-left:auto;font-size:9px;color:#71778c}
.push .pm-t{font-size:13px;font-weight:600;color:#fff;margin-bottom:2px}
.push .pm{font-size:12px;color:#aeb3c4;line-height:1.4}

/* detectors grid */
.det-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:.9rem;margin-top:2.8rem}
.det{padding:1.4rem 1.5rem;transition:transform .2s}
.det:hover{transform:translateY(-3px)}
.det-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:.8rem}
.det-ic{width:36px;height:36px;border-radius:10px;background:var(--vsoft);border:1px solid var(--vline);display:flex;align-items:center;justify-content:center}
.det-ic svg{width:18px;height:18px;stroke:var(--v2);fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.det-lv{font-family:var(--mono);font-size:8.5px;font-weight:600;letter-spacing:.5px;padding:2px 7px;border-radius:4px}
.det-h{font-family:var(--display);font-size:15.5px;font-weight:700;color:#fff;margin-bottom:.4rem}
.det-d{font-size:13px;color:var(--t2);line-height:1.55}
.det-more{margin-top:1.7rem;font-size:14.5px;color:var(--t3);line-height:1.7;max-width:74ch}
.det-more strong{color:var(--t2);font-weight:600}

/* compare */
.cmp{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-top:3rem;text-align:left}
.cmp-col{padding:clamp(1.7rem,3vw,2.3rem)}
.cmp-plain{border-radius:18px;border:1px solid var(--line);background:var(--panel)}
.cmp-lbl{font-family:var(--mono);font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--t3);margin-bottom:1.1rem}
.cmp-new .cmp-lbl{color:var(--v2)}
.cmp-li{font-size:14.5px;color:var(--t2);padding:.7rem 0;border-bottom:1px solid var(--line);display:flex;align-items:flex-start;gap:11px}
.cmp-li:last-child{border-bottom:none}
.cmp-li::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--t4);flex-shrink:0;margin-top:7px}
.cmp-new .cmp-li{color:var(--tx)}.cmp-new .cmp-li::before{background:var(--v)}

/* pricing */
.pricing{display:grid;grid-template-columns:1fr 1fr;gap:1.1rem;max-width:860px;margin:3rem auto 0}
.plan{border-radius:20px;padding:clamp(1.8rem,3vw,2.5rem);position:relative}
.plan-plain{border:1px solid var(--line);background:var(--panel)}
.plan-pop{position:absolute;top:1.4rem;right:1.4rem;font-family:var(--mono);font-size:9px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#fff;background:var(--v);border-radius:100px;padding:4px 11px}
.plan-lab{font-family:var(--mono);font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--t2);margin-bottom:1.2rem}
.plan-max .plan-lab{color:var(--v2)}
.plan-price{font-family:var(--display);font-size:46px;font-weight:800;color:#fff;letter-spacing:-1.5px;line-height:1;display:flex;align-items:baseline;gap:3px}
.plan-price sub{font-family:var(--sans);font-size:14px;font-weight:400;color:var(--t2)}
.plan-tag{font-size:13px;color:var(--t2);line-height:1.55;padding:1.1rem 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:1.3rem 0}
.plan-features{list-style:none;margin-bottom:1.8rem}
.plan-features li{font-size:13.5px;color:var(--t2);padding:.6rem 0;display:flex;align-items:center;gap:11px}
.plan-hi{color:var(--tx)!important;font-weight:500}
.pfc{width:18px;height:18px;border-radius:5px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.pfc svg{width:10px;height:10px;fill:none;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.pfc-d{background:rgba(255,255,255,.06);border:1px solid var(--line2)}.pfc-d svg{stroke:var(--t2)}
.pfc-v{background:var(--vsoft);border:1px solid var(--vline)}.pfc-v svg{stroke:var(--v2)}
.plan-btn{width:100%;padding:13px;border-radius:999px;font-family:var(--display);font-size:14.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;text-align:center;border:none;transition:background .15s,border-color .15s,color .15s}
.plan-btn-sec{background:transparent;border:1px solid var(--line2);color:var(--tx)}.plan-btn-sec:hover{border-color:var(--v)}
.plan-btn-pri{background:var(--v);color:#fff;box-shadow:0 6px 22px rgba(139,92,246,.3)}.plan-btn-pri:hover{background:var(--vdim)}
.price-note{text-align:center;margin-top:1.8rem;font-size:13px;color:var(--t3)}

/* faq */
.faq-wrap{max-width:800px;margin:2.6rem auto 0}
.qa{border-top:1px solid var(--line)}
.qa:last-child{border-bottom:1px solid var(--line)}
.qa-q{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1.4rem 0;cursor:pointer;font-family:var(--display);font-size:17px;font-weight:700;color:var(--tx);user-select:none}
.qa-q svg{width:18px;height:18px;stroke:var(--t3);fill:none;stroke-width:2;flex-shrink:0;transition:transform .25s}
.qa.open .qa-q svg{transform:rotate(45deg);stroke:var(--v2)}
.qa-a{overflow:hidden;max-height:0;transition:max-height .3s ease,padding .3s ease}
.qa.open .qa-a{max-height:340px;padding-bottom:1.4rem}
.qa-a p{font-size:14.5px;color:var(--t2);line-height:1.65;max-width:74ch}

/* final */
.final{position:relative;overflow:hidden;text-align:center;padding:clamp(4.5rem,9vw,7rem) 0}
.final-bg{position:absolute;inset:0;z-index:0;pointer-events:none}
.final-bg::before{content:none}
.final .wrap{position:relative;z-index:1}
.final h2{font-family:var(--display);font-size:clamp(2rem,4.2vw,3.2rem);font-weight:800;letter-spacing:-1.2px;color:#fff;max-width:20ch;margin:0 auto;line-height:1.05}
.final h2 em{font-style:normal;color:inherit}
.final p{font-size:16.5px;color:var(--t2);max-width:50ch;margin:1.3rem auto 2.1rem;line-height:1.55}
.final-login{margin-top:1.4rem;font-size:13.5px;color:var(--t3)}.final-login a span{color:var(--v2)}

/* footer */
footer{border-top:1px solid var(--line);padding:2.4rem 0}
footer .wrap{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}
.foot-logo{font-family:var(--display);font-size:17px;font-weight:800;color:var(--t2)}.foot-logo b{color:var(--vline)}
.foot-links{display:flex;gap:1.6rem}.foot-links a{font-size:13px;color:var(--t3);transition:color .15s}.foot-links a:hover{color:var(--t2)}
.foot-mail{font-family:var(--mono);font-size:12px;color:var(--t3)}

@media(max-width:900px){
  .nav-links{display:none}
  .app-grid{grid-template-columns:1fr}.app-main{border-right:none;border-bottom:1px solid var(--line)}
  .statsep{display:none}
  .stages{grid-template-columns:1fr}
  .feat,.feat.alt .feat-txt{grid-template-columns:1fr}.feat{gap:2rem}.feat.alt .feat-txt{order:0}
  .combo{grid-template-columns:1fr}.phone{max-width:250px;margin:0 auto}
  .det-grid{grid-template-columns:1fr}
  .cmp{grid-template-columns:1fr}
  .pricing{grid-template-columns:1fr}
}
@media(max-width:560px){
  .hero-cta{flex-direction:column;align-items:stretch;width:100%;max-width:340px}
  .hero-cta .btn,.hero-cta .btn-ghost{width:100%}
  .kpis{grid-template-columns:1fr 1fr}
  footer .wrap{flex-direction:column;text-align:center}
}

/* === INTRO cinematique (ouverture, esprit Equanime) === */
#intro{position:fixed;inset:0;z-index:2000;pointer-events:none;overflow:hidden}
#intro .rideau{position:absolute;inset:0;background:#050505;animation:in-rideau 2.6s ease-in-out both}
#intro .rideau::after{content:'';position:absolute;inset:0;opacity:0;animation:in-ciel .8s ease-out both;background:radial-gradient(74% 42% at 50% 116%,rgba(139,92,246,.55) 0%,rgba(76,33,160,.26) 46%,rgba(5,5,5,0) 78%),#050505}
#intro .logo-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;animation:in-logo 2.6s cubic-bezier(.4,0,.2,1) both}
#intro .logo-in svg{width:120px;height:120px;overflow:visible;filter:drop-shadow(0 0 2px rgba(179,157,251,.9)) drop-shadow(0 0 8px rgba(139,92,246,.9)) drop-shadow(0 0 22px rgba(139,92,246,.75));animation:in-lueur 2.6s ease both}
#intro .c-mark{fill:none;stroke:#b39dfb;stroke-width:9;stroke-linecap:round;stroke-dasharray:100 100;animation:in-trace 2.6s cubic-bezier(.5,0,.3,1) both}
#intro .nom-in{font-family:var(--display);font-size:22px;font-weight:800;letter-spacing:.34em;padding-left:.34em;color:#fff;animation:in-nom 2.6s cubic-bezier(.2,.8,.2,1) both}
#intro .onde{position:absolute;left:50%;top:50%;width:600px;height:600px;margin:-300px 0 0 -300px;border-radius:50%;background:radial-gradient(closest-side,rgba(179,157,251,.55) 0%,rgba(139,92,246,.28) 45%,rgba(139,92,246,0) 75%);filter:blur(50px);mix-blend-mode:screen;animation:in-onde 2.6s both}
@keyframes in-ciel{from{opacity:0}to{opacity:1}}
@keyframes in-rideau{0%,70%{opacity:1}90%,100%{opacity:0;visibility:hidden}}
@keyframes in-logo{0%,70%{opacity:1;transform:none}84%,100%{opacity:0;transform:scale(.92)}}
@keyframes in-lueur{0%,38%{filter:drop-shadow(0 0 2px rgba(179,157,251,.9)) drop-shadow(0 0 8px rgba(139,92,246,.9)) drop-shadow(0 0 22px rgba(139,92,246,.75))}52%,100%{filter:drop-shadow(0 0 1px rgba(179,157,251,.35)) drop-shadow(0 0 5px rgba(139,92,246,.3)) drop-shadow(0 0 20px rgba(139,92,246,.4))}}
@keyframes in-trace{0%,6%{stroke-dashoffset:100}40%,100%{stroke-dashoffset:0}}
@keyframes in-nom{0%,46%{opacity:0;transform:translateY(10px);letter-spacing:.6em}62%,100%{opacity:1;transform:none;letter-spacing:.34em}}
@keyframes in-onde{0%,38%{opacity:0;transform:translateY(0) scale(.5)}48%{opacity:.5;transform:translateY(0) scale(.75);animation-timing-function:cubic-bezier(.5,0,.9,.6)}70%{opacity:.6;transform:translateY(calc(50vh - 70px)) scale(.7);animation-timing-function:cubic-bezier(.15,.6,.3,1)}90%{opacity:.5;transform:translateY(calc(50vh - 45px)) scaleX(3.2) scaleY(1.1)}100%{opacity:0;transform:translateY(calc(50vh - 36px)) scaleX(3.6) scaleY(1.2)}}
#intro.done{display:none}
@media(prefers-reduced-motion:reduce){#intro{display:none}}
`

const ARW = '<svg class="arw" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h13M12 6l6 6-6 6" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const DETECTORS = [
  { name: 'Revenge sizing', icon: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>', desc: "La taille de position grimpe juste après une perte. Caldra compare chaque entrée aux précédentes.", lv: 2 },
  { name: 'Re-entrée immédiate', icon: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.4"/>', desc: "Reprendre un trade quelques secondes après la sortie. L'impulsion, pas l'analyse.", lv: 1 },
  { name: 'Série de pertes', icon: '<line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="7.8" y2="7.8"/><line x1="16.2" y1="16.2" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/>', desc: "Pertes consécutives au-delà de ton seuil, le point où l'émotion prend la main.", lv: 2 },
  { name: 'Alerte drawdown', icon: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', desc: "Perte du jour qui approche ou dépasse ta limite. Préventive à 80 %, stop à 100 %.", lv: 3 },
  { name: 'Hors session', icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', desc: "Entrée en dehors de tes horaires. Fatigue, ennui ou opportunisme.", lv: 1 },
  { name: 'Suractivité', icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', desc: "Nombre de trades qui dépasse ta limite de session. Plus tu forces, plus ça dérape.", lv: 2 },
  { name: 'Trade pendant news', icon: '<path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/>', desc: "Entrée à ±10 min d'un événement macro à fort impact. Caldra croise le calendrier éco.", lv: 2 },
  { name: 'Stop non respecté', icon: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>', desc: "Perte réalisée au-delà de ton risque par trade. Le stop n'a pas tenu.", lv: 2 },
  { name: 'Acharnement directionnel', icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', desc: "Reprendre le même actif, même sens, après deux pertes d'affilée sur ce setup.", lv: 3 },
]

function lvMeta(lv) {
  if (lv === 1) return { cls: 'b1', txt: 'L1' }
  if (lv === 2) return { cls: 'b2', txt: 'L2' }
  return { cls: 'b3', txt: 'L3' }
}

const DET_HTML = DETECTORS.map(d => {
  const m = lvMeta(d.lv)
  return `<div class="det liner">
    <div class="det-top">
      <div class="det-ic"><svg viewBox="0 0 24 24">${d.icon}</svg></div>
      <span class="det-lv ${m.cls}">${m.txt}</span>
    </div>
    <div class="det-h">${d.name}</div>
    <div class="det-d">${d.desc}</div>
  </div>`
}).join('')

const HTML = `
<div id="intro" aria-hidden="true">
  <div class="rideau"></div>
  <div class="logo-in">
    <svg viewBox="0 0 100 100"><path class="c-mark" pathLength="100" d="M71.9 76 A34 34 0 1 1 71.9 24" /></svg>
    <span class="nom-in">CALDRA</span>
  </div>
  <div class="onde"></div>
</div>

<div class="banner">
  <span class="dot"></span>
  <span><b>Phase de test</b> — accès gratuit, sans carte bancaire</span>
</div>

<nav id="nav">
  <div class="wrap">
    <a href="#" class="logo">Cald<b>ra</b></a>
    <div class="nav-links">
      <a href="#fonctionnement">Fonctionnement</a>
      <a href="#detecteurs">Détecteurs</a>
      <a href="#tarifs">Tarifs</a>
      <a href="#faq">FAQ</a>
    </div>
    <div class="nav-right">
      <a href="/login" class="nav-login">Connexion</a>
      <a href="/signup" class="btn sm">Tester gratuitement ${ARW}</a>
    </div>
  </div>
</nav>

<!-- HERO -->
<header class="hero">
  <div class="hero-bg"></div>
  <div class="wrap">
    <h1>Caldra t'arrête <em>pendant</em> le trade, pas le lendemain.</h1>
    <p class="hero-sub">Un journal te montre tes erreurs une fois la session finie. Caldra analyse ton comportement en direct et t'alerte au moment où tu dérailles : revenge sizing, re-entrée impulsive, overtrading, drawdown.</p>
    <div class="hero-cta">
      <a href="/signup" class="btn lg">Tester gratuitement ${ARW}</a>
      <a href="/login" class="btn-ghost lg">J'ai déjà un compte</a>
    </div>
    <div class="hero-note">
      <span><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>Accès testeur gratuit</span>
      <span><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>Sans carte bancaire</span>
      <span><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>Connexion en lecture seule</span>
    </div>

    <div class="shot-wrap" data-reveal>
      <div class="app">
        <div class="app-bar">
          <span class="nm">Caldra — Session</span>
          <span class="acct">BTCUSD · compte démo</span>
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
                <tr><td>11:42</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td>44 820</td><td>—</td><td style="text-align:right;color:var(--t3)">ouvert</td></tr>
                <tr><td>11:38</td><td class="sym">BTCUSD</td><td><span class="dir s">Short</span></td><td>44 905</td><td>44 870</td><td style="text-align:right">+35,00</td></tr>
                <tr><td>11:21</td><td class="sym">BTCUSD</td><td><span class="dir l">Long</span></td><td>44 710</td><td>44 668</td><td style="text-align:right">−42,00</td></tr>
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
  </div>
</header>

<!-- STATS BAR -->
<section class="wrap" data-reveal>
  <div class="statsbar">
    <div class="statb"><div class="n">23</div><div class="l">Détecteurs comportementaux</div></div>
    <div class="statsep"></div>
    <div class="statb"><div class="n"><em>&lt;</em>1s</div><div class="l">Temps de détection</div></div>
    <div class="statsep"></div>
    <div class="statb"><div class="n"><em>∞</em></div><div class="l">Historique illimité</div></div>
    <div class="statsep"></div>
    <div class="statb"><div class="n">100<em>%</em></div><div class="l">Lecture seule</div></div>
  </div>
  <div class="logos">
    <span class="logos-lbl">S'intègre à</span>
    <span class="logo-item"><span class="d"></span>cTrader</span>
    <span class="logo-item"><span class="d"></span>MetaTrader 5</span>
    <span class="logo-item"><span class="d"></span>Interactive Brokers</span>
    <span class="logo-item soon"><span class="d"></span>+ d'autres à venir</span>
  </div>
</section>

<!-- STAGES -->
<section class="sec bt wrap" id="fonctionnement" data-reveal>
  <div class="center"><div class="tag">Comment ça marche</div><div class="h2">Trois étapes. <em>Zéro saisie.</em></div></div>
  <div class="stages">
    <div class="stage liner">
      <div class="stage-n">01</div>
      <div class="stage-h">Connecte ta plateforme</div>
      <div class="stage-d">Connexion directe en lecture seule. Tes trades remontent automatiquement, rien à saisir à la main.</div>
    </div>
    <div class="stage liner">
      <div class="stage-n">02</div>
      <div class="stage-h">Fixe tes règles</div>
      <div class="stage-d">Horaires de session, risque par trade, drawdown max. Tes standards, pas des valeurs génériques.</div>
    </div>
    <div class="stage liner">
      <div class="stage-n">03</div>
      <div class="stage-h">Trade, Caldra veille</div>
      <div class="stage-d">Dès qu'un pattern dangereux apparaît, tu reçois une alerte push + desktop en moins d'une seconde.</div>
    </div>
  </div>
</section>

<!-- FEATURE 1 -->
<section class="sec bt wrap" data-reveal>
  <div class="feat">
    <div class="feat-txt">
      <div class="tag">Le vrai différenciateur</div>
      <div class="h2">L'alerte arrive <em>pendant</em> que la position est ouverte.</div>
      <p class="lead">Au moment où tu augmentes ta taille après une perte, la notification tombe sur ton téléphone et sur ton écran. Tu peux encore corriger, c'est là que ça compte.</p>
      <a href="/signup" class="btn">Tester gratuitement ${ARW}</a>
    </div>
    <div class="combo">
      <div class="app">
        <div class="app-bar"><span class="nm">Caldra — Session</span><span class="live"><i></i>en direct</span></div>
        <div style="padding:18px">
          <div class="alert fresh" style="margin:0;border-radius:10px;border:1px solid var(--vline)">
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

<!-- FEATURE 2 : detectors -->
<section class="sec bt wrap" id="detecteurs" data-reveal>
  <div class="tag">Ce qu'on détecte</div>
  <div class="h2">Ce sont <em>tes</em> règles qui sont surveillées.</div>
  <p class="lead">Horaires, risque par trade, pertes consécutives, drawdown. Tu fixes tes seuils, Caldra veille dessus et les durcit automatiquement en mode prop firm. Voici les détecteurs les plus parlants.</p>
  <div class="det-grid">${DET_HTML}</div>
  <p class="det-more">+ 14 autres : sizing d'euphorie, désespoir de fin de session, cadence qui s'emballe, sur-exposition, objectif du jour dépassé, tu coupes tes gains et laisses courir tes pertes… <strong>Vingt-trois détecteurs comportementaux en tout.</strong></p>
</section>

<!-- FEATURE 3 : journal -->
<section class="sec bt wrap" data-reveal>
  <div class="feat alt">
    <div class="feat-txt">
      <div class="tag">Journal automatique</div>
      <div class="h2">Le journal se remplit <em>tout seul.</em></div>
      <p class="lead">Tes trades remontent directement de ta plateforme. Win rate, profit factor, courbe de capital, performance par actif : les statistiques d'un journal complet, sans jamais tenir de tableur.</p>
      <div class="feat-list">
        <div class="feat-li"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>Win rate, profit factor, expectancy, R moyen</div>
        <div class="feat-li"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>Courbe de capital, perf par symbole, jour et heure</div>
        <div class="feat-li"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>Débriefs IA : jour, semaine, mois</div>
      </div>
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
          <line x1="0" y1="90" x2="520" y2="90" stroke="#1b1b2e"/>
          <line x1="0" y1="50" x2="520" y2="50" stroke="#1b1b2e"/>
          <polyline points="0,96 70,82 140,88 210,64 280,70 350,46 420,34 520,20" fill="none" stroke="#3ecf8e" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
        </svg>
      </div>
    </div>
  </div>
</section>

<!-- COMPARE -->
<section class="sec bt wrap center" data-reveal>
  <div class="tag">Journal classique vs Caldra</div>
  <div class="h2">Le journal regarde en arrière. Caldra veille <em>pendant.</em></div>
  <div class="cmp">
    <div class="cmp-col cmp-plain">
      <div class="cmp-lbl">Journal classique</div>
      <div class="cmp-li">Tu relis ta session le soir</div>
      <div class="cmp-li">Tu repères l'erreur une fois le mal fait</div>
      <div class="cmp-li">Aucun garde-fou pendant le trade</div>
      <div class="cmp-li">Le constat tombe trop tard</div>
    </div>
    <div class="cmp-col cmp-new liner">
      <div class="cmp-lbl">Caldra</div>
      <div class="cmp-li">L'analyse tourne pendant la session</div>
      <div class="cmp-li">Tu es prévenu au moment où ça dérape</div>
      <div class="cmp-li">Un signal t'arrête avant les dégâts</div>
      <div class="cmp-li">Tu corriges à chaud, pas le lendemain</div>
    </div>
  </div>
</section>

<!-- PRICING -->
<section class="sec bt wrap center" id="tarifs" data-reveal>
  <div class="tag">Tarifs</div>
  <div class="h2">Gratuit pendant la phase de test.</div>
  <p class="lead">L'accès est libre et sans carte bancaire pendant toute la phase de test. Ces tarifs s'appliqueront au lancement.</p>
  <div class="pricing">
    <div class="plan plan-plain">
      <div class="plan-lab">Pro</div>
      <div class="plan-price">19€<sub>/mois</sub></div>
      <div class="plan-tag">Surveillance comportementale complète. Alertes immédiates dès qu'un pattern dangereux est détecté.</div>
      <ul class="plan-features">
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>14 détecteurs comportementaux</li>
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Dashboard temps réel</li>
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Alertes Discord</li>
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Personnalisation des règles</li>
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Rapport mensuel</li>
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Historique illimité</li>
      </ul>
      <a href="/signup" class="plan-btn plan-btn-sec">Tester gratuitement ${ARW}</a>
    </div>
    <div class="plan plan-max liner">
      <div class="plan-pop">Recommandé</div>
      <div class="plan-lab">Max</div>
      <div class="plan-price">29€<sub>/mois</sub></div>
      <div class="plan-tag">Tout le plan Pro, avec la détection comportementale la plus poussée et un suivi hebdomadaire.</div>
      <ul class="plan-features">
        <li><div class="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div><span style="color:var(--t3)">Tout le plan Pro, plus :</span></li>
        <li class="plan-hi"><div class="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>23 détecteurs comportementaux</li>
        <li class="plan-hi"><div class="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Règles configurables (on/off + seuils)</li>
        <li class="plan-hi"><div class="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Mode prop firm (FTMO, FundedNext…)</li>
        <li class="plan-hi"><div class="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Débriefs IA : jour, semaine, mois</li>
        <li class="plan-hi"><div class="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Alertes Telegram</li>
        <li class="plan-hi"><div class="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Rapport hebdomadaire</li>
      </ul>
      <a href="/signup" class="plan-btn plan-btn-pri">Tester gratuitement ${ARW}</a>
    </div>
  </div>
  <p class="price-note">Gratuit pendant la phase de test · Aucune carte bancaire requise</p>
</section>

<!-- FAQ -->
<section class="sec bt wrap" id="faq" data-reveal>
  <div class="center"><div class="tag">FAQ</div><div class="h2">Questions fréquentes</div></div>
  <div class="faq-wrap">
    <div class="qa">
      <div class="qa-q">Quels brokers sont pris en charge ?<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></div>
      <div class="qa-a"><p>cTrader, MetaTrader 5, Interactive Brokers et Tradovate. La connexion se fait directement depuis ton compte, sans extension ni logiciel à installer.</p></div>
    </div>
    <div class="qa">
      <div class="qa-q">Caldra peut-il passer des ordres sur mon compte ?<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></div>
      <div class="qa-a"><p>Non. La connexion est en lecture seule. Caldra lit tes trades pour les analyser, il ne place, ne modifie et ne ferme jamais une position.</p></div>
    </div>
    <div class="qa">
      <div class="qa-q">Mes identifiants sont-ils en sécurité ?<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></div>
      <div class="qa-a"><p>Pour MetaTrader 5, tu renseignes ton mot de passe investisseur (lecture seule), chiffré en AES-256-GCM avant stockage. Pour cTrader et Interactive Brokers, la connexion passe par leur autorisation officielle : ton mot de passe principal ne transite jamais par Caldra.</p></div>
    </div>
    <div class="qa">
      <div class="qa-q">Qu'est-ce que Caldra fait qu'un journal ne fait pas ?<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></div>
      <div class="qa-a"><p>Il t'alerte pendant la session, au moment où le comportement dérape, pas le soir une fois la perte encaissée. C'est la seule différence qui change une décision.</p></div>
    </div>
  </div>
</section>

<!-- FINAL -->
<section class="final bt">
  <div class="final-bg"></div>
  <div class="wrap">
    <h2>Trade ta prochaine session <em>sous surveillance.</em></h2>
    <p>Branche ton compte en lecture seule et reçois tes alertes dès la première session.</p>
    <a href="/signup" class="btn lg">Tester gratuitement ${ARW}</a>
    <p class="final-login"><a href="/login">Déjà un compte ? <span>Connexion →</span></a></p>
  </div>
</section>

<footer>
  <div class="wrap">
    <a href="#" class="foot-logo">Cald<b>ra</b></a>
    <div class="foot-links"><a href="/mentions-legales">CGU</a><a href="/confidentialite">Confidentialité</a><a href="/support">Support</a></div>
    <span class="foot-mail">contact@getcaldra.com</span>
  </div>
</footer>

<script id="caldra-main-js">
(function(){
  var intro=document.getElementById('intro');
  if(intro){
    var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    var seen=false;try{seen=sessionStorage.getItem('caldra_intro')==='1';}catch(e){}
    if(reduce||seen){intro.classList.add('done');}
    else{try{sessionStorage.setItem('caldra_intro','1');}catch(e){}
      setTimeout(function(){intro.classList.add('done');},2700);}
  }
  try{
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.1});
    document.querySelectorAll('[data-reveal]').forEach(function(el){io.observe(el);});
  }catch(e){document.querySelectorAll('[data-reveal]').forEach(function(el){el.classList.add('in');});}

  document.querySelectorAll('.qa-q').forEach(function(q){
    q.addEventListener('click',function(){q.parentElement.classList.toggle('open');});
  });

  var nav=document.getElementById('nav');
  if(nav){var last=0,tick=false;
    function upd(){var y=window.pageYOffset||document.documentElement.scrollTop||0;
      if(y>last&&y>180){nav.classList.add('hide');}else{nav.classList.remove('hide');}
      last=y<0?0:y;tick=false;}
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
