'use client'

// Page Support (publique). Le formulaire écrit à /api/support, qui transmet au
// support par Brevo : avec un compte, la réponse part à l'adresse du compte ;
// sans compte, à l'email saisi. Le style vient de SiteKit (même kit que Tarifs).

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SiteStyle, SiteNav, SiteFooter, SkipLink, Check, Arrow, useSiteMotion } from '@/components/site/SiteKit'

const EMAIL = 'contact@getcaldra.com'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MAX = 5000

const CSS = `
.sup{padding:clamp(48px,6vw,72px) 0 clamp(88px,10vw,128px)}
.sup-grid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:clamp(24px,4vw,48px);align-items:start;max-width:1000px;margin:0 auto}
.sup-form{display:grid;gap:18px;padding:clamp(24px,3vw,36px);border:1px solid var(--line);border-radius:16px;background:var(--card)}
.sup-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.sup-form textarea.inp{height:auto;min-height:168px;padding:12px 14px;line-height:1.55;resize:vertical}
.sup-acc{font-size:14px;line-height:1.5;color:var(--ash)}
.sup-acc b{font-weight:500;color:#fff}
.sup-foot{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.sup-count{font-size:13px;color:var(--steel);font-variant-numeric:tabular-nums}
.sup-hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
.sup-done{padding:clamp(28px,3vw,40px);border:1px solid var(--line);border-radius:16px;background:var(--card)}
.sup-done .btn{margin-top:28px}
.sup-side{display:grid;gap:16px}
.sup-card{padding:24px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
.sup-card h2{font-size:15px;font-weight:500;color:var(--ash)}
.sup-mail{display:block;margin-top:10px;font-size:19px;font-weight:500;letter-spacing:-.02em;color:#fff;overflow-wrap:anywhere}
.sup-mail:hover{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;text-decoration-color:var(--line-3)}
.sup-card .btn{margin-top:16px}
.sup-card p{margin-top:16px;font-size:14px;line-height:1.55;color:var(--ash)}
.sup-links{display:grid;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden}
.sup-links a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:0 20px;font-size:14.5px;color:#fff;transition:background-color .25s}
.sup-links a+a{border-top:1px solid var(--line)}
.sup-links a:hover{background:var(--raise)}
.sup-links a .ha{color:var(--ash)}
@media (max-width:860px){
  .sup-grid{grid-template-columns:1fr}
}
@media (max-width:600px){
  .sup-row{grid-template-columns:1fr}
  .sup-form .btn-p{width:100%}
}
`

export default function SupportPage() {
  const ref = useRef<HTMLDivElement>(null)
  useSiteMotion(ref)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [account, setAccount] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [err, setErr] = useState<string | null>(null)
  const [bad, setBad] = useState<{ email?: boolean; message?: boolean }>({})
  const [copied, setCopied] = useState(false)
  const msgRef = useRef<HTMLTextAreaElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    createClient().auth.getUser()
      .then(({ data }) => { setAuthed(!!data.user); setAccount(data.user?.email ?? null) })
      .catch(() => setAuthed(false))
  }, [])
  const logout = async () => { try { await createClient().auth.signOut() } catch {} ; window.location.href = '/' }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch { /* adresse visible et sélectionnable à côté */ }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (state === 'sending') return
    const nb = { email: !account && !EMAIL_RE.test(email.trim()), message: !message.trim() }
    setBad(nb)
    if (nb.email || nb.message) {
      setErr(nb.email && nb.message ? 'Indique ton email et écris ton message.'
        : nb.email ? 'Indique une adresse email valide : la réponse part à cette adresse.'
        : 'Écris ton message avant de l’envoyer.')
      ;(nb.email ? emailRef : msgRef).current?.focus()
      return
    }
    setErr(null)
    setState('sending')
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), subject: subject.trim(), message: message.trim(), website }),
      })
      const data = await res.json().catch(() => ({} as { error?: string; field?: string }))
      if (!res.ok) {
        // Session expirée entre-temps : on redemande l'email.
        if (data.field === 'email') { setAccount(null); setBad({ email: true }) }
        throw new Error(data.error || '')
      }
      setState('sent')
    } catch (e: unknown) {
      setState('idle')
      setErr((e instanceof Error && e.message) || `Le message n’a pas pu partir. Réessaie dans un instant ou écris à ${EMAIL}.`)
    }
  }

  const reset = () => { setSubject(''); setMessage(''); setErr(null); setBad({}); setState('idle') }

  return (
    <div className="st" ref={ref}>
      <SiteStyle />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <SkipLink />
      <SiteNav authed={authed} onLogout={logout} />

      <main id="contenu" tabIndex={-1}>
        <header className="phead night">
          <div className="ngrid" aria-hidden="true" />
          <div className="wrap phead-in stag">
            <span className="chip">Réponse par email sous 24 h ouvrées</span>
            <h1 className="h1">Une question&nbsp;? <em>On te répond.</em></h1>
            <p className="lead">Un bug, une plateforme qui ne se connecte pas, une question sur ton abonnement&nbsp;: écris-nous, avec ou sans compte Caldra.</p>
          </div>
        </header>

        <section className="sup">
          <div className="wrap">
            <div className="sup-grid">
              {state === 'sent' ? (
                <div className="sup-done" role="status">
                  <div className="done-ic"><Check /></div>
                  <h2 className="am-h">Message envoyé</h2>
                  <p className="am-sub">On te répond à <b>{account || email.trim()}</b> sous 24&nbsp;h ouvrées. Pense à regarder dans les spams si rien n’arrive.</p>
                  <button type="button" className="btn btn-o" onClick={reset}>Écrire un autre message</button>
                </div>
              ) : (
                <form className="sup-form" onSubmit={submit} noValidate aria-label="Écrire au support">
                  {account ? (
                    <p className="sup-acc">La réponse partira à l’adresse de ton compte, <b>{account}</b>.</p>
                  ) : (
                    <div className="sup-row">
                      <div className="fld">
                        <label htmlFor="s-name">Prénom<small>facultatif</small></label>
                        <input id="s-name" className="inp" type="text" autoComplete="given-name" maxLength={80}
                          value={name} onChange={e => setName(e.target.value)} />
                      </div>
                      <div className="fld">
                        <label htmlFor="s-email">Email</label>
                        <input id="s-email" ref={emailRef} className={`inp${bad.email ? ' bad' : ''}`} type="email" autoComplete="email" inputMode="email"
                          maxLength={254} required aria-invalid={bad.email || undefined}
                          value={email} onChange={e => { setEmail(e.target.value); if (bad.email) setBad(b => ({ ...b, email: false })) }} />
                      </div>
                    </div>
                  )}
                  <div className="fld">
                    <label htmlFor="s-subject">Sujet<small>facultatif</small></label>
                    <input id="s-subject" className="inp" type="text" maxLength={150}
                      value={subject} onChange={e => setSubject(e.target.value)} />
                  </div>
                  <div className="fld">
                    <label htmlFor="s-msg">Message</label>
                    <textarea id="s-msg" ref={msgRef} className={`inp${bad.message ? ' bad' : ''}`} rows={7} maxLength={MAX} required
                      aria-invalid={bad.message || undefined} aria-describedby="s-count"
                      value={message} onChange={e => { setMessage(e.target.value); if (bad.message) setBad(b => ({ ...b, message: false })) }} />
                  </div>
                  {/* Champ piège : invisible pour les visiteurs, rempli par les robots. */}
                  <div className="sup-hp" aria-hidden="true">
                    <label htmlFor="s-web">Site web</label>
                    <input id="s-web" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
                  </div>
                  {err && <div className="msg msg-err" role="alert">{err}</div>}
                  <div className="sup-foot">
                    <span id="s-count" className="sup-count">{message.length.toLocaleString('fr-FR')} / 5&nbsp;000 caractères</span>
                    <button type="submit" className="btn btn-p" disabled={state === 'sending'}>
                      {state === 'sending' ? 'Envoi en cours…' : 'Envoyer le message'}
                    </button>
                  </div>
                </form>
              )}

              <aside className="sup-side" aria-label="Autres moyens de contact">
                <div className="sup-card">
                  <h2>Par email</h2>
                  <a className="sup-mail" href={`mailto:${EMAIL}`}>{EMAIL}</a>
                  <button type="button" className="btn btn-o sm" onClick={copy}>{copied ? 'Adresse copiée' : 'Copier l’adresse'}</button>
                  <span className="sr" role="status">{copied ? 'Adresse copiée' : ''}</span>
                  <p>Même délai de réponse&nbsp;: 24&nbsp;h ouvrées.</p>
                </div>
                <nav className="sup-links" aria-label="Pages utiles">
                  <a href="/pricing#faq-t">Phase de test, plans et paiement<Arrow /></a>
                  <a href="/resiliation">Résilier votre contrat<Arrow /></a>
                </nav>
              </aside>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
