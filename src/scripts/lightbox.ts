/**
 * Lightbox : ouverture animée depuis la vignette (FLIP, transform seul),
 * vignette déjà en cache affichée floutée tout de suite, HD en fondu dès
 * qu'elle est décodée. Indicateur de chargement après 300 ms seulement.
 * Préchargement : photos voisines + survol prolongé (desktop), jamais en
 * mode « économie de données ». URL partageable (#identifiant), le retour
 * arrière du navigateur ferme. Gestes : swipe, glisser vers le bas pour
 * fermer, double-tap / double-clic et pincement pour zoomer.
 */
import { lockScroll, reduce } from './motion';

interface Item {
  id: string; w: number; h: number; alt: string; cap: string; cat: string; place: string; exif: string;
  avif: string; webp: string; jpg: string; src: string; c: string;
}
type Fmt = 'avif' | 'webp' | 'jpg';
interface Rect { x: number; y: number; w: number; h: number }

const EASE = 'cubic-bezier(.19, 1, .22, 1)';
const pad3 = (n: number) => String(n).padStart(3, '0');
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function initLightbox() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-lb]');
  const data = document.getElementById('lb-data');
  if (!dialog || !data) return;
  const list: Item[] = JSON.parse(data.textContent || '[]');
  if (!list.length) return;
  const index = new Map(list.map((it, i) => [it.id, i]));
  const n = list.length;

  const q = <T extends HTMLElement>(k: string) => dialog.querySelector<T>(`[data-lb-${k}]`)!;
  const stage = q('stage'), frame = q('frame'), zoomEl = q('zoom'), load = q('load');
  const low = q<HTMLImageElement>('low');
  const bg = dialog.querySelector<HTMLElement>('.lb-bg')!;
  const ui = { count: q('count'), title: q('title'), cap: q('cap'), place: q('place'), exif: q('exif') };
  const closeBtn = q<HTMLButtonElement>('close');
  q('hd').remove();
  let hd: HTMLImageElement | null = null;

  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const thrifty = () => !!conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || '');

  /* Format effectivement servi par le navigateur (lu sur une image déjà affichée). */
  let fmt: Fmt | null = null;
  const format = (): Fmt => {
    if (fmt) return fmt;
    for (const img of document.querySelectorAll<HTMLImageElement>('picture img')) {
      const s = img.currentSrc;
      if (s) return (fmt = /\.avif(\?|$)/.test(s) ? 'avif' : /\.webp(\?|$)/.test(s) ? 'webp' : 'jpg');
    }
    return 'webp';
  };

  const linkFor = (id: string) => document.querySelector<HTMLAnchorElement>(`a[data-id="${CSS.escape(id)}"]`);
  const visibleRect = (el: Element | null) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return null;
    if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
    return r;
  };

  /* Place disponible : marges pour les barres du haut et du bas. */
  const fit = (it: Item): Rect => {
    const vw = stage.clientWidth || innerWidth, vh = stage.clientHeight || innerHeight;
    const mobile = vw <= 760;
    const mx = mobile ? 0 : Math.max(24, vw * 0.035);
    const mt = mobile ? 60 : 66, mb = mobile ? 92 : 66;
    const aw = vw - 2 * mx, ah = vh - mt - mb;
    const s = Math.min(aw / it.w, ah / it.h);
    const w = it.w * s, h = it.h * s;
    return { x: (vw - w) / 2, y: mt + (ah - h) / 2, w, h };
  };

  /* Chargeurs HD : un <img> hors DOM par photo et par taille d'affichage. */
  const cache = new Map<string, HTMLImageElement>();
  const loader = (it: Item, width: number) => {
    const sizes = `${Math.ceil(width)}px`;
    const key = `${it.id}|${sizes}`;
    let img = cache.get(key);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.alt = it.alt;
      img.draggable = false;
      img.sizes = sizes;
      img.srcset = it[format()];
      img.src = it.src;
      cache.set(key, img);
      if (cache.size > 16) cache.delete(cache.keys().next().value!);
    }
    return img;
  };
  const ready = (img: HTMLImageElement) =>
    img.decode().catch(() => (img.complete && img.naturalWidth ? undefined
      : new Promise<void>(res => { img.addEventListener('load', () => res(), { once: true }); img.addEventListener('error', () => res(), { once: true }); })));
  const preload = (i: number) => { if (!thrifty()) { const it = list[(i + n) % n]; loader(it, fit(it).w); } };

  /* ---------- état ---------- */
  let idx = 0, isOpen = false, closing = false, pushed = false, ignorePop = false, token = 0;
  let rect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let z = 1, tx = 0, ty = 0, hdWidth = 0;
  let hidden: HTMLElement | null = null;
  let loadTimer = 0;

  const hide = (el: HTMLElement | null) => {
    if (hidden && hidden !== el) hidden.style.visibility = '';
    hidden = el;
    if (el) el.style.visibility = 'hidden';
  };
  const placeFrame = () => {
    frame.style.width = `${rect.w}px`;
    frame.style.height = `${rect.h}px`;
    frame.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
  };
  const applyZoom = () => {
    zoomEl.style.transform = z > 1.001 ? `translate3d(${tx}px, ${ty}px, 0) scale(${z})` : '';
    dialog.classList.toggle('zoomed', z > 1.001);
  };
  const clampPan = () => {
    const vw = stage.clientWidth, vh = stage.clientHeight, W = rect.w * z, H = rect.h * z;
    if (z <= 1.001) { tx = ty = 0; return; }
    tx = clamp(tx, Math.min(0, vw - W) - rect.x, Math.max(0, vw - W) - rect.x);
    ty = clamp(ty, Math.min(0, vh - H) - rect.y, Math.max(0, vh - H) - rect.y);
  };
  const zoomAt = (z2: number, x: number, y: number) => {
    const cx = (x - rect.x - tx) / z, cy = (y - rect.y - ty) / z;
    z = z2; tx = x - rect.x - cx * z; ty = y - rect.y - cy * z;
    clampPan(); applyZoom();
  };
  const animateZoom = () => {
    if (reduce) return;
    zoomEl.style.transition = `transform .55s ${EASE}`;
    setTimeout(() => { zoomEl.style.transition = ''; }, 560);
  };
  const resetZoom = (animated = false) => {
    if (animated && z > 1.001) animateZoom();
    z = 1; tx = ty = 0; applyZoom();
  };

  /* En zoom, on recharge une version plus définie si nécessaire. */
  const upgrade = async () => {
    const it = list[idx], want = rect.w * Math.min(z, 3);
    if (z <= 1.05 || want <= hdWidth * 1.1) return;
    const tok = token, img = loader(it, want);
    await ready(img);
    if (tok !== token || !isOpen) return;
    img.classList.add('lb-hd', 'ready');
    hd ? hd.replaceWith(img) : zoomEl.append(img);
    hd = img; hdWidth = want;
  };

  /* ---------- affichage d'une photo ---------- */
  async function render(i: number) {
    idx = (i + n) % n;
    const it = list[idx], tok = ++token;
    resetZoom();
    rect = fit(it);
    placeFrame();
    frame.style.setProperty('--ph', it.c);

    const thumb = linkFor(it.id)?.querySelector('img');
    if (thumb?.complete && thumb.naturalWidth) low.src = thumb.currentSrc || thumb.src;
    else low.removeAttribute('src');

    ui.count.textContent = `${pad3(idx + 1)} / ${pad3(n)}`;
    ui.title.textContent = it.cat;
    ui.cap.textContent = it.cap;
    ui.place.textContent = it.place;
    ui.exif.textContent = it.exif;

    hd?.classList.remove('ready');
    hd?.remove();
    hd = null;
    clearTimeout(loadTimer);
    load.classList.remove('on');
    const img = loader(it, rect.w);
    if (!(img.complete && img.naturalWidth)) loadTimer = window.setTimeout(() => load.classList.add('on'), 300);
    await ready(img);
    if (tok !== token) return;
    clearTimeout(loadTimer);
    load.classList.remove('on');
    img.classList.add('lb-hd');
    img.classList.remove('ready');
    zoomEl.append(img);
    void getComputedStyle(img).opacity;
    img.classList.add('ready');
    hd = img; hdWidth = rect.w;
    preload(idx + 1); preload(idx - 1);
  }

  function go(dir: number) {
    if (!isOpen || closing) return;
    stage.getAnimations().forEach(a => a.cancel());
    stage.style.transform = '';
    render(idx + dir);
    hide(null);
    history.replaceState({ lb: list[idx].id }, '', `#${list[idx].id}`);
    if (!reduce) stage.animate(
      [{ transform: `translate3d(${dir * 48}px, 0, 0)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 480, easing: EASE },
    );
  }

  function open(id: string, trigger: HTMLElement | null, push: boolean) {
    const i = index.get(id);
    if (i === undefined) return;
    if (isOpen) { if (i !== idx) go(i - idx); return; }
    isOpen = true;
    dialog.classList.remove('ui-off', 'zoomed');
    dialog.showModal();
    lockScroll(true);
    render(i);
    const from = visibleRect(trigger);
    if (from && !reduce) {
      frame.animate([
        { transform: `translate3d(${from.left}px, ${from.top}px, 0) scale(${from.width / rect.w}, ${from.height / rect.h})` },
        { transform: `translate3d(${rect.x}px, ${rect.y}px, 0)` },
      ], { duration: 720, easing: EASE });
      hide(trigger);
    } else if (!reduce) {
      frame.animate([
        { transform: `translate3d(${rect.x}px, ${rect.y + 24}px, 0)`, opacity: 0 },
        { transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`, opacity: 1 },
      ], { duration: 520, easing: EASE });
    }
    requestAnimationFrame(() => dialog.classList.add('show'));
    closeBtn.focus({ preventScroll: true });
    if (push) { history.pushState({ lb: id }, '', `#${id}`); pushed = true; }
  }

  function doClose() {
    if (!isOpen || closing) return;
    closing = true;
    clearTimeout(loadTimer);
    load.classList.remove('on');
    resetZoom();
    stage.getAnimations().forEach(a => a.cancel());
    stage.style.transform = '';
    bg.style.opacity = '';
    const link = linkFor(list[idx].id);
    const to = visibleRect(link);
    dialog.classList.remove('show');
    const anim = to && !reduce
      ? (hide(link), frame.animate([
        { transform: `translate3d(${rect.x}px, ${rect.y}px, 0)` },
        { transform: `translate3d(${to.left}px, ${to.top}px, 0) scale(${to.width / rect.w}, ${to.height / rect.h})` },
      ], { duration: 620, easing: EASE, fill: 'forwards' }))
      : frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduce ? 1 : 320, easing: 'ease-out', fill: 'forwards' });
    anim.finished.catch(() => {}).then(() => {
      dialog.close();
      anim.cancel();
      hide(null);
      hd?.remove(); hd = null;
      low.removeAttribute('src');
      token++;
      isOpen = closing = false;
      lockScroll(false);
      link?.focus({ preventScroll: true });
    });
  }

  /* Fermeture demandée par l'interface : on revient aussi en arrière dans l'historique. */
  function requestClose() {
    if (!isOpen || closing) return;
    doClose();
    if (pushed) { pushed = false; ignorePop = true; history.back(); }
    else history.replaceState(null, '', location.pathname + location.search);
  }

  /* ---------- déclencheurs ---------- */
  document.addEventListener('click', e => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-id]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!index.has(a.dataset.id!)) return;
    e.preventDefault();
    open(a.dataset.id!, a, true);
  });

  addEventListener('popstate', e => {
    if (ignorePop) { ignorePop = false; return; }
    const h = decodeURIComponent(location.hash.slice(1));
    if (index.has(h)) {
      if (isOpen) { const i = index.get(h)!; if (i !== idx) go(i - idx); }
      else { open(h, linkFor(h), false); pushed = !!(e.state as { lb?: string } | null)?.lb; }
    } else if (isOpen) { pushed = false; doClose(); }
  });

  dialog.addEventListener('cancel', e => { e.preventDefault(); requestClose(); });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  closeBtn.addEventListener('click', requestClose);
  q('prev').addEventListener('click', () => go(-1));
  q('next').addEventListener('click', () => go(1));

  let resizeRaf = 0;
  addEventListener('resize', () => {
    if (!isOpen) return;
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => { resetZoom(); rect = fit(list[idx]); placeFrame(); });
  });

  /* Survol prolongé d'une vignette (desktop) : on précharge sa HD. */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let ht = 0;
    document.addEventListener('pointerover', e => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-id]');
      if (!a || a.contains(e.relatedTarget as Node)) return;
      clearTimeout(ht);
      ht = window.setTimeout(() => { const i = index.get(a.dataset.id!); if (i !== undefined) preload(i); }, 220);
    });
    document.addEventListener('pointerout', e => {
      const a = (e.target as Element).closest?.('a[data-id]');
      if (a && !a.contains(e.relatedTarget as Node)) clearTimeout(ht);
    });
  }

  /* ---------- gestes ---------- */
  const pts = new Map<number, { x: number; y: number }>();
  type G =
    | { k: 'pinch'; d0: number; z0: number; cx: number; cy: number }
    | { k: 'pan'; x0: number; y0: number; tx0: number; ty0: number }
    | { k: 'swipe'; x0: number; y0: number; axis: '' | 'x' | 'y'; dx: number; dy: number }
    | null;
  let g: G = null;
  let down = { x: 0, y: 0, t: 0, moved: false };
  let lastTap = { x: 0, y: 0, t: 0 };
  let tapTimer = 0;
  let lastType = 'mouse';

  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const startSingle = (x: number, y: number, type: string) => {
    if (z > 1.001) g = { k: 'pan', x0: x, y0: y, tx0: tx, ty0: ty };
    else g = type === 'mouse' ? null : { k: 'swipe', x0: x, y0: y, axis: '', dx: 0, dy: 0 };
  };

  stage.addEventListener('pointerdown', e => {
    if (!isOpen || closing || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stage.setPointerCapture(e.pointerId);
    lastType = e.pointerType;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    zoomEl.style.transition = '';
    if (pts.size === 1) {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      startSingle(e.clientX, e.clientY, e.pointerType);
    } else if (pts.size === 2) {
      if (g?.k === 'swipe') { stage.style.transform = ''; bg.style.opacity = ''; }
      const m = two();
      g = { k: 'pinch', d0: m.d, z0: z, cx: (m.x - rect.x - tx) / z, cy: (m.y - rect.y - ty) / z };
      down.moved = true;
    }
  });

  stage.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
    if (!g) return;
    if (g.k === 'pinch' && pts.size >= 2) {
      const m = two();
      z = clamp(g.z0 * (m.d / g.d0), 0.85, 5);
      tx = m.x - rect.x - g.cx * z; ty = m.y - rect.y - g.cy * z;
      applyZoom();
    } else if (g.k === 'pan') {
      tx = g.tx0 + e.clientX - g.x0; ty = g.ty0 + e.clientY - g.y0;
      clampPan(); applyZoom();
    } else if (g.k === 'swipe') {
      g.dx = e.clientX - g.x0; g.dy = e.clientY - g.y0;
      if (!g.axis && Math.hypot(g.dx, g.dy) > 10) g.axis = Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y';
      if (g.axis === 'x') stage.style.transform = `translate3d(${g.dx}px, 0, 0)`;
      else if (g.axis === 'y') {
        const dy = Math.max(0, g.dy);
        stage.style.transform = `translate3d(0, ${dy}px, 0)`;
        bg.style.opacity = String(0.98 * (1 - Math.min(1, dy / (stage.clientHeight * 0.6))));
      }
    }
  });

  const snapBack = () => {
    if (!reduce) stage.animate([{ transform: stage.style.transform || 'none' }, { transform: 'none' }], { duration: 380, easing: EASE });
    stage.style.transform = '';
    bg.style.opacity = '';
  };

  const endPointer = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    const cur = g;
    if (cur?.k === 'pinch') {
      if (pts.size === 1) { const [p] = [...pts.values()]; g = { k: 'pan', x0: p.x, y0: p.y, tx0: tx, ty0: ty }; }
      else g = null;
      if (pts.size === 0) {
        if (z < 1.08) resetZoom(true);
        else { animateZoom(); clampPan(); applyZoom(); upgrade(); }
      }
      return;
    }
    if (pts.size) return;
    g = null;
    const dt = performance.now() - down.t;
    if (cur?.k === 'swipe' && cur.axis) {
      const vw = stage.clientWidth;
      if (cur.axis === 'x') {
        if (Math.abs(cur.dx) > vw * 0.16 || Math.abs(cur.dx) / dt > 0.5) go(cur.dx < 0 ? 1 : -1);
        else snapBack();
      } else if (cur.dy > 110 || cur.dy / dt > 0.6) requestClose();
      else snapBack();
      return;
    }
    if (cur?.k === 'pan' && down.moved) return;
    if (e.type === 'pointerup' && !down.moved && dt < 320) tap(e);
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  const onImage = (x: number, y: number) => {
    const r = frame.getBoundingClientRect(), W = r.width * z, H = r.height * z;
    const left = r.left + (z > 1.001 ? tx : 0), top = r.top + (z > 1.001 ? ty : 0);
    return x >= left && x <= left + W && y >= top && y <= top + H;
  };
  const toggleZoom = (x: number, y: number) => {
    animateZoom();
    if (z > 1.001) { resetZoom(); return; }
    const it = list[idx];
    zoomAt(clamp(it.w / rect.w / Math.max(1, devicePixelRatio * 0.75), 2, 3.5), x, y);
    upgrade();
  };
  function tap(e: PointerEvent) {
    const { clientX: x, clientY: y } = e;
    if (e.pointerType === 'mouse') { if (!onImage(x, y)) requestClose(); return; }
    const now = performance.now();
    if (now - lastTap.t < 300 && Math.hypot(x - lastTap.x, y - lastTap.y) < 40) {
      clearTimeout(tapTimer); lastTap.t = 0; toggleZoom(x, y);
    } else {
      lastTap = { x, y, t: now };
      tapTimer = window.setTimeout(() => dialog.classList.toggle('ui-off'), 300);
    }
  }
  stage.addEventListener('dblclick', e => { if (lastType === 'mouse' && onImage(e.clientX, e.clientY)) toggleZoom(e.clientX, e.clientY); });

  /* Pincement au pavé tactile (ctrl + molette) et déplacement à la molette en zoom. */
  let settle = 0;
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey) zoomAt(clamp(z * Math.exp(-e.deltaY * 0.01), 1, 5), e.clientX, e.clientY);
    else if (z > 1.001) { tx -= e.deltaX; ty -= e.deltaY; clampPan(); applyZoom(); }
    else return;
    clearTimeout(settle);
    settle = window.setTimeout(upgrade, 200);
  }, { passive: false });

  /* Lien partagé : /sport#sport-12 ouvre directement la photo. */
  const h = decodeURIComponent(location.hash.slice(1));
  if (index.has(h)) open(h, null, false);
}
