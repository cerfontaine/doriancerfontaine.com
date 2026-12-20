/**
 * Variantes responsive générées au build (AVIF + WebP + JPEG de repli).
 * Les fichiers sont nommés avec une empreinte de contenu (/_astro/…) et
 * servis avec un cache immuable d'un an. Les originaux ne sont jamais servis.
 */
import { getImage } from 'astro:assets';
import type { Photo } from './photos';

export interface Sources { avif: string; webp: string; jpg: string; src: string }

/** Vignettes de grille : légères (480 à 1200 px selon la place occupée). */
export const GRID_WIDTHS = [480, 800, 1200];
/** Bandeaux pleine largeur et hero. */
export const WIDE_WIDTHS = [800, 1200, 1600, 2400, 3200];
/** Lightbox : un mobile prend ~1200-1600 px, un écran 4K ~3200 px. */
export const HD_WIDTHS = [1200, 1600, 2400, 3200];

const QUALITY = { avif: 52, webp: 76, jpg: 80 };

export async function sources(photo: Photo, widths: number[], fallback = 800): Promise<Sources> {
  const width = Math.min(fallback, photo.width);
  const jpgWidths = [...new Set([width, ...widths.filter(w => w === 800 || w === 1600)])];
  const [avif, webp, jpg] = await Promise.all([
    getImage({ src: photo.src, width, widths, format: 'avif', quality: QUALITY.avif }),
    getImage({ src: photo.src, width, widths, format: 'webp', quality: QUALITY.webp }),
    getImage({ src: photo.src, width, widths: jpgWidths, format: 'jpg', quality: QUALITY.jpg }),
  ]);
  return { avif: avif.srcSet.attribute, webp: webp.srcSet.attribute, jpg: jpg.srcSet.attribute, src: jpg.src };
}

export const gridSources = (p: Photo) => sources(p, GRID_WIDTHS, 800);
export const wideSources = (p: Photo) => sources(p, WIDE_WIDTHS, 1600);
export const hdSources = (p: Photo) => sources(p, HD_WIDTHS, 1600);

/** Image de partage 1200×630 (Open Graph / Twitter), recadrée au centre. */
export async function ogImage(p: Photo, site: URL | string) {
  const img = await getImage({ src: p.src, width: 1200, height: 630, fit: 'cover', position: 'center', format: 'jpg', quality: 82 });
  return new URL(img.src, site).href;
}
