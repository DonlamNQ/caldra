import type { Metadata } from 'next'
import { SiteStyle, Logo } from '@/components/site/SiteKit'

// Next.js ajoute déjà noindex sur cette page.
export const metadata: Metadata = { title: 'Page introuvable · Caldra' }

// Page 404 au style du site (SiteKit) : une phrase, trois liens.
const CSS = `
.nf{position:relative;display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;overflow:hidden}
.nf-top{position:relative;z-index:1;padding:24px clamp(20px,4vw,40px)}
.nf-body{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px clamp(20px,4vw,40px) 96px;text-align:center}
.nf-code{font-size:15px;font-weight:500;color:var(--ash);font-variant-numeric:tabular-nums}
.nf .h1{max-width:12em}
.nf .lead{max-width:30em}
.nf-links{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:36px}
`

export default function NotFound() {
  return (
    <div className="st">
      <SiteStyle />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="nf night">
        <div className="ngrid" aria-hidden="true" />
        <header className="nf-top"><Logo /></header>
        <main className="nf-body" id="contenu">
          <p className="nf-code">Erreur 404</p>
          <h1 className="h1">Cette page n’existe pas.</h1>
          <p className="lead">L’adresse est peut-être mal saisie, ou la page a changé de place.</p>
          <nav className="nf-links" aria-label="Pages principales">
            <a href="/" className="btn btn-p">Accueil</a>
            <a href="/pricing" className="btn btn-o">Tarifs</a>
            <a href="/support" className="btn btn-o">Support</a>
          </nav>
        </main>
      </div>
    </div>
  )
}
