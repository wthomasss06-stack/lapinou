// api/scripts/recompute-prices.js
// ⛔ DÉSACTIVÉ — décembre 2026 : le prix de chaque lapin est saisi à la main dans
// le back-office, il n'est plus calculé à partir du poids.
//
// L'ancienne version de ce script recalculait « poids × tarif/kg » pour toutes les
// fiches avec un poids : la relancer aujourd'hui ÉCRASERAIT les prix saisis par
// l'admin. Il ne fait donc plus rien. (Le script reste là pour que
// `npm run prices:sync` n'échoue pas silencieusement et explique pourquoi.)

console.log([
  '⛔ prices:sync est désactivé.',
  '   Les prix des lapins sont saisis à la main dans le back-office (onglet Lapins).',
  '   Aucune fiche n\'a été modifiée.',
].join('\n'))
process.exit(0)
