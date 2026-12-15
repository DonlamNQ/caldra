'use client'

import { useRef, type ReactNode } from 'react'
import { SiteStyle, SiteNav, SiteFooter, FinalCta, useSiteMotion } from './SiteKit'

/* Gabarit des pages de contenu publiques (guides, outils, plateformes) : même
   style que le site, fil d'Ariane, titre, texte sur une colonne lisible, appel
   final et pied de page. Les pages restent des composants serveur (métadonnées,
   données structurées) et passent leur contenu en enfants. */

const CONTENT_CSS = `
.ct{padding:clamp(32px,5vw,60px) 0 clamp(56px,7vw,88px)}
.ct-wrap{max-width:760px}
.ct-wrap.wide{max-width:1040px}
.ct-crumbs ol{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none;font-size:13px;color:var(--steel)}
.ct-crumbs li+li::before{content:'/';margin-right:6px;color:var(--line-3)}
.ct-crumbs a{color:var(--ash);transition:color .2s}
.ct-crumbs a:hover{color:#fff}
.ct-h{margin-top:22px;font-size:clamp(32px,4.8vw,50px);line-height:1.06;font-weight:600;letter-spacing:-.032em;color:#fff;text-wrap:balance}
.ct-meta{margin-top:14px;font-size:13.5px;color:var(--steel)}
.ct-wrap.wide .ct-intro{max-width:760px}
.ct-intro{margin-top:20px;font-size:18px;line-height:1.6;color:var(--ash);text-wrap:pretty}
.ct-body{margin-top:36px}
.ct-body>:first-child{margin-top:0}
.ct-body h2{margin-top:52px;font-size:clamp(22px,2.6vw,26px);line-height:1.25;font-weight:600;letter-spacing:-.02em;color:#fff;text-wrap:balance}
.ct-body h3{margin-top:30px;font-size:17px;line-height:1.35;font-weight:600;color:var(--bone)}
.ct-body p,.ct-body li{font-size:16.5px;line-height:1.75;color:var(--ash);text-wrap:pretty}
.ct-body p{margin-top:14px}
.ct-body ul,.ct-body ol{margin-top:14px;display:grid;gap:10px;padding:0;list-style:none}
.ct-body ul li{position:relative;padding-left:22px}
.ct-body ul li::before{content:'';position:absolute;left:5px;top:.74em;width:5px;height:5px;border-radius:50%;background:var(--violet)}
.ct-body ol{counter-reset:n}
.ct-body ol li{position:relative;padding-left:32px;counter-increment:n}
.ct-body ol li::before{content:counter(n);position:absolute;left:0;top:.2em;width:22px;height:22px;border:1px solid var(--line-2);border-radius:50%;font-size:12px;line-height:20px;text-align:center;color:var(--bone)}
.ct-body strong,.ct-body b{color:var(--bone);font-weight:500}
.ct-body a:not(.btn):not(.ct-card){color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3)}
.ct-body a:not(.btn):not(.ct-card):hover{text-decoration-color:#fff}
.ct-box{margin-top:22px;padding:20px 22px;border:1px solid var(--line-2);border-radius:14px;background:var(--card)}
.ct-box>:first-child{margin-top:0}
.ct-box h3{margin-top:0}
.ct-table{margin-top:18px;width:100%;border-collapse:collapse;font-size:15px;font-variant-numeric:tabular-nums}
.ct-table th,.ct-table td{padding:12px 14px 12px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;color:var(--ash);line-height:1.5}
.ct-table th{font-size:13px;font-weight:500;color:var(--steel)}
.ct-table td.n,.ct-table th.n{text-align:right;padding:12px 0 12px 16px;white-space:nowrap}
.ct-table td.n{color:#fff}
.ct-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.ct-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px;margin-top:8px}
.ct-cards.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.ct-card{display:flex;flex-direction:column;gap:10px;padding:22px;border:1px solid var(--line);border-radius:16px;background:var(--card);transition:border-color .25s,background-color .25s}
.ct-card:hover{border-color:var(--line-3)}
.ct-card h2,.ct-card h3{margin:0;font-size:19px;line-height:1.3;font-weight:600;letter-spacing:-.015em;color:#fff}
.ct-card p{margin:0;font-size:15px;line-height:1.6;color:var(--ash)}
.ct-card .go{margin-top:auto;padding-top:6px;font-size:14px;font-weight:500;color:#fff}
.ct-alert{margin-top:22px;max-width:440px;padding:16px 18px;border:1px solid var(--line-2);border-radius:14px;background:#0c0d10}
.ct-alert-h{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--steel)}
.ct-alert-h b{color:#fff;font-weight:600}
.ct-alert-h time{margin-left:auto}
.ct-lvl{display:inline-flex;align-items:center;height:22px;padding:0 8px;border:1px solid rgba(153,132,216,.55);border-radius:6px;font-size:12px;font-weight:600;color:var(--violet)}
.ct-alert-t{margin-top:10px;font-size:15.5px;font-weight:500;color:#fff}
.ct-alert-m{margin-top:4px;font-size:14.5px;line-height:1.55;color:var(--ash)}
.ct-fig{margin-top:8px;font-size:13px;color:var(--steel)}
.ct-faq{margin-top:18px;border-top:1px solid var(--line)}
.ct-faq details{border-bottom:1px solid var(--line)}
.ct-faq summary{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;cursor:pointer;list-style:none;font-size:16.5px;font-weight:500;color:#fff}
.ct-faq summary::-webkit-details-marker{display:none}
.ct-faq summary::after{content:'+';flex:none;font-size:20px;font-weight:400;color:var(--steel)}
.ct-faq details[open] summary::after{content:'−'}
.ct-faq details p{margin:0 0 18px}
.ct-cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}
@media (max-width:640px){.ct-cards.two{grid-template-columns:1fr}.ct-body p,.ct-body li{font-size:16px}.ct-intro{font-size:17px}.ct-table{font-size:14px}}
`

export type Crumb = { href?: string; label: string }

export function ContentShell({ crumbs, title, meta, intro, wide = false, children }: {
  crumbs: Crumb[]
  title: ReactNode
  meta?: ReactNode
  intro?: ReactNode
  wide?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useSiteMotion(ref)
  return (
    <div className="st" ref={ref}>
      <SiteStyle />
      <style dangerouslySetInnerHTML={{ __html: CONTENT_CSS }} />
      <SiteNav />
      <main className="ct" id="contenu">
        <div className={wide ? 'wrap ct-wrap wide' : 'wrap ct-wrap'}>
          <nav className="ct-crumbs" aria-label="Fil d’Ariane">
            <ol>
              {crumbs.map((c, i) => (
                <li key={i}>{c.href ? <a href={c.href}>{c.label}</a> : <span aria-current="page">{c.label}</span>}</li>
              ))}
            </ol>
          </nav>
          <h1 className="ct-h">{title}</h1>
          {meta && <p className="ct-meta">{meta}</p>}
          {intro && <p className="ct-intro">{intro}</p>}
          <div className="ct-body">{children}</div>
        </div>
      </main>
      <FinalCta />
      <SiteFooter />
    </div>
  )
}

/** Données structurées d'une page (JSON-LD), rendues côté serveur. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}
