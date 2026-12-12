// Conséquences pédagogiques par type d'alerte, 3 variantes chacune pour tourner sans
// lasser. Ton : factuel et sobre (aucune métaphore dramatisante, pas de tirets), jamais
// de prédiction de marché, jamais culpabilisant. Servent de matière aux « messages du
// jour » (lib/coachNotes.ts), pas dans le feed (qui affiche le détail technique).
// Réécrites le 2026-12-13 dans ce ton.

export const ALERT_CONSEQUENCES: Record<string, string[]> = {
  outside_session: [
    "Hors de tes heures prévues, tu trades sans la préparation que tu fais pour ta fenêtre habituelle.",
    "Tes horaires ont été choisis à froid, pour les moments où tu suis vraiment le marché. En dehors, tu as moins de repères.",
    "Un trade pris hors de ta fenêtre répond souvent à une envie d'agir plutôt qu'à un signal de ton plan.",
  ],
  revenge_sizing: [
    "Augmenter la taille juste après une perte, c'est risquer plus au moment où ton jugement est le moins fiable.",
    "Grossir pour se refaire transforme une perte normale en journée difficile à rattraper.",
    "Vouloir récupérer vite une perte pousse à prendre plus de risque que prévu. Ta taille habituelle reste la référence.",
  ],
  immediate_reentry: [
    "Reprendre position quelques secondes après une sortie laisse peu de place à une nouvelle analyse.",
    "Le marché sera encore là dans cinq minutes. Une courte pause te permet de vérifier que le trade suit ton plan.",
    "Une re-entrée immédiate répond plus souvent à la sortie précédente qu'à un nouveau signal.",
  ],
  overtrading: [
    "Chaque trade au-delà de ton maximum est pris avec moins d'attention que les premiers.",
    "Multiplier les trades augmente les frais et l'exposition sans améliorer la qualité des entrées.",
    "Ton maximum de trades par session est un garde-fou : au-delà, la fatigue pèse sur tes décisions.",
  ],
  averaging_down: [
    "Renforcer une position perdante fait grossir une petite perte au lieu de la limiter.",
    "Moyenner à la baisse, c'est ajouter de l'argent à une idée qui a déjà tort.",
    "Ajouter à une position perdante augmente ton exposition au moment où la thèse est déjà en défaut.",
  ],
  euphoria_sizing: [
    "Augmenter la taille après un gain repose sur la confiance du moment, pas sur un signal plus solide.",
    "Après un gain, la confiance monte plus vite que la qualité des signaux. Garde la taille de ton plan.",
    "Un gain ne rend pas le suivant plus sûr. Même taille, tête froide.",
  ],
  accelerating_frequency: [
    "Quand le rythme s'accélère sur une session perdante, les décisions vont plus vite que l'analyse.",
    "Des entrées de plus en plus rapprochées après des pertes sont un signe classique de tilt.",
    "Ralentir quand la session est négative te laisse le temps de vérifier chaque entrée.",
  ],
  end_of_day_desperation: [
    "Vouloir rattraper la journée avant la clôture pousse à des risques que tu refuserais le matin.",
    "Les dernières minutes laissent peu de temps pour gérer un trade. Une journée négative peut aussi s'arrêter là.",
    "Finir en positif ne se décide pas dans les dernières minutes. Demain est une nouvelle session.",
  ],
  news_trading: [
    "Autour d'une annonce à fort impact, le spread s'élargit et le prix peut passer ton stop d'un coup.",
    "Pendant une annonce, le mouvement dépend du chiffre publié plus que de ton analyse. Attendre quelques minutes ne coûte rien.",
    "La volatilité des annonces augmente le risque d'exécution sans rien changer à la qualité de ton setup.",
  ],
  consecutive_losses: [
    "Une série de pertes pèse sur la concentration. Une pause permet de repartir avec un regard neuf.",
    "Après plusieurs pertes d'affilée, une pause vaut mieux qu'un trade de plus pour tenter de se refaire.",
    "Les pertes en chaîne sont un signal d'arrêt, pas un défi à relever.",
  ],
  drawdown_alert: [
    "Ta limite de perte du jour fait d'une mauvaise journée une simple mauvaise journée.",
    "Ta limite de perte du jour protège ton capital pour les sessions suivantes.",
    "Un drawdown maîtrisé, c'est ce qui te permet d'être encore là demain.",
  ],
  stop_not_respected: [
    "Laisser courir une perte au-delà du stop prévu peut effacer en un trade les gains de plusieurs autres.",
    "Ton stop a été fixé avant l'entrée, à froid. Le déplacer pendant le trade remplace cette décision par une réaction.",
    "Respecter ton stop garde ta perte au niveau que tu avais accepté en entrant.",
  ],
  risk_exceeded: [
    "Une position trop grosse peut peser à elle seule sur tout ton mois.",
    "La taille de position décide de ce que coûte une erreur, bien avant de parler de profit.",
    "Risquer plus que ta limite par trade donne trop de poids à un seul résultat.",
  ],
  overleverage: [
    "Le levier amplifie les gains comme les pertes. Un petit mouvement contraire suffit à entamer ton capital.",
    "Plus le levier est élevé, plus une faible variation de prix suffit à entamer ton capital.",
    "Un levier élevé réduit la marge d'erreur : la liquidation arrive plus tôt qu'on ne l'anticipe.",
  ],
  no_stop: [
    "Sans stop, ta perte n'a pas de limite définie tant que tu n'interviens pas.",
    "Sans stop, ta perte n'a pas de limite définie : un gap peut l'élargir bien au-delà de ce que tu avais prévu.",
    "Le stop se place avant d'entrer, quand ton analyse est encore froide.",
  ],
  cut_winners_hold_losers: [
    "Couper tes gains vite et garder tes pertes inverse ton ratio risque/rendement : tu peux perdre même avec un bon taux de réussite.",
    "Tes gagnants durent moins longtemps que tes perdants. Laisser courir les premiers et couper les seconds rééquilibre ce ratio.",
    "Encaisser trop tôt et attendre trop longtemps sur une perte réduit l'avantage de ta stratégie.",
  ],
  drawdown_override: [
    "Continuer après avoir franchi ta limite expose ton capital au-delà de ce que tu avais accepté pour la journée.",
    "Ta limite du jour a été fixée à froid. La dépasser, c'est décider du risque sous le coup de la session.",
    "S'arrêter à la limite garde intacte la marge des jours suivants.",
  ],
  unfamiliar_symbol: [
    "Trader un actif que tu ne suis pas, c'est sortir de ta zone de compétence, sans tes repères habituels.",
    "Chaque instrument a son rythme et sa volatilité. L'observer avant d'y risquer de l'argent te coûte moins cher.",
    "Sur un actif inconnu, tu n'as pas l'historique qui fonde tes décisions habituelles.",
  ],
  consistency_rule: [
    "Une seule grosse journée qui domine ton total, et beaucoup de firmes refusent de te financer ou de te payer.",
    "La consistance, c'est répartir tes gains. Un pic isolé bloque ta validation au lieu de l'accélérer.",
    "Ton meilleur jour ne doit pas écraser les autres : étaler tes gains protège ton payout.",
  ],
  near_target_oversizing: [
    "Augmenter ta taille tout près de l'objectif remet en jeu un challenge presque validé.",
    "À quelques pas du but, le sur-engagement transforme une réussite en échec évitable.",
    "Si près de valider, garde ta taille habituelle : tu n'as plus besoin de forcer, juste de finir propre.",
  ],
  profit_giveback: [
    "Rendre une grande part de ses gains de la journée annule le travail d'une bonne session.",
    "Un gain non sécurisé n'est pas acquis : tant que tu trades, il peut repartir.",
    "Après un beau pic, chaque trade de plus risque surtout de réduire ce qui est déjà gagné.",
  ],
  last_cartridge: [
    "À une perte de ta limite journalière, continuer expose tout le reste de ta marge.",
    "Quand un seul trade peut atteindre ta limite du jour, t'arrêter est l'option la plus sûre.",
    "Trader si près de sa limite fait d'un trade ordinaire un trade décisif.",
  ],
  hot_reversal: [
    "Inverser le sens juste après une perte relève plus de la réaction que de l'analyse.",
    "Changer de direction dans la précipitation corrige souvent une émotion, pas une thèse.",
    "Un retournement immédiat sur le même actif ajoute une décision rapide à une décision déjà perdante.",
  ],
  daily_target_reached: [
    "Continuer après avoir atteint son objectif remet en jeu des gains déjà acquis.",
    "L'objectif du jour est un repère d'arrêt : le dépasser, c'est reprendre du risque sans plan.",
    "Les trades qui suivent l'objectif atteint se jouent souvent sur la lancée, pas sur un signal.",
  ],
  position_stacking: [
    "Plusieurs positions dans le même sens sur le même actif concentrent tout le risque sur un seul mouvement.",
    "Empiler au même endroit multiplie l'exposition sans diversifier le pari.",
    "Quand toutes tes positions dépendent du même actif et du même sens, elles gagnent ou perdent ensemble.",
  ],
}

/** Toutes les conséquences, à plat (pour alimenter les messages du jour). */
export function allConsequences(): string[] {
  return Object.values(ALERT_CONSEQUENCES).flat()
}
