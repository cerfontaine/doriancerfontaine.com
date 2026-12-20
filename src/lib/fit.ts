/**
 * Taille exacte d'un titre en capitales (police de titrage) pour qu'il occupe
 * toute la largeur de son conteneur (.fitbox, unités cqi). Calculée au build
 * à partir des chasses et du crénage réels de la police : aucun JavaScript,
 * aucun décalage de mise en page.
 */
import metrics from '../data/display-metrics.json';

const ADV = metrics.advance as Record<string, number>;
const KERN = metrics.kern as Record<string, number>;
const LETTER_SPACING = -0.005; // em, comme .disp dans global.css
const FALLBACK = 0.56;

/** Largeur du texte en em. */
export function emWidth(text: string): number {
  const s = text.toLocaleUpperCase('fr');
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    w += (ADV[s[i]] ?? FALLBACK) + LETTER_SPACING;
    if (i) w += KERN[s[i - 1] + s[i]] ?? 0;
  }
  return w;
}

/** font-size (en cqi) qui fait tenir le texte sur `fill` × la largeur du conteneur. */
export const fit = (text: string, fill = 0.995) => `${((100 * fill) / emWidth(text)).toFixed(3)}cqi`;
