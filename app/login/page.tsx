'use client'

import { useState } from 'react'
import { loginAction, resendConfirmationAction } from './actions'

const BG    = '#08080d'
const BG2   = '#0b0b12'
const PANEL = '#0d0d1a'
const LINE  = '#1b1b2e'
const LINE2 = '#272741'
const TX    = '#edeef5'
const T2    = '#9aa0b4'
const T3    = '#636a82'
const V     = '#8b5cf6'
const V2    = '#a78bfa'
const VDIM  = '#7c3aed'
const VSOFT = 'rgba(139,92,246,.1)'
const VLINE = 'rgba(139,92,246,.28)'
const G     = '#3ecf8e'
const SANS  = "'Inter', system-ui, sans-serif"
const DISP  = "'Urbanist', system-ui, sans-serif"
const MONO  = "'JetBrains Mono', ui-monospace, monospace"

const FEATURES = [
  { title: '23 détecteurs comportementaux', desc: 'Revenge sizing, drawdown, re-entrées, overtrading…' },
  { title: 'Score de session en temps réel', desc: 'Ton état mental traduit en données exploitables.' },
  { title: 'Alertes pendant la session', desc: 'Notifié dès qu\'un schéma à risque se déclenche, à l\'ouverture comme à la clôture.' },
]

export default function LoginPage() {
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)
  const [email,   setEmail]   = useState('')
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [resendState, setResendState]   = useState<'idle' | 'sending' | 'sent'>('idle')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setNeedsConfirm(false)
    setResendState('idle')
    setLoading(true)
    const fd = new FormData(e.currentTarget)
    const result = await loginAction(fd)
    if (result && 'error' in result) {
      setError(result.error)
      setNeedsConfirm(!!result.needsConfirmation)
      setLoading(false)
    }
  }

  async function handleResend() {
    if (!email) return
    setResendState('sending')
    await resendConfirmationAction(email)
    setResendState('sent')
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Urbanist:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        html,body{height:100%;background:${BG}}
        .lg-inp{background:rgba(255,255,255,.03);border:1px solid ${LINE2};border-radius:8px;padding:13px 15px;color:${TX};font-size:14px;font-family:${SANS};width:100%;outline:none;transition:border-color .18s,background .18s}
        .lg-inp::placeholder{color:${T3}}
        .lg-inp:focus{border-color:${VLINE}!important;background:${VSOFT}!important}
        .lg-btn{background:${V};color:#fff;border:none;border-radius:999px;padding:14px;font-size:15px;font-weight:700;cursor:pointer;width:100%;font-family:${DISP};transition:background .15s}
        .lg-btn:hover{background:${VDIM}}
        .lg-btn:disabled{opacity:.5;cursor:not-allowed}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.2}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        .lg-right{animation:fadeUp .35s ease}
        @media(max-width:800px){.lg-left{display:none!important}.lg-right{padding:32px 24px!important}}
      `}</style>

      <div style={{ minHeight: '100vh', background: BG, display: 'flex', fontFamily: SANS, color: TX }}>

        {/* ── Left panel ── */}
        <div className="lg-left" style={{ flex: '0 0 54%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '64px 72px', borderRight: `1px solid ${LINE}`, background: BG2 }}>

          {/* Logo */}
          <div style={{ fontFamily: DISP, fontSize: 24, fontWeight: 800, letterSpacing: -.6, color: '#fff', marginBottom: 52 }}>
            Cald<span style={{ color: V2 }}>ra</span>
          </div>

          {/* Headline */}
          <div style={{ marginBottom: 44 }}>
            <h1 style={{ fontFamily: DISP, fontSize: 44, fontWeight: 800, letterSpacing: -1.8, lineHeight: 1.05, color: '#fff', marginBottom: 18 }}>
              Tu ne vois pas<br />quand tu dérailles.<br /><span style={{ color: V2 }}>Lui si.</span>
            </h1>
            <p style={{ fontSize: 15.5, color: T2, lineHeight: 1.6, maxWidth: 410 }}>
              Caldra analyse chaque trade en temps réel et détecte les comportements qui détruisent ta performance avant qu'ils s'installent.
            </p>
          </div>

          {/* Features */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 44 }}>
            {FEATURES.map(f => (
              <div key={f.title} style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <div style={{ width: 30, height: 30, borderRadius: 8, background: VSOFT, border: `1px solid ${VLINE}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" style={{ stroke: V2, fill: 'none', strokeWidth: 2.4 }}><polyline points="20 6 9 17 4 12" /></svg>
                </div>
                <div>
                  <div style={{ fontSize: 13.5, color: TX, fontWeight: 600, marginBottom: 2 }}>{f.title}</div>
                  <div style={{ fontSize: 12.5, color: T3, lineHeight: 1.5 }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Mini live preview */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, background: PANEL, border: `1px solid ${LINE}`, borderRadius: 12, padding: '12px 18px', alignSelf: 'flex-start' }}>
            <div style={{ position: 'relative', width: 42, height: 42, flexShrink: 0 }}>
              <svg width="42" height="42" viewBox="0 0 42 42" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="21" cy="21" r="17" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="3.5" />
                <circle cx="21" cy="21" r="17" fill="none" stroke={G} strokeWidth="3.5" strokeDasharray="107" strokeDashoffset="24" strokeLinecap="round" />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, color: G, fontFamily: MONO }}>78</div>
            </div>
            <div>
              <div style={{ fontSize: 12.5, color: TX, fontWeight: 600, marginBottom: 3 }}>Score de session</div>
              <div style={{ fontSize: 10.5, color: T3, fontFamily: MONO }}>Contrôlé · 3 trades · +€124</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '3px 9px', background: 'rgba(62,207,142,.06)', border: '1px solid rgba(62,207,142,.2)', borderRadius: 99 }}>
              <div style={{ width: 5, height: 5, borderRadius: '50%', background: G, animation: 'pulse 1.8s infinite' }} />
              <span style={{ fontSize: 9, color: G, fontFamily: MONO, letterSpacing: 1.2 }}>LIVE</span>
            </div>
          </div>
        </div>

        {/* ── Right panel — form ── */}
        <div className="lg-right" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 56px' }}>
          <div style={{ width: '100%', maxWidth: 360 }}>

            <div style={{ marginBottom: 34 }}>
              <div style={{ fontFamily: DISP, fontSize: 28, fontWeight: 800, letterSpacing: -.8, color: TX, marginBottom: 7 }}>Connexion</div>
              <div style={{ fontSize: 13.5, color: T3 }}>Accède à ton espace Caldra</div>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 9.5, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: T3, fontFamily: MONO }}>Email</label>
                <input className="lg-inp" type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="trader@exemple.com" required autoComplete="email" />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 9.5, letterSpacing: 1.5, textTransform: 'uppercase' as const, color: T3, fontFamily: MONO }}>Mot de passe</label>
                <input className="lg-inp" type="password" name="password" placeholder="••••••••" required autoComplete="current-password" />
              </div>

              {error && (
                <div style={{ padding: '10px 14px', background: 'rgba(226,80,60,.07)', border: '1px solid rgba(226,80,60,.25)', borderRadius: 7, color: '#f08b7d', fontSize: 12.5, lineHeight: 1.5 }}>
                  {error}
                </div>
              )}

              {needsConfirm && (
                resendState === 'sent' ? (
                  <div style={{ padding: '10px 14px', background: 'rgba(62,207,142,.06)', border: '1px solid rgba(62,207,142,.25)', borderRadius: 7, color: G, fontSize: 12.5, lineHeight: 1.5 }}>
                    Email de confirmation renvoyé à {email}. Pense à vérifier tes spams.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendState === 'sending' || !email}
                    style={{ background: 'transparent', border: `1px solid ${VLINE}`, borderRadius: 8, padding: '11px', color: V2, fontSize: 13, fontWeight: 500, cursor: 'pointer', width: '100%', fontFamily: SANS }}
                  >
                    {resendState === 'sending' ? 'Envoi…' : "Renvoyer l'email de confirmation"}
                  </button>
                )
              )}

              <button className="lg-btn" type="submit" disabled={loading} style={{ marginTop: 6 }}>
                {loading ? 'Connexion…' : 'Se connecter →'}
              </button>

              <div style={{ textAlign: 'right', marginTop: 2 }}>
                <a href="/forgot-password" style={{ fontSize: 12.5, color: V2, textDecoration: 'none' }}>Mot de passe oublié ?</a>
              </div>

            </form>

            <div style={{ marginTop: 28, paddingTop: 22, borderTop: `1px solid ${LINE}`, textAlign: 'center', fontSize: 13.5, color: T3 }}>
              Pas de compte ?{' '}
              <a href="/signup" style={{ color: V2, textDecoration: 'none', fontWeight: 600 }}>Créer un compte</a>
            </div>

          </div>
        </div>
      </div>
    </>
  )
}
