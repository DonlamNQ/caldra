'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

// ── Coque commune des pages de connexion de plateforme (/connect/*) ─────────────
// Même langage que l'onboarding et le dashboard : noir, Geist, cartes #0c0d10,
// boutons blancs, violet réservé aux données et au focus, aucune police monospace.

export const C = {
  v: '#9984d8',
  sf: '#0c0d10', sf2: '#15161a',
  b: 'rgba(255,255,255,.08)', b2: 'rgba(255,255,255,.13)', b3: 'rgba(255,255,255,.24)',
  tm: 'rgba(255,255,255,.86)', td: 'rgba(255,255,255,.58)', te: 'rgba(255,255,255,.40)',
  g: '#3fcb7f', danger: '#ef6f5e',
}
const SANS = "var(--font-geist-sans), 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif"

export const P = {
  back: 'M14.5 6l-6 6 6 6',
  chev: 'M9.5 6l6 6-6 6',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5z',
  lock: 'M6.5 10.5h11v9h-11zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5',
  power: 'M12 3.5v7M7.2 6.2a7 7 0 1 0 9.6 0',
}
export const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>

// Ouverte depuis la dernière étape de l'onboarding (from=onboarding) : Retour y ramène,
// sinon Retour mène aux Intégrations du dashboard.
const BACK_ONBOARDING = '/onboarding?step=platform'
const BACK_DASHBOARD = '/dashboard?tab=integrations'

export function ConnectShell({ logo, kicker, title, sub, children }: {
  logo: string; kicker: string; title: string; sub: ReactNode; children: ReactNode
}) {
  const [backHref, setBackHref] = useState(BACK_DASHBOARD)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('from') === 'onboarding') setBackHref(BACK_ONBOARDING)
  }, [])
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <main className="cn">
        <header className="cn-top">
          <a className="cn-back" href={backHref}><Ico d={P.back} />Retour</a>
          <div className="cn-logo"><b>CALDRA</b><span>SESSION</span></div>
          <div />
        </header>
        <div className="cn-main">
          <div className="cn-col">
            <div className="cn-hero">
              <span className="cn-lg">{logo}</span>
              <span className="cn-kick">{kicker}</span>
            </div>
            <h1>{title}</h1>
            <p className="cn-sub">{sub}</p>
            {children}
          </div>
        </div>
      </main>
    </>
  )
}

// Trois garanties affichées sous le formulaire.
export function Trust({ items }: { items: { icon: string; title: string; text: string }[] }) {
  return (
    <div className="cn-trust">
      {items.map(it => (
        <div key={it.title}><Ico d={it.icon} /><b>{it.title}</b><span>{it.text}</span></div>
      ))}
    </div>
  )
}

const EASE = 'cubic-bezier(.2,.8,.2,1)'
const css = `
  html,body{background:#000;margin:0}
  .cn,.cn *,.cn *::before,.cn *::after{box-sizing:border-box}
  .cn{position:relative;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:#000;color:#fff;font-family:${SANS};-webkit-font-smoothing:antialiased}
  .cn::before{content:'';position:fixed;inset:0;pointer-events:none;background:radial-gradient(60% 40% at 50% -6%,rgba(255,255,255,.07),transparent 70%)}
  .cn svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

  .cn-top{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:60px;padding:0 18px;background:rgba(0,0,0,.8);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid ${C.b}}
  .cn-back{justify-self:start;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px 0 10px;border-radius:10px;border:1px solid ${C.b};color:${C.td};text-decoration:none;font-size:13.5px;transition:color .15s,border-color .15s,background .15s}
  .cn-back:hover{color:#fff;border-color:${C.b3};background:${C.sf2}}
  .cn-back svg{width:16px;height:16px}
  .cn-logo{display:flex;align-items:baseline;gap:9px}
  .cn-logo b{font-size:13px;letter-spacing:8px;font-weight:600;color:#fff}
  .cn-logo span{font-size:7px;letter-spacing:3px;color:${C.v};font-weight:600}

  .cn-main{position:relative;flex:1;display:flex;justify-content:center;padding:clamp(28px,7vh,72px) 20px 56px}
  .cn-col{width:100%;max-width:520px;animation:cnIn .45s ${EASE} both}
  @keyframes cnIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  .cn-hero{display:flex;align-items:center;gap:14px;margin-bottom:18px}
  .cn-lg{flex-shrink:0;width:48px;height:48px;border-radius:13px;border:1px solid ${C.b2};background:${C.sf2};display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;letter-spacing:.03em;color:${C.tm}}
  .cn-kick{font-size:13px;color:${C.te}}
  .cn h1{margin:0;font-size:29px;line-height:1.16;letter-spacing:-.022em;font-weight:600}
  .cn-sub{margin:12px 0 0;font-size:15px;line-height:1.55;color:${C.td}}
  .cn-sub b{color:#fff;font-weight:500}

  .cn-card{margin-top:24px;padding:22px;border:1px solid ${C.b};border-radius:16px;background:${C.sf}}
  .cn-card+.cn-card{margin-top:12px}
  .cn-card-h{margin:0 0 14px;font-size:13px;font-weight:500;color:${C.te}}
  .cn-field{display:flex;flex-direction:column;gap:7px}
  .cn-field+.cn-field{margin-top:18px}
  .cn-field label{font-size:13.5px;font-weight:500;color:#fff}
  .cn-field small{font-size:12.5px;line-height:1.5;color:${C.te}}
  .cn-field small b{color:${C.tm};font-weight:500}
  .cn-in-wrap{position:relative}
  .cn-input{width:100%;height:46px;padding:0 14px;border-radius:11px;border:1px solid ${C.b2};background:#000;color:#fff;font:inherit;font-size:15px;outline:none;transition:border-color .15s,box-shadow .15s}
  .cn-input::placeholder{color:${C.te}}
  .cn-input:focus{border-color:${C.v};box-shadow:0 0 0 3px rgba(153,132,216,.18)}
  .cn-input.pw{padding-right:92px}
  .cn-eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);height:34px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:${C.td};font:inherit;font-size:12.5px;cursor:pointer}
  .cn-eye:hover{color:#fff;background:${C.sf2}}

  .cn-help{margin-top:12px;border:1px solid ${C.b};border-radius:12px;background:#000}
  .cn-help+.cn-help{margin-top:8px}
  .cn-help summary{list-style:none;display:flex;align-items:center;gap:10px;padding:12px 14px;font-size:13.5px;color:${C.tm};cursor:pointer;border-radius:12px}
  .cn-help summary::-webkit-details-marker{display:none}
  .cn-help summary:hover{color:#fff}
  .cn-help summary svg{width:14px;height:14px;margin-left:auto;color:${C.te};transition:transform .2s}
  .cn-help[open] summary svg{transform:rotate(90deg)}
  .cn-help-b{padding:0 14px 14px;font-size:13px;line-height:1.6;color:${C.td}}
  .cn-help-b p{margin:0}
  .cn-help-b ul{margin:8px 0 0;padding-left:18px}
  .cn-help-b li+li{margin-top:4px}

  .cn-steps{list-style:none;margin:0;padding:0;counter-reset:s;display:flex;flex-direction:column;gap:12px}
  .cn-steps li{display:flex;gap:12px;font-size:13.5px;line-height:1.5;color:${C.tm}}
  .cn-steps li::before{counter-increment:s;content:counter(s);flex-shrink:0;width:24px;height:24px;border-radius:7px;border:1px solid ${C.b2};display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;color:${C.td}}
  .cn-steps b{color:#fff;font-weight:500}

  .cn-err{margin:18px 0 0;padding:11px 14px;border-radius:11px;border:1px solid rgba(239,111,94,.35);background:rgba(239,111,94,.08);color:${C.danger};font-size:13.5px;line-height:1.5}
  .cn-btn{width:100%;height:50px;margin-top:20px;border:0;border-radius:13px;background:#fff;color:#000;font:inherit;font-size:15px;font-weight:600;cursor:pointer;transition:opacity .15s,transform .15s}
  .cn-btn:hover{opacity:.9}
  .cn-btn:active{transform:scale(.99)}
  .cn-btn:disabled{opacity:.5;cursor:default;transform:none}
  .cn-btn:focus-visible,.cn-back:focus-visible,.cn-eye:focus-visible,.cn-help summary:focus-visible{outline:2px solid ${C.v};outline-offset:2px}

  .cn-trust{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
  .cn-trust>div{padding:14px;border:1px solid ${C.b};border-radius:14px;background:${C.sf}}
  .cn-trust svg{width:18px;height:18px;color:#fff;stroke-width:1.7}
  .cn-trust b{display:block;margin-top:10px;font-size:13.5px;font-weight:500}
  .cn-trust span{display:block;margin-top:3px;font-size:12.5px;line-height:1.45;color:${C.td}}

  @media (max-width:640px){
    .cn-top{height:56px;padding:0 14px}
    .cn-main{padding:22px 16px 40px}
    .cn h1{font-size:24px}
    .cn-card{padding:18px}
    .cn-trust{grid-template-columns:1fr}
    .cn-trust>div{display:grid;grid-template-columns:18px 1fr;column-gap:12px;align-items:start}
    .cn-trust b{margin-top:0}
    .cn-trust span{grid-column:2}
  }
  @media (prefers-reduced-motion:reduce){.cn *{animation:none!important;transition:none!important}}
`
