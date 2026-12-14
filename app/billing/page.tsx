import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthShell, Check } from '@/components/site/SiteKit'

export const metadata: Metadata = {
  title: 'Abonnement · Caldra',
  robots: { index: false },
}

// Page de retour de Stripe Checkout : ?success=1 (abonnement créé) ou ?canceled=1
// (paiement abandonné). Sans paramètre, direction le tableau de bord.
export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>
}) {
  const params = await searchParams
  const isSuccess = params.success === '1'
  const isCanceled = params.canceled === '1'
  if (!isSuccess && !isCanceled) redirect('/dashboard')

  return (
    <AuthShell
      aside={{
        title: <>Ta prochaine session, <em>sous surveillance.</em></>,
        text: 'Caldra lit chaque trade de ta plateforme et t’alerte pendant la session, quand tu peux encore agir.',
      }}
    >
      {isSuccess ? (
        <>
          <div className="done-ic"><Check /></div>
          <h2 className="am-h">Abonnement activé</h2>
          <p className="am-sub">Ton accès est actif. Si ta plateforme n’est pas encore connectée, Caldra te guide pour le faire en quelques minutes.</p>
          <div className="am-form">
            <a href="/onboarding" className="btn btn-p">Ouvrir Caldra</a>
          </div>
          <p className="msg msg-info" style={{ marginTop: 24 }}>
            Stripe t’envoie le reçu par email. Tes factures et ta carte se gèrent dans l’onglet Abonnement.
          </p>
        </>
      ) : (
        <>
          <h2 className="am-h">Paiement annulé</h2>
          <p className="am-sub">Aucun montant n’a été débité. Tu peux choisir un plan à tout moment.</p>
          <div className="am-form">
            <a href="/pricing" className="btn btn-p">Revoir les tarifs</a>
            <a href="/dashboard" className="btn btn-o">Retour au tableau de bord</a>
          </div>
        </>
      )}
    </AuthShell>
  )
}
