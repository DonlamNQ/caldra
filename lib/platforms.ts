/**
 * Pages publiques /plateformes/[slug] : ce que Caldra lit sur chaque plateforme,
 * comment se connecter et ce qui est détecté. Les textes reprennent ceux des pages
 * de connexion (app/connect/*) et des workers (fréquences de lecture) : à tenir à
 * jour ensemble.
 */
export type Platform = {
  slug: 'mt5' | 'ctrader' | 'ibkr' | 'tradovate'
  name: string
  title: string
  description: string
  intro: string
  reads: string[]
  steps: string[]
  timing: string
  propfirm?: string
  limit?: string
  faq: { q: string; a: string }[]
}

export const PLATFORMS: Platform[] = [
  {
    slug: 'mt5',
    name: 'MetaTrader 5',
    title: 'Caldra pour MetaTrader 5 : journal et alertes en direct',
    description: 'Connecte MT5 en lecture seule avec le mot de passe investisseur : Caldra lit tes trades toutes les 5 secondes et t’alerte en direct, prop firms comprises.',
    intro: 'Trois informations à donner une seule fois : le numéro de compte, le serveur et le mot de passe investisseur. Ensuite, chaque trade arrive tout seul dans Caldra, sans robot à installer dans MetaTrader.',
    reads: [
      'Les positions ouvertes et fermées : actif, sens, taille, prix d’entrée et de sortie, heures et P&L.',
      'Le stop loss quand il est posé, pour mesurer le risque réellement pris sur chaque trade.',
      'Rien d’autre. Le mot de passe investisseur ne permet que de lire le compte : Caldra ne peut ni passer d’ordre ni retirer d’argent.',
    ],
    steps: [
      'Crée ton compte Caldra et règle tes limites : perte du jour, risque par trade, horaires, nombre de trades.',
      'Dans Intégrations, choisis MetaTrader 5 et saisis le numéro de compte, le serveur et le mot de passe investisseur.',
      'Les trades arrivent dans ta session du jour, et les alertes partent sur ton téléphone et ton ordinateur.',
    ],
    timing: 'Caldra lit le compte toutes les 5 secondes, de son côté : ton ordinateur et MetaTrader peuvent rester fermés.',
    propfirm: 'Les comptes de prop firm sur MT5 (FTMO, FundedNext et les autres) se connectent de la même façon : le numéro, le serveur et le mot de passe investisseur sont sur la page du compte, dans ton espace client.',
    faq: [
      { q: 'Où trouver le numéro de compte et le serveur ?', a: 'Dans l’email de bienvenue de ton broker. Dans MetaTrader 5, la fenêtre « Connexion au compte de trading » les affiche déjà remplis. Pour une prop firm, sur la page du compte dans ton espace client.' },
      { q: 'Comment obtenir le mot de passe investisseur ?', a: 'Ton broker le fournit à l’ouverture du compte. Tu peux aussi en créer un nouveau dans ton espace client, rubrique mots de passe, ou dans MetaTrader 5 par un clic droit sur ton compte dans le Navigateur.' },
      { q: 'Caldra peut-il passer des ordres ?', a: 'Non. Le mot de passe investisseur donne un accès en lecture seule : ni ordre, ni retrait. Tu peux le changer à tout moment pour couper l’accès.' },
    ],
  },
  {
    slug: 'ctrader',
    name: 'cTrader',
    title: 'Caldra pour cTrader : journal et alertes de discipline',
    description: 'Connecte cTrader en lecture seule avec ton cTrader ID : Caldra suit chaque trade en direct et t’alerte sur le revenge trading, la perte du jour et l’overtrading.',
    intro: 'La connexion se fait sur la page officielle de cTrader, avec ton cTrader ID. Tu autorises un accès en lecture seule à tes comptes, et chaque trade arrive dans Caldra en direct.',
    reads: [
      'Les ordres exécutés et les positions : actif, sens, taille, prix, heures et P&L.',
      'Les positions encore ouvertes, ce qui permet l’alerte sur les positions empilées : trois positions ou plus sur le même actif et dans le même sens.',
      'Accès en lecture seule : Caldra ne peut pas passer d’ordre.',
    ],
    steps: [
      'Crée ton compte Caldra et règle tes limites : perte du jour, risque par trade, horaires, nombre de trades.',
      'Dans Intégrations, choisis cTrader : la page officielle de cTrader s’ouvre.',
      'Connecte-toi avec ton cTrader ID et autorise l’accès en lecture seule à tes comptes.',
    ],
    timing: 'cTrader transmet chaque exécution au moment où elle a lieu : l’alerte arrive pendant la session, sans attendre la clôture de la journée.',
    propfirm: 'Les comptes de prop firm hébergés sur cTrader se relient de la même façon, avec le cTrader ID donné par la prop firm.',
    faq: [
      { q: 'Caldra peut-il passer des ordres ?', a: 'Non. L’accès autorisé sur la page de cTrader est en lecture seule, et tu peux le retirer à tout moment.' },
      { q: 'J’ai plusieurs comptes sur le même cTrader ID', a: 'Les comptes que tu autorises sur la page de cTrader sont suivis dans Caldra, réels comme démo.' },
    ],
  },
  {
    slug: 'ibkr',
    name: 'Interactive Brokers',
    title: 'Caldra pour Interactive Brokers : journal et alertes',
    description: 'Relie Interactive Brokers en lecture seule par le Flex Web Service, gratuit et sans logiciel : Caldra lit tes exécutions et t’alerte sur tes écarts de discipline.',
    intro: 'La connexion passe par le Flex Web Service d’IBKR : gratuit, rien à installer, en lecture seule. Compte environ cinq minutes la première fois.',
    reads: [
      'Tes exécutions, à partir d’une requête Flex « Trade Confirmation » : actif, sens, quantité, prix et heure.',
      'Un token Flex ne sert qu’à lire des rapports : il ne permet ni de passer un ordre ni de faire un virement.',
    ],
    steps: [
      'Dans le portail client IBKR, crée une requête Flex de type Trade Confirmation qui inclut tes exécutions, et note son identifiant (Query ID).',
      'Active le Flex Web Service et génère un token.',
      'Dans Caldra, Intégrations, colle le token et l’identifiant de la requête.',
    ],
    timing: 'Caldra interroge IBKR toutes les 30 secondes. Une exécution apparaît dès qu’IBKR l’a publiée dans le rapport Flex.',
    limit: 'Le rapport Flex ne donne pas l’état des positions ouvertes : l’alerte sur les positions empilées ne fonctionne donc pas avec IBKR. Les autres alertes fonctionnent normalement.',
    faq: [
      { q: 'Faut-il laisser TWS ou IB Gateway ouvert ?', a: 'Non. Le Flex Web Service fonctionne sans TWS ni IB Gateway : Caldra lit les rapports directement chez IBKR.' },
      { q: 'Le token donne-t-il accès à mon argent ?', a: 'Non. Il ne sert qu’à lire les rapports Flex. Tu peux le révoquer à tout moment dans le portail client IBKR.' },
    ],
  },
  {
    slug: 'tradovate',
    name: 'Tradovate',
    title: 'Caldra pour Tradovate : alertes de discipline sur les futures',
    description: 'Relie Tradovate en lecture seule par la page officielle de NinjaTrader, comptes réels et prop firms : Caldra lit tes exécutions toutes les 15 secondes.',
    intro: 'Tu autorises Caldra sur la page officielle de NinjaTrader, en lecture seule. Environ une minute, sans extension ni logiciel.',
    reads: [
      'Tes comptes et tes exécutions : contrat, sens, quantité, prix et heure. Caldra reconstruit tes trades à partir des exécutions.',
      'Accès en lecture seule : au moment d’autoriser, tu décoches Trade, Manage Alerts et Manage Risk Settings.',
    ],
    steps: [
      'Dans Caldra, Intégrations, choisis Tradovate puis le type de compte : réel, ou démo pour un compte de prop firm ou d’évaluation.',
      'Sur la page officielle de NinjaTrader, connecte-toi, signe l’accord API s’il est demandé et autorise un accès en lecture seule.',
      'La page d’arrivée affiche « Ce site est inaccessible » : c’est normal. Copie son adresse et colle-la dans Caldra.',
    ],
    timing: 'Caldra relit tes exécutions toutes les 15 secondes : l’alerte arrive pendant la session.',
    propfirm: 'Les comptes de prop firm et d’évaluation sont des comptes démo chez Tradovate : choisis « Compte démo » et connecte-toi avec l’identifiant Tradovate donné par ta prop firm.',
    faq: [
      { q: 'Pourquoi copier l’adresse de la page d’arrivée ?', a: 'Après ton accord, NinjaTrader renvoie vers une adresse locale (127.0.0.1) qui contient le code de connexion. En la collant dans Caldra, tu termines la liaison.' },
      { q: 'Caldra peut-il passer des ordres ?', a: 'Non. Caldra lit seulement tes comptes et tes exécutions, et tu peux retirer l’accès à tout moment.' },
    ],
  },
]

export const platformBySlug = (slug: string) => PLATFORMS.find(p => p.slug === slug)

/** Alertes présentées sur les pages plateformes (libellés de lib/alertLabels.ts). */
export const KEY_ALERTS: { name: string; text: string }[] = [
  { name: 'Revenge sizing', text: 'ta taille dépasse 1,5 fois la précédente juste après une perte.' },
  { name: 'Retournement à chaud', text: 'tu reprends le même actif en sens inverse moins de 5 minutes après une perte.' },
  { name: 'Re-entrée immédiate', text: 'tu reprends position avant le délai minimum que tu as fixé après une sortie.' },
  { name: 'Pertes consécutives', text: 'tu atteins ton nombre maximum de pertes d’affilée, entre 2 et 5.' },
  { name: 'Drawdown', text: 'ta perte du jour atteint 80 %, puis 100 % de ta limite.' },
  { name: 'Overtrading', text: 'tu arrives à 80 %, puis 100 % de ton nombre maximum de trades.' },
]
