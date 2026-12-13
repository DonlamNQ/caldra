'use client'

import { useRef, type ReactNode } from 'react'
import { SiteStyle, SiteNav, SiteFooter, useSiteMotion } from './SiteKit'

/* Gabarit des pages légales (mentions, CGU, CGV, confidentialité, cookies) :
   même style que le site public, texte lisible sur une colonne, sommaire des
   autres documents en tête. Aucune police externe : Geist vient de app/layout. */

const LEGAL_CSS = `
.lg{padding:clamp(40px,6vw,72px) 0 clamp(72px,9vw,112px)}
.lg-wrap{max-width:780px}
.lg-k{font-size:13px;font-weight:500;color:var(--violet);letter-spacing:.01em}
.lg-h{margin-top:12px;font-size:clamp(30px,4.4vw,44px);line-height:1.08;font-weight:600;letter-spacing:-.03em;color:#fff;text-wrap:balance}
.lg-up{margin-top:14px;font-size:13.5px;color:var(--steel)}
.lg-intro{margin-top:22px;font-size:17px;line-height:1.6;color:var(--ash);text-wrap:pretty}
.lg-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}
.lg-links a{display:inline-flex;align-items:center;height:32px;padding:0 12px;border:1px solid var(--line-2);border-radius:999px;font-size:13px;color:var(--ash);transition:color .2s,border-color .2s}
.lg-links a:hover{color:#fff;border-color:var(--line-3)}
.lg-links a[aria-current="page"]{color:#fff;border-color:#fff}
.lg-body{margin-top:40px;border-top:1px solid var(--line);padding-top:8px}
.lg-body h2{margin-top:40px;font-size:20px;line-height:1.3;font-weight:600;letter-spacing:-.015em;color:#fff}
.lg-body h3{margin-top:24px;font-size:16px;font-weight:600;color:var(--bone)}
.lg-body p,.lg-body li{font-size:15.5px;line-height:1.7;color:var(--ash);text-wrap:pretty}
.lg-body p{margin-top:12px}
.lg-body ul,.lg-body ol{margin-top:12px;display:grid;gap:8px}
.lg-body ul li{position:relative;padding-left:20px}
.lg-body ul li::before{content:'';position:absolute;left:4px;top:.72em;width:5px;height:5px;border-radius:50%;background:var(--violet)}
.lg-body ol{counter-reset:n}
.lg-body ol li{position:relative;padding-left:28px;counter-increment:n}
.lg-body ol li::before{content:counter(n) '.';position:absolute;left:0;color:var(--steel)}
.lg-body strong,.lg-body b{color:var(--bone);font-weight:500}
.lg-body a{color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-3)}
.lg-body a:hover{text-decoration-color:#fff}
.lg-box{margin-top:18px;padding:20px 22px;border:1px solid var(--line-2);border-radius:14px;background:var(--card)}
.lg-box p:first-child{margin-top:0}
.lg-box.warn{border-color:rgba(153,132,216,.4)}
.lg-table{margin-top:16px;width:100%;border-collapse:collapse;font-size:14px}
.lg-table th,.lg-table td{padding:11px 12px 11px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;color:var(--ash);line-height:1.55}
.lg-table th{font-weight:500;color:var(--bone);font-size:13px}
.lg-table td:first-child{color:var(--bone)}
.lg-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.lg-form{margin-top:16px;padding:22px;border:1px dashed var(--line-3);border-radius:14px;background:var(--card)}
.lg-form p{margin-top:10px}
.lg-form p:first-child{margin-top:0}
@media (max-width:640px){.lg-table{font-size:13px}.lg-body p,.lg-body li{font-size:15px}}
`

export const LEGAL_PAGES = [
  { href: '/mentions-legales', label: 'Mentions légales' },
  { href: '/cgu', label: 'CGU' },
  { href: '/cgv', label: 'CGV' },
  { href: '/confidentialite', label: 'Confidentialité' },
  { href: '/cookies', label: 'Cookies' },
] as const

export function LegalShell({ current, kicker, title, updated, intro, children }: {
  current?: (typeof LEGAL_PAGES)[number]['href']
  kicker: string
  title: string
  updated: string
  intro?: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useSiteMotion(ref)
  return (
    <div className="st" ref={ref}>
      <SiteStyle />
      <style dangerouslySetInnerHTML={{ __html: LEGAL_CSS }} />
      <SiteNav />
      <main className="lg">
        <div className="wrap lg-wrap">
          <p className="lg-k">{kicker}</p>
          <h1 className="lg-h">{title}</h1>
          <p className="lg-up">Dernière mise à jour : {updated}</p>
          {intro && <p className="lg-intro">{intro}</p>}
          <nav className="lg-links" aria-label="Documents légaux">
            {LEGAL_PAGES.map(p => (
              <a key={p.href} href={p.href} aria-current={p.href === current ? 'page' : undefined}>{p.label}</a>
            ))}
          </nav>
          <div className="lg-body">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
