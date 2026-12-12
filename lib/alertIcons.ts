// Icônes des alertes (trait fin, grille 24×24, sans remplissage), reprises de la
// landing pour les 9 détecteurs qui y figurent, même famille pour les autres.
// Contenu INTÉRIEUR d'un <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
// stroke-linecap="round" stroke-linejoin="round">.
// Sert aux images de notification (scripts/gen-notif-icons.mjs → public/notif) et
// aux listes de l'app. Fichier TypeScript simple : lisible tel quel par Node.

export const ALERT_ICONS: Record<string, string> = {
  // ── Repris de la landing ──
  revenge_sizing: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  immediate_reentry: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.4"/>',
  consecutive_losses: '<line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="7.8" y2="7.8"/><line x1="16.2" y1="16.2" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/>',
  drawdown_alert: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  outside_session: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  overtrading: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  news_trading: '<path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/>',
  stop_not_respected: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  averaging_down: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  // ── Même famille de traits ──
  euphoria_sizing: '<polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/>',
  accelerating_frequency: '<polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/>',
  drawdown_override: '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
  cut_winners_hold_losers: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
  end_of_day_desperation: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  unfamiliar_symbol: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  risk_exceeded: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  overleverage: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  no_stop: '<path d="M19.69 14a6.9 6.9 0 0 0 .31-2V5l-8-3-3.16 1.18"/><path d="M4.73 4.73L4 5v7c0 6 8 10 8 10a20.29 20.29 0 0 0 5.62-4.38"/><line x1="1" y1="1" x2="23" y2="23"/>',
  consistency_rule: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  near_target_oversizing: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  profit_giveback: '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>',
  last_cartridge: '<rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/><line x1="5" y1="10" x2="5" y2="14"/>',
  hot_reversal: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  daily_target_reached: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  position_stacking: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  // ── Notifications hors alerte ──
  positive: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  challenge: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
}

/** SVG complet d'une icône d'alerte (repli : cercle d'alerte). */
export function alertIconSvg(type: string, opts: { size?: number; color?: string; stroke?: number } = {}): string {
  const { size = 24, color = 'currentColor', stroke = 1.6 } = opts
  const inner = ALERT_ICONS[type] ?? ALERT_ICONS.averaging_down
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
}
