'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Urbanist:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
:root{
  --bg:#08080d;--bg2:#0b0b12;--panel:#0d0d1a;--panel2:#12121f;
  --line:#1b1b2e;--line2:#272741;
  --tx:#edeef5;--t2:#9aa0b4;--t3:#636a82;--t4:#3f455c;
  --v:#8b5cf6;--v2:#b39dfb;--vdim:#7c3aed;--vsoft:rgba(139,92,246,.1);--vline:rgba(139,92,246,.3);
  --green:#3ecf8e;
  --display:'Urbanist',system-ui,sans-serif;--sans:'Inter',system-ui,sans-serif;--mono:'JetBrains Mono',ui-monospace,monospace;
  --maxw:940px;
}
body{font-family:var(--sans);background:var(--bg);color:var(--tx);min-height:100vh;overflow-x:hidden;line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.wrap{max-width:var(--maxw);margin:0 auto;padding:0 clamp(1.3rem,4vw,2.5rem)}

.banner{display:flex;align-items:center;justify-content:center;gap:9px;min-height:36px;padding:7px 16px;background:var(--bg2);border-bottom:1px solid var(--line);font-size:12.5px;color:var(--t2);text-align:center}
.banner b{color:var(--tx);font-weight:600}
.banner .dot{width:6px;height:6px;border-radius:50%;background:var(--green);flex-shrink:0}

nav{position:sticky;top:0;z-index:100;background:rgba(8,8,13,.82);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;align-items:center;justify-content:space-between;height:64px}
.logo{font-family:var(--display);font-size:22px;font-weight:800;letter-spacing:-.6px;color:#fff}.logo b{color:var(--v2)}
.nav-right{display:flex;align-items:center;gap:18px}
.nav-login{font-family:var(--display);font-size:15px;font-weight:600;color:var(--t2);transition:color .15s}.nav-login:hover{color:var(--tx)}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--v);color:#fff;font-size:14px;font-weight:700;font-family:var(--display);padding:11px 20px;border-radius:999px;border:none;cursor:pointer;transition:background .15s}.btn:hover{background:var(--vdim)}

.tag{display:inline-flex;align-items:center;gap:10px;font-family:var(--mono);font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:var(--t2);margin-bottom:1.3rem}
.tag::before{content:'';width:7px;height:7px;border-radius:2px;background:var(--v)}
.stit{font-family:var(--display);font-size:clamp(1.9rem,4vw,2.8rem);font-weight:800;letter-spacing:-1px;color:#fff;line-height:1.1;margin-bottom:1rem}
.sdesc{font-size:16px;color:var(--t2);line-height:1.65;max-width:54ch;margin-bottom:2.5rem}

.pricing{display:grid;grid-template-columns:1fr 1fr;gap:1.1rem;max-width:860px;margin:0 auto}
.plan{border-radius:18px;padding:clamp(1.7rem,3vw,2.4rem);position:relative;border:1px solid var(--line);background:var(--panel)}
.plan-max{border-color:var(--vline);background:linear-gradient(165deg,rgba(139,92,246,.09),var(--panel) 58%)}
.plan-pop{position:absolute;top:1.3rem;right:1.3rem;font-family:var(--mono);font-size:9px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#fff;background:var(--v);border-radius:100px;padding:4px 11px}
.plan-lab{font-family:var(--mono);font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--t2);margin-bottom:1.2rem}
.plan-max .plan-lab{color:var(--v2)}
.plan-price{font-family:var(--display);font-size:46px;font-weight:800;color:#fff;letter-spacing:-1.5px;line-height:1;display:flex;align-items:baseline;gap:3px}
.plan-price sub{font-size:14px;font-weight:400;color:var(--t2);font-family:var(--sans)}
.plan-tag{font-size:13px;color:var(--t2);line-height:1.55;padding:1.1rem 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:1.3rem 0}
.plan-features{list-style:none;margin-bottom:1.8rem}
.plan-features li{font-size:13.5px;color:var(--t2);padding:.6rem 0;display:flex;align-items:center;gap:11px}
.plan-hi{color:var(--tx)!important;font-weight:500}
.pfc{width:18px;height:18px;border-radius:5px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.pfc svg{width:10px;height:10px;fill:none;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.pfc-d{background:rgba(255,255,255,.06);border:1px solid var(--line2)}.pfc-d svg{stroke:var(--t2)}
.pfc-v{background:var(--vsoft);border:1px solid var(--vline)}.pfc-v svg{stroke:var(--v2)}
.plan-btn{width:100%;padding:13px;border-radius:999px;font-size:14.5px;font-weight:700;font-family:var(--display);cursor:pointer;display:block;text-align:center;border:none;transition:background .15s,border-color .15s,color .15s}
.plan-btn-sec{background:transparent;border:1px solid var(--line2);color:var(--tx)}.plan-btn-sec:hover{border-color:var(--v)}
.plan-btn-pri{background:var(--v);color:#fff;box-shadow:0 6px 22px rgba(139,92,246,.3)}.plan-btn-pri:hover{background:var(--vdim)}
.price-note{text-align:center;margin-top:1.8rem;font-size:13px;color:var(--t3)}

footer{border-top:1px solid var(--line);padding:2.3rem 0;margin-top:4rem}
footer .wrap{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}
.foot-logo{font-size:16px;font-weight:700;color:var(--t2)}.foot-logo b{color:var(--vline)}
.foot-links{display:flex;gap:1.6rem}.foot-links a{font-size:13px;color:var(--t3)}.foot-links a:hover{color:var(--t2)}
.foot-mail{font-family:var(--mono);font-size:12px;color:var(--t3)}
@media(max-width:768px){.pricing{grid-template-columns:1fr}footer .wrap{flex-direction:column;text-align:center}}
`

export default function PricingPage() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  useEffect(() => {
    createClient().auth.getUser()
      .then(({ data }) => setAuthed(!!data.user))
      .catch(() => setAuthed(false))
  }, [])
  const logout = async () => { try { await createClient().auth.signOut() } catch {} ; window.location.href = '/' }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="banner">
        <span className="dot"></span>
        <span><b>Phase de test</b> &mdash; acc&egrave;s gratuit, sans carte bancaire</span>
      </div>

      <nav>
        <div className="wrap">
          <a href="/" className="logo">Cald<b>ra</b></a>
          <div className="nav-right">
            {authed
              ? <button onClick={logout} className="nav-login" style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>Se d&eacute;connecter</button>
              : <>
                  <a href="/login" className="nav-login">Connexion</a>
                  <a href="/signup" className="btn">Tester gratuitement</a>
                </>}
          </div>
        </div>
      </nav>

      <section className="wrap" style={{ padding: '4rem 0 1rem' }}>
        <div className="tag">Tarifs</div>
        <div className="stit">Gratuit pendant la phase de test.</div>
        <p className="sdesc">L&rsquo;acc&egrave;s est libre et sans carte bancaire pendant toute la phase de test. Ces tarifs s&rsquo;appliqueront au lancement.</p>

        <div className="pricing">
          <div className="plan">
            <div className="plan-lab">Pro</div>
            <div className="plan-price">19&euro;<sub>/mois</sub></div>
            <div className="plan-tag">Surveillance comportementale compl&egrave;te. Alertes imm&eacute;diates d&egrave;s qu&rsquo;un pattern dangereux est d&eacute;tect&eacute;.</div>
            <ul className="plan-features">
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>14 d&eacute;tecteurs comportementaux</li>
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Dashboard temps r&eacute;el</li>
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Alertes Discord</li>
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Personnalisation des r&egrave;gles</li>
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Rapport mensuel</li>
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Historique illimit&eacute;</li>
            </ul>
            <a href="/signup" className="plan-btn plan-btn-sec">Tester gratuitement</a>
          </div>

          <div className="plan plan-max">
            <div className="plan-pop">Recommand&eacute;</div>
            <div className="plan-lab">Max</div>
            <div className="plan-price">29&euro;<sub>/mois</sub></div>
            <div className="plan-tag">Tout le plan Pro, avec la d&eacute;tection comportementale la plus pouss&eacute;e et un suivi hebdomadaire.</div>
            <ul className="plan-features">
              <li><div className="pfc pfc-d"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div><span style={{ color: 'var(--t3)' }}>Tout le plan Pro, plus&nbsp;:</span></li>
              <li className="plan-hi"><div className="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>23 d&eacute;tecteurs comportementaux</li>
              <li className="plan-hi"><div className="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>R&egrave;gles configurables (on/off + seuils)</li>
              <li className="plan-hi"><div className="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Mode prop firm (FTMO, FundedNext&hellip;)</li>
              <li className="plan-hi"><div className="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>D&eacute;briefs IA : jour, semaine, mois</li>
              <li className="plan-hi"><div className="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Alertes Telegram</li>
              <li className="plan-hi"><div className="pfc pfc-v"><svg viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3"/></svg></div>Rapport hebdomadaire</li>
            </ul>
            <a href="/signup" className="plan-btn plan-btn-pri">Tester gratuitement</a>
          </div>
        </div>

        <p className="price-note">Gratuit pendant la phase de test &middot; Aucune carte bancaire requise</p>
      </section>

      <footer>
        <div className="wrap">
          <a href="/" className="foot-logo">Cald<b>ra</b></a>
          <div className="foot-links">
            <a href="/mentions-legales">CGU</a>
            <a href="/confidentialite">Confidentialit&eacute;</a>
            <a href="/support">Support</a>
          </div>
          <span className="foot-mail">contact@getcaldra.com</span>
        </div>
      </footer>
    </>
  )
}
