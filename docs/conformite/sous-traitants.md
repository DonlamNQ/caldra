# Sous-traitants et destinataires

Mise à jour : 13/12/2026. Article 28 du RGPD : chaque sous-traitant doit être lié par
un contrat (DPA). Les prestataires « libre-service » l'intègrent à leurs conditions.

| Prestataire | Rôle | Données | Lieu | Garanties transfert | Contrat |
|---|---|---|---|---|---|
| Supabase Inc. | Base de données, authentification, temps réel | Toutes les données du compte | UE, Francfort (AWS eu-central-1) | Clauses contractuelles types | DPA à signer dans le tableau de bord (Organization, Legal documents) |
| Vercel Inc. | Hébergement, fonctions, crons | Données en transit, journaux | Fonctions à Francfort (fra1) depuis le 13/12/2026, société américaine | Data Privacy Framework + CCT | DPA intégré (vercel.com/legal/dpa) |
| Cloudflare, Inc. | DNS, proxy, protection | Adresse IP, requêtes | Réseau mondial | Data Privacy Framework + CCT | DPA intégré (cloudflare.com/cloudflare-customer-dpa) |
| Stripe Payments Europe Ltd | Paiement, facturation, portail client | Identité, facturation, carte | Irlande, transferts vers Stripe, Inc. | Data Privacy Framework + CCT | DPA intégré (stripe.com/legal/dpa) |
| Sendinblue SAS (Brevo) | Emails du service | Email, prénom, contenu des emails | France | Sans objet (UE) | DPA intégré aux conditions Brevo |
| Amazon Web Services EMEA SARL | Emails d'authentification (SES, SMTP de Supabase) | Email, lien de connexion | AWS | Data Privacy Framework + CCT | DPA intégré aux conditions AWS |
| Anthropic, PBC | Débriefs IA (Max) | Chiffres de trading sans identité | États-Unis | CCT (conditions commerciales) | DPA intégré aux conditions commerciales |
| Contabo GmbH (VPS, `LEGAL.workerHost`) | Workers MT5, cTrader, Tradovate | Secrets d'accès déchiffrés en mémoire, trades | Union européenne (région EU) | Aucun transfert hors UE | DPA Contabo à accepter dans le compte client |

Destinataires qui ne sont pas des sous-traitants : plateformes de trading (sources des
données, à la demande de l'utilisateur), services push des navigateurs (contenu
chiffré), Telegram, Slack, Discord (configurés par l'utilisateur pour son propre canal),
Stripe pour ses obligations propres.

Ne sont plus utilisés : OneSignal (retiré le 13/12/2026, variables d'environnement à
supprimer), Google Fonts (retiré le 13/12/2026), Railway (résilié).

Avant d'ajouter un prestataire : vérifier son DPA, le lieu des données, l'ajouter ici,
dans le registre, dans `app/confidentialite/page.tsx`, puis prévenir les utilisateurs
si le changement est important.
