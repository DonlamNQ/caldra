import type { Metadata } from 'next'
import { LegalShell } from '@/components/site/LegalShell'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Cookies · Caldra',
  description: 'Cookies et stockage local utilisés par Caldra.',
}

export default function Cookies() {
  return (
    <LegalShell
      current="/cookies"
      kicker="Légal"
      title="Cookies"
      updated={LEGAL.updatedLabel}
      intro="Caldra n’utilise ni cookie publicitaire, ni mesure d’audience, ni traceur tiers. Les seuls cookies et éléments stockés sur ton appareil servent à faire fonctionner le service. Ils sont exemptés de consentement (article 82 de la loi Informatique et Libertés) : c’est pourquoi aucun bandeau ne s’affiche."
    >
      <h2>Cookies</h2>
      <div className="lg-scroll">
        <table className="lg-table">
          <thead><tr><th>Nom</th><th>Rôle</th><th>Durée</th></tr></thead>
          <tbody>
            <tr><td>sb-…-auth-token</td><td>Garde ta session ouverte une fois connecté (Supabase Auth).</td><td>400 jours au plus, effacé à la déconnexion</td></tr>
            <tr><td>sb-…-auth-token-code-verifier</td><td>Sécurise la connexion par lien email (protocole PKCE).</td><td>Le temps de la connexion</td></tr>
            <tr><td>caldra-theme</td><td>Retient le thème clair ou sombre choisi.</td><td>1 an</td></tr>
            <tr><td>ctrader_oauth, tradovate_oauth</td><td>Protègent la connexion d’une plateforme contre la falsification de requête.</td><td>10 minutes</td></tr>
          </tbody>
        </table>
      </div>
      <p>Cloudflare, qui protège le site, peut déposer un cookie de sécurité (__cf_bm ou cf_clearance) pour distinguer un visiteur d’un robot, pour une durée de 30 minutes à quelques heures.</p>

      <h2>Stockage local du navigateur</h2>
      <p>L’application garde aussi quelques préférences dans le stockage local de ton navigateur : thème, encarts déjà vus (visite guidée, message du jour, jalons, rappels), aide à la connexion. Ces éléments ne quittent pas ton appareil, sauf la liste des encarts vus, recopiée sur ton compte pour ne pas te les remontrer sur un autre appareil.</p>
      <p>Si tu actives les notifications, ton navigateur enregistre un service worker qui affiche les alertes reçues. Il ne conserve aucune donnée.</p>

      <h2>Paiement</h2>
      <p>La page de paiement est hébergée par Stripe, sur checkout.stripe.com. Stripe y utilise ses propres cookies, nécessaires à la sécurité du paiement et à la prévention de la fraude, selon sa <a href="https://stripe.com/fr/privacy">politique de confidentialité</a>.</p>

      <h2>Les gérer</h2>
      <p>Tu peux supprimer les cookies et le stockage local depuis les réglages de ton navigateur. La seule conséquence est de devoir te reconnecter et de retrouver le thème par défaut.</p>
      <p>Questions : <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Le traitement de tes données est décrit dans la <a href="/confidentialite">politique de confidentialité</a>.</p>
    </LegalShell>
  )
}
