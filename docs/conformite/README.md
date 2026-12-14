# Conformité Caldra : dossier de référence

Dossier interne qui prouve, en cas de contrôle (CNIL, DGCCRF) ou de litige, que Caldra
respecte le RGPD, le Code de la consommation et ses autres obligations. Mis en place le
13 décembre 2026, avant le lancement payant. À relire une fois par an et à chaque
nouvelle fonctionnalité qui touche aux données ou au paiement.

| Document | Contenu |
|---|---|
| [registre-des-traitements.md](registre-des-traitements.md) | Registre RGPD (article 30) : chaque traitement, sa base légale, ses données, ses destinataires, ses durées |
| [aipd.md](aipd.md) | Analyse d'impact (article 35) : risques pour les utilisateurs et mesures |
| [sous-traitants.md](sous-traitants.md) | Prestataires, données confiées, lieu, garanties, contrat (DPA) |
| [conservation.md](conservation.md) | Durées de conservation et purges |
| [droits-des-personnes.md](droits-des-personnes.md) | Traiter une demande d'accès, d'effacement, de portabilité… |
| [violations.md](violations.md) | Procédure en cas de fuite et registre des violations (article 33.5) |
| [securite.md](securite.md) | Mesures de sécurité, secrets, accès, sauvegardes |
| [consommateurs.md](consommateurs.md) | Résiliation, rétractation, remboursement, réclamations, médiation |

## Où se trouvent les textes publics

- Identité légale (une seule source) : `lib/legal.ts`. Toute valeur `null` (téléphone,
  médiateur, immatriculation, hébergeur du VPS) s'affiche par une formule neutre.
- Pages : `/mentions-legales`, `/cgu`, `/cgv`, `/confidentialite`, `/cookies`,
  `/resiliation` (gabarit `components/site/LegalShell.tsx`).
- Version des conditions : `LEGAL.termsVersion`. La changer à chaque modification
  importante : elle est enregistrée à l'inscription (`user_metadata.terms_version`) et
  sur l'abonnement Stripe (`cgv_version`). Une modification importante des CGU, CGV ou
  de la politique de confidentialité s'annonce par email 30 jours avant.

## Reste à faire par l'éditeur (par ordre de priorité)

1. **Médiateur de la consommation** : adhérer à un médiateur agréé (liste sur
   economie.gouv.fr/mediation-conso), puis remplir `LEGAL.mediator`. Obligatoire avant
   la première vente à un consommateur (amende administrative jusqu'à 3 000 € pour une
   personne physique).
2. **Téléphone de l'éditeur** dans `LEGAL.phone` (loi pour la confiance dans l'économie
   numérique, article 6 III). Une ligne virtuelle professionnelle suffit.
3. **Immatriculation** : numéro RCS ou RNE dans `LEGAL.registration` dès qu'il existe.
4. **Hébergeur du VPS** : Contabo GmbH, région EU, renseigné dans `LEGAL.workerHost`
   le 13/12/2026. Reste à accepter le contrat de sous-traitance (DPA) dans le compte Contabo.
5. **Dépôt GitHub privé** (voir violations.md, entrée 1). Le script
   `worker/install-tradovate-task.ps1` télécharge depuis raw.githubusercontent.com :
   lui donner un jeton d'accès en lecture ou copier les fichiers à la main.
6. **Double authentification** partout : GitHub, Vercel, Supabase, Stripe, Cloudflare,
   Brevo, AWS, Anthropic, boîte mail contact@getcaldra.com.
7. **Supabase Pro** : fait le 14/12/2026 (instance Micro, sauvegardes quotidiennes
   conservées 7 jours). Reste dans Authentication : activer la protection contre les
   mots de passe divulgués et fixer la longueur minimale des mots de passe à 8.
8. **Vercel Pro** au premier client payant (le plan Hobby est réservé à un usage non
   commercial). Recréer `CRON_SECRET`, `CTRADER_CLIENT_SECRET` et
   `SUPABASE_SERVICE_ROLE_KEY` en type « Sensitive » ; supprimer les variables
   `ONESIGNAL_*` devenues inutiles.
9. **Stripe** : réglages des factures (SIREN, mention « TVA non applicable, art. 293 B
   du CGI »), adresse du support, liens CGV et confidentialité dans les réglages
   publics. Facultatif : ajouter l'événement `customer.subscription.trial_will_end`
   au webhook (le rappel de fin d'essai part déjà chaque jour par le cron).
10. **Contrats de sous-traitance** : signer le DPA Supabase (tableau de bord,
    Organization, Legal documents). Les autres sont intégrés aux conditions des
    prestataires (voir sous-traitants.md).
11. **Brevo** : supprimer les contacts de l'ancienne liste d'attente au plus tard 3 ans
    après leur inscription, ou dès le lancement s'ils n'ont pas été prévenus.
12. **Assurance responsabilité civile professionnelle** et **dépôt de la marque
    Caldra à l'INPI** (classes 9, 36 et 42) : recommandés.
13. **Lancement payant** : passer `ALPHA_OPEN` à `false` dans `lib/plans.ts`. La case
    à cocher de l'inscription demande alors aussi l'acceptation des CGV et l'accès
    immédiat au service.
14. **Avant avril 2029** : coder la purge des comptes inactifs depuis 3 ans
    (spécification dans conservation.md). Aucun compte ne peut l'atteindre avant.

## Revue annuelle

- Relire ce dossier, mettre à jour les sous-traitants et les durées.
- Vérifier les conseillers de sécurité Supabase (Advisors) et `npm audit`.
- Tester la résiliation en ligne, l'export et la suppression de compte.
- Vérifier que les textes légaux correspondent toujours au produit (prix, plans,
  détecteurs, plateformes).
