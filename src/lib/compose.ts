/**
 * Composition de la galerie, calculée au build à partir du ratio réel de chaque photo.
 *
 * 1. Les photos sont regroupées en « unités » : un paysage seul, deux portraits
 *    côte à côte, un portrait seul, une cinématique.
 * 2. Les unités remplissent des rangées dont la somme des ratios vise `target`.
 *    En CSS, chaque photo prend une largeur proportionnelle à son ratio : la
 *    rangée est justifiée à toutes les tailles d'écran, sans recadrage ni JS.
 * 3. Une cinématique sur deux devient un bandeau pleine largeur ; l'autre
 *    partage une rangée, pour varier le rythme.
 * 4. Sur mobile, chaque unité devient une ligne (voir global.css).
 *
 * L'ordre des numéros est respecté ; une photo peut avancer de `window`
 * places au plus pour former une paire ou équilibrer une rangée.
 */
import type { Photo } from './photos';

export type UnitKind = 'L' | 'P' | 'PP' | 'C' | 'S';
export interface Unit { kind: UnitKind; photos: Photo[]; r: number }
export interface Row { type: 'row'; units: Unit[]; r: number; fill: number }
export interface Band { type: 'band'; photo: Photo }
export type Block = Row | Band;

export interface ComposeOptions {
  target?: number;  // somme des ratios visée par rangée (≈ hauteur de rangée)
  min?: number;
  max?: number;
  window?: number;  // déplacement maximal d'une photo pour former une paire
  bands?: boolean;  // autoriser les bandeaux cinématiques
}

export function compose(list: Photo[], opt: ComposeOptions = {}): Block[] {
  const target = opt.target ?? 3.9;
  const min = opt.min ?? 3.0;
  const max = opt.max ?? 4.9;
  const win = opt.window ?? 3;

  // 1. Unités
  const queue = [...list];
  const units: Unit[] = [];
  while (queue.length) {
    const p = queue.shift()!;
    if (p.kind === 'portrait') {
      const j = queue.slice(0, win).findIndex(x => x.kind === 'portrait');
      if (j >= 0) {
        const mate = queue.splice(j, 1)[0];
        units.push({ kind: 'PP', photos: [p, mate], r: p.ratio + mate.ratio });
      } else units.push({ kind: 'P', photos: [p], r: p.ratio });
    } else {
      units.push({ kind: p.kind === 'cinematic' ? 'C' : p.kind === 'square' ? 'S' : 'L', photos: [p], r: p.ratio });
    }
  }

  // 2. Rangées et bandeaux
  const blocks: Block[] = [];
  let row: Unit[] = [];
  let sum = 0;
  let pending: Photo[] = [];
  let cine = 0;
  let lastSig = '';

  const flush = () => {
    if (row.length) {
      // Variété : si la rangée reproduit la précédente, on inverse l'ordre des unités.
      const sig = row.map(u => u.kind).sort().join('');
      if (sig === lastSig && row.length > 1 && new Set(row.map(u => u.kind)).size > 1) row.reverse();
      lastSig = sig;
      blocks.push({ type: 'row', units: row, r: sum, fill: 1 });
    }
    for (const photo of pending) blocks.push({ type: 'band', photo });
    row = []; sum = 0; pending = [];
  };

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.kind === 'C' && opt.bands !== false && cine++ % 2 === 0) {
      if (row.length === 0) blocks.push({ type: 'band', photo: u.photos[0] });
      else pending.push(u.photos[0]); // le bandeau attend la fin de la rangée en cours
      continue;
    }
    const limit = sum < min ? max + 0.8 : max;
    if (row.length && sum + u.r > limit) flush();
    row.push(u);
    sum += u.r;
    const next = units[i + 1];
    if (sum >= min && (!next || sum + next.r > max || Math.abs(sum - target) <= Math.abs(sum + next.r - target))) flush();
  }
  flush();

  // 3. Dernière rangée trop courte : on la fusionne si possible, sinon elle n'est pas étirée.
  const lastIdx = blocks.length - 1;
  const last = blocks[lastIdx];
  if (last && last.type === 'row' && last.r < min) {
    const prev = blocks[lastIdx - 1];
    if (prev && prev.type === 'row' && prev.r + last.r <= max + 1) {
      prev.units.push(...last.units);
      prev.r += last.r;
      blocks.pop();
    } else last.fill = Math.min(1, last.r / target);
  }
  return blocks;
}

/** Attribut `sizes` précis pour une photo d'une rangée (marges latérales ≈ 3,2vw de chaque côté). */
export function rowSizes(photo: Photo, unit: Unit, row: Row) {
  const desktop = (93.6 * (photo.ratio / row.r) * row.fill).toFixed(1);
  const mobile = Math.ceil(100 * (photo.ratio / unit.r));
  return `(max-width: 760px) ${mobile}vw, ${desktop}vw`;
}
