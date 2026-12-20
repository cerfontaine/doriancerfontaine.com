/**
 * Mouvement du site : défilement doux, révélations, parallaxe, timecode,
 * en-tête, menu mobile, curseur. Tout passe par transform/opacity, et tout
 * se coupe avec prefers-reduced-motion.
 */
import Lenis from 'lenis';

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export let lenis: Lenis | null = null;

type ScrollFn = (y: number) => void;
const subs = new Set<ScrollFn>();
let lastY = -1;
function emit(y: number) {
  if (y === lastY) return;
  lastY = y;
  subs.forEach(fn => fn(y));
}
export function onScroll(fn: ScrollFn) { subs.add(fn); fn(window.scrollY); }

/** Bloque/débloque le défilement de la page (lightbox, menu). */
export function lockScroll(lock: boolean) {
  if (lenis) lock ? lenis.stop() : lenis.start();
  document.documentElement.style.overflow = lock ? 'hidden' : '';
}

const pad = (n: number) => String(n).padStart(2, '0');
export const timecode = (frames: number) => {
  const s = Math.floor(frames / 24);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(frames % 24)}`;
};

export function initMotion() {
  /* Défilement doux (molette uniquement ; le tactile reste natif). */
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.12, smoothWheel: true, anchors: true, autoRaf: true, prevent: n => !!n.closest?.('dialog, .menu') });
    lenis.on('scroll', () => emit(window.scrollY));
  }
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; emit(window.scrollY); });
  }, { passive: true });

  /* Révélation des images (bandes noires qui s'ouvrent). */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  /* Parallaxe du hero. */
  const par = document.querySelector<HTMLElement>('[data-parallax]');
  if (par && !reduce) onScroll(y => { if (y < innerHeight * 1.2) par.style.transform = `translate3d(0, ${(y * 0.16).toFixed(1)}px, 0)`; });

  /* Timecode : la page est un film d'environ trois minutes. */
  const tc = document.querySelector<HTMLElement>('.tc');
  if (tc) onScroll(y => {
    const max = document.documentElement.scrollHeight - innerHeight || 1;
    tc.textContent = `TC ${timecode(Math.round((y / max) * 180 * 24))}`;
  });

  /* Le timecode s'efface au pied de page (il chevaucherait le copyright). */
  const foot = document.querySelector('.foot');
  if (tc && foot) new IntersectionObserver(([e]) => tc.classList.toggle('off', e.isIntersecting)).observe(foot);

  /* En-tête : se retire en descendant, revient en remontant. */
  const hdr = document.querySelector<HTMLElement>('[data-hdr]');
  let prev = window.scrollY;
  if (hdr) onScroll(y => {
    if (document.documentElement.classList.contains('menu-open')) return;
    hdr.classList.toggle('hide', y > 160 && y > prev + 2);
    if (y < prev - 2 || y < 160) hdr.classList.remove('hide');
    prev = y;
  });

  /* Menu mobile. */
  const btn = document.querySelector<HTMLButtonElement>('[data-menu-btn]');
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  if (btn && menu) {
    const set = (open: boolean) => {
      menu.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Fermer' : 'Menu';
      document.documentElement.classList.toggle('menu-open', open);
      lockScroll(open);
      if (open) menu.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
    };
    btn.addEventListener('click', () => set(!menu.classList.contains('open')));
    menu.addEventListener('click', e => { if ((e.target as Element).closest('a')) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); btn.focus(); } });
  }

  /* Curseur « Voir » : uniquement au survol des photos, positionné à chaque
     événement sans aucun lissage (zéro retard sur la souris). */
  const cur = document.querySelector<HTMLElement>('.cursor');
  if (cur && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let on = false, x = -200, y = -200;
    const set = (hit: boolean) => { if (hit !== on) { on = hit; cur.classList.toggle('on', on); } };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      cur.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      set(!!(e.target as Element).closest?.('[data-cursor]'));
    }, { passive: true });
    // En défilant, la photo sous la souris change sans que la souris bouge.
    onScroll(() => { if (x > 0) set(!!document.elementFromPoint(x, y)?.closest('[data-cursor]')); });
    document.documentElement.addEventListener('pointerleave', () => set(false));
    addEventListener('blur', () => set(false));
  }

  /* Copier l'adresse email. */
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(b => {
    const label = b.textContent;
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy!); } catch { return; }
      b.textContent = b.dataset.copied || label; b.classList.add('ok');
      setTimeout(() => { b.textContent = label; b.classList.remove('ok'); }, 2200);
    });
  });
}
