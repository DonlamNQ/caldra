# Analyse d'impact relative à la protection des données (RGPD, article 35)

Traitement analysé : analyse comportementale de trading en temps réel (T2, T3, T5 du
registre). Réalisée le 13/12/2026 par l'éditeur. À revoir à chaque changement important
et au moins tous les 3 ans.

## Pourquoi une analyse d'impact

Deux critères des lignes directrices européennes sont réunis : évaluation ou notation
(score de discipline, profil comportemental) et données à caractère hautement
personnel (données financières de trading, accès aux comptes de courtage). La
surveillance en continu de l'activité de trading est un troisième critère possible.

## Description

Les trades arrivent par l'API (`/api/ingest`, clé par utilisateur) ou par les workers
du VPS qui lisent les plateformes en lecture seule. Le moteur (`lib/engine.ts`) applique
23 détecteurs et enregistre des alertes. Le tableau de bord les affiche en direct ; des
notifications partent selon les réglages de l'utilisateur. Le plan Max envoie des
chiffres agrégés à Anthropic pour rédiger un débrief.

## Nécessité et proportionnalité

- Données limitées à ce qu'exige l'analyse : pas de solde de compte, pas d'ordre, pas
  de pièce d'identité ; adresse postale facultative.
- Accès aux plateformes en lecture seule (mot de passe investisseur MT5, jeton Flex,
  OAuth avec portée lecture).
- Aucune décision automatique produisant des effets juridiques ; l'utilisateur garde la
  main (détecteurs réglables, notifications désactivables).
- Information complète : politique de confidentialité, CGU, mention IA sous les débriefs.
- Droits en libre-service : export JSON complet, suppression immédiate du compte.

## Risques et mesures

| Risque | Sources | Gravité | Vraisemblance avant mesures | Mesures | Risque résiduel |
|---|---|---|---|---|---|
| Accès illégitime aux trades d'un autre utilisateur | Faille applicative, clé exposée | Importante | Moyenne | RLS par utilisateur, lecture seule côté navigateur, droits par colonne, aucun accès anonyme (migration v2.28), clé service uniquement côté serveur, tests faits avec un vrai compte | Faible |
| Vol des accès aux plateformes | Fuite de la base, du VPS | Importante | Moyenne | Chiffrement AES-256-GCM (MT5, IBKR, Tradovate), clé hors base, colonnes illisibles par le navigateur, accès en lecture seule | Faible ; jetons cTrader non chiffrés au niveau applicatif (aucun compte cTrader connecté au 13/12/2026) : à chiffrer avec le prochain déploiement du worker |
| Requête forgée côté serveur (webhooks, push, Telegram) | Adresse malveillante saisie par un utilisateur | Modérée | Moyenne | Listes d'adresses officielles, pas de redirection suivie, délais d'attente | Négligeable |
| Attaque par force brute ou abus | Robots | Modérée | Élevée | Limites de débit par IP (Cloudflare) et par clé, liens de connexion à usage unique | Faible ; ajouter une règle Cloudflare sur la connexion |
| Perte des données | Panne, erreur humaine | Importante | Moyenne | Supabase Pro depuis le 14/12/2026 : sauvegarde automatique chaque jour, conservée 7 jours ; export manuel en complément (securite.md) | Faible |
| Divulgation par l'IA | Données envoyées à Anthropic | Modérée | Faible | Pas d'identité transmise, pas d'entraînement, suppression sous 30 jours | Négligeable |
| Mauvaise interprétation comme conseil financier | Textes, débriefs | Modérée | Moyenne | Mentions dans les CGU, mentions légales, pied de page, débriefs ; consignes de l'IA interdisant toute recommandation | Faible |
| Données exposées dans le dépôt GitHub public | Historique Git | Faible | Avérée (3 adresses email) | Code nettoyé, dépôt à passer en privé (violations.md) | Faible |

## Conclusion

Le risque résiduel est acceptable sous réserve du plan d'action : double
authentification sur tous les comptes d'administration, chiffrement des jetons
cTrader, dépôt privé. Les sauvegardes sont en place depuis le passage à Supabase Pro
le 14/12/2026. Pas de consultation préalable de la CNIL nécessaire (article 36), aucun
risque résiduel élevé.
