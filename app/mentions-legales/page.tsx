import type { Metadata } from 'next'
import { LegalShell } from '@/components/site/LegalShell'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Mentions légales · Caldra',
  description: 'Éditeur, hébergement et informations légales du site Caldra.',
}

export default function MentionsLegales() {
  return (
    <LegalShell
      current="/mentions-legales"
      kicker="Légal"
      title="Mentions légales"
      updated={LEGAL.updatedLabel}
      intro="Informations prévues par la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique."
    >
      <h2>Éditeur du site</h2>
      <p>
        Le site <a href={LEGAL.site}>getcaldra.com</a> et le service Caldra sont édités par {LEGAL.publisher}, {LEGAL.status}.
      </p>
      <ul>
        <li>SIREN : {LEGAL.siren}{LEGAL.registration ? `, ${LEGAL.registration}` : ''}</li>
        <li>Adresse : {LEGAL.address}</li>
        <li>Email : <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></li>
        {LEGAL.phone && <li>Téléphone : {LEGAL.phone}</li>}
        <li>{LEGAL.vat}</li>
        <li>Directeur de la publication : {LEGAL.director}</li>
      </ul>

      <h2>Hébergement</h2>
      <p>Le site et l’application sont hébergés par {LEGAL.host.name}, {LEGAL.host.address} (<a href={LEGAL.host.contact}>vercel.com/contact</a>).</p>
      <p>Les données des comptes sont hébergées par {LEGAL.dataHost.name}, {LEGAL.dataHost.address}. Elles sont stockées dans l’{LEGAL.dataHost.location}.</p>
      <p>Le nom de domaine et la diffusion du site passent par Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis.</p>

      <h2>Absence de conseil en investissement</h2>
      <div className="lg-box warn">
        <p>Caldra est un outil d’analyse du comportement de trading. Caldra n’est ni un conseiller en investissements financiers, ni un prestataire de services d’investissement, et n’est pas enregistré à ce titre auprès de l’Autorité des marchés financiers. Caldra ne passe aucun ordre, ne gère aucun fonds et ne recommande l’achat ou la vente d’aucun instrument financier.</p>
        <p>Le trading de produits à effet de levier (CFD, futures, forex, cryptoactifs) comporte un risque élevé de perte en capital. Les alertes, scores, rapports et débriefs de Caldra décrivent des comportements passés et ne garantissent aucun résultat.</p>
      </div>

      <h2>Propriété intellectuelle</h2>
      <p>Le site, l’application, leurs textes, interfaces, logos, détecteurs et algorithmes sont protégés par le droit d’auteur et appartiennent à l’éditeur. Toute reproduction ou extraction, même partielle, sans autorisation écrite est interdite. Les données de trading importées par un utilisateur restent sa propriété.</p>

      <h2>Marques citées</h2>
      <p>MetaTrader, cTrader, Interactive Brokers, Tradovate, NinjaTrader, FTMO et les autres noms de plateformes, de courtiers ou de sociétés de financement cités sur le site sont des marques de leurs propriétaires respectifs. Leur mention indique seulement une compatibilité technique. Caldra n’est ni affilié à ces sociétés, ni approuvé ou parrainé par elles.</p>

      <h2>Signalement et contact</h2>
      <p>Pour signaler un contenu illicite, une faille de sécurité ou exercer un droit sur ses données, il suffit d’écrire à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Les failles de sécurité peuvent aussi être signalées selon les règles publiées dans <a href="/.well-known/security.txt">security.txt</a>.</p>
      <p>Ce point de contact unique sert aussi aux autorités des États membres et à la Commission européenne au sens de l’article 11 du règlement (UE) 2022/2065 sur les services numériques. Langues acceptées : français et anglais.</p>

      <h2>Documents applicables</h2>
      <p>L’utilisation du service est encadrée par les <a href="/cgu">conditions générales d’utilisation</a>, les abonnements par les <a href="/cgv">conditions générales de vente</a>. Le traitement des données personnelles est décrit dans la <a href="/confidentialite">politique de confidentialité</a> et l’usage des cookies dans la page <a href="/cookies">cookies</a>.</p>
    </LegalShell>
  )
}
