/** Séquence Néon : un plan par tranche de défilement, avec timecode et barre de progression. */
import { onScroll, reduce, timecode } from './motion';

export function initNeon() {
  const track = document.querySelector<HTMLElement>('[data-neon]');
  if (!track || reduce) return;
  track.classList.add('seq');
  const frames = [...track.querySelectorAll<HTMLElement>('.neon-f')];
  const n = frames.length;
  const num = track.querySelector<HTMLElement>('[data-neon-i]');
  const tc = track.querySelector<HTMLElement>('[data-neon-tc]');
  const bar = track.querySelector<HTMLElement>('.neon-bar i');
  let cur = 0;
  onScroll(() => {
    const r = track.getBoundingClientRect();
    const span = r.height - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / (span || 1)));
    const i = Math.min(n - 1, Math.floor(p * n));
    bar?.style.setProperty('--p', p.toFixed(4));
    if (tc) tc.textContent = timecode(Math.round(p * n * 4 * 24));
    if (i !== cur) {
      frames[cur].classList.remove('on');
      frames[i].classList.add('on');
      cur = i;
      if (num) num.textContent = String(i + 1);
    }
  });
}
