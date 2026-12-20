/**
 * Manifeste des photos, construit au build en lisant photos/<catégorie>/.
 * Déposer un fichier dans un dossier suffit : dimensions, ratio, format,
 * ordre (numéro du nom de fichier) et couleurs de chargement sont calculés ici.
 */
import type { ImageMetadata } from 'astro';
import path from 'node:path';
import sharp from 'sharp';
import categoriesData from '../data/categories.json';
import overridesData from '../data/photos.json';
import exifData from '../data/exif.json';
import siteData from '../data/site.json';
import { photoId, photoNumber, comparePhotoFiles, slugify } from '../../scripts/lib/shared.mjs';

export type Kind = 'landscape' | 'portrait' | 'cinematic' | 'square';

export interface Exif {
  camera?: string; lens?: string; focal?: string; aperture?: string;
  shutter?: string; iso?: string; date?: string; film?: boolean;
}

export interface Photo {
  id: string;
  n: number | null;
  file: string;
  folder: string;
  category: string;
  src: ImageMetadata;
  width: number;
  height: number;
  ratio: number;
  kind: Kind;
  alt: string;
  caption?: string;
  place?: string;
  exif?: Exif;
  fsPath: string;
}

export interface Category {
  folder: string;
  slug: string;
  label: string;
  tagline: string;
  intro: string;
  seoTitle: string;
  metaDescription: string;
  cover?: string;
  photos: Photo[];
}

interface Override { alt?: string; caption?: string; place?: string }

const modules = import.meta.glob<{ default: ImageMetadata }>(
  '/photos/*/*.{jpg,jpeg,png,webp,avif,tif,tiff,JPG,JPEG,PNG,WEBP,AVIF,TIF,TIFF}',
  { eager: true },
);

const overrides = overridesData as Record<string, Override | string>;
const exifs = exifData as Record<string, Exif>;

export function kindOf(ratio: number): Kind {
  if (ratio >= 2) return 'cinematic';
  if (ratio >= 1.15) return 'landscape';
  if (ratio <= 0.87) return 'portrait';
  return 'square';
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function build() {
  const configured = categoriesData as Omit<Category, 'photos'>[];
  const byFolder = new Map<string, Category>();
  configured.forEach(c => byFolder.set(c.folder, { ...c, photos: [] }));

  const entries = Object.entries(modules).map(([key, mod]) => {
    const [, , folder, file] = key.split('/');
    return { key, folder, file, img: mod.default };
  });
  entries.sort((a, b) => a.folder.localeCompare(b.folder) || comparePhotoFiles(a.file, b.file));

  for (const { key, folder, file, img } of entries) {
    let cat = byFolder.get(folder);
    if (!cat) {
      // Nouveau dossier sans configuration : il apparaît quand même, avec un libellé automatique.
      const label = capitalize(folder.replace(/[-_]+/g, ' '));
      cat = {
        folder, slug: slugify(folder), label, tagline: '', intro: '',
        seoTitle: `${label} · Photographies`, metaDescription: `${label} : photographies de Dorian Cerfontaine, photographe à Liège.`,
        photos: [],
      };
      byFolder.set(folder, cat);
    }
    const id = photoId(cat.slug, file);
    const ov = overrides[id];
    const o: Override = typeof ov === 'object' && ov ? ov : {};
    // Lire les dimensions via `clone` : toute autre lecture sur l'objet importé
    // marque l'image comme « utilisée telle quelle » et Astro publierait alors
    // la version maîtresse 3200 px dans dist/ en plus des variantes.
    const meta = (img as ImageMetadata & { clone?: ImageMetadata }).clone ?? img;
    const ratio = meta.width / meta.height;
    const n = photoNumber(file);
    cat.photos.push({
      id, n, file, folder, category: cat.slug, src: img,
      width: meta.width, height: meta.height, ratio, kind: kindOf(ratio),
      alt: o.alt || `${cat.label} : photographie de Dorian Cerfontaine${n !== null ? `, n° ${n}` : ''}`,
      caption: o.caption, place: o.place, exif: exifs[id],
      fsPath: path.join(process.cwd(), key.slice(1)),
    });
  }
  return [...byFolder.values()].filter(c => c.photos.length > 0);
}

const categories = build();
const all = categories.flatMap(c => c.photos);
const byId = new Map(all.map(p => [p.id, p]));

export const getCategories = () => categories;
export const getCategory = (slug: string) => categories.find(c => c.slug === slug);
export const getAllPhotos = () => all;
export const getPhoto = (id: string) => byId.get(id);
export const getPhotos = (ids: string[]) => ids.map(id => byId.get(id)).filter((p): p is Photo => !!p);
export const categoryOf = (p: Photo) => categories.find(c => c.slug === p.category)!;
export const coverOf = (c: Category) => (c.cover && byId.get(c.cover)) || c.photos[0];

export const site = {
  hero: byId.get(siteData.hero) ?? all.find(p => p.kind === 'cinematic') ?? all[0],
  neon: getPhotos(siteData.neon),
  selection: getPhotos(siteData.selection),
};

/**
 * Ordre de la galerie « Tout » : les séries s'entrelacent pour varier les sujets,
 * tout en respectant l'ordre des numéros à l'intérieur de chaque série.
 */
export function interleaved(): Photo[] {
  const queues = categories.map(c => [...c.photos]);
  const total = all.length;
  const out: Photo[] = [];
  const taken = queues.map(() => 0);
  while (out.length < total) {
    // On pioche dans la série la plus « en retard » par rapport à sa taille.
    let best = -1, bestScore = Infinity;
    queues.forEach((q, i) => {
      if (taken[i] >= q.length) return;
      const score = (taken[i] + 1) / q.length;
      if (score < bestScore) { bestScore = score; best = i; }
    });
    out.push(queues[best][taken[best]++]);
  }
  return out;
}

/* ---------- couleurs de chargement (calculées une fois par photo) ---------- */

const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
const colorCache = new Map<string, Promise<string[]>>();

/** Trois couleurs (haut, milieu, bas) pour un fond de chargement en dégradé. */
export function placeholderColors(p: Photo): Promise<string[]> {
  let pr = colorCache.get(p.id);
  if (!pr) {
    pr = sharp(p.fsPath, { failOn: 'none' })
      .rotate().resize(1, 3, { fit: 'fill' }).removeAlpha().raw().toBuffer()
      .then(buf => [0, 1, 2].map(i => toHex(buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2])))
      .catch(() => ['#1a1916', '#1a1916', '#1a1916']);
    colorCache.set(p.id, pr);
  }
  return pr;
}

export async function placeholderCss(p: Photo) {
  const [a, b, c] = await placeholderColors(p);
  return `--c:${b};--ph:linear-gradient(${a},${b},${c})`;
}

/* ---------- textes dérivés ---------- */

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function formatMonth(ym?: string) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return m ? `${MONTHS[m - 1]} ${y}` : String(y);
}

/** « Nikon D3 · 110 mm · ƒ/2.8 · 1/200 s · ISO 900 » */
export function exifLine(e?: Exif, film = 'Argentique') {
  if (!e) return '';
  // Espaces insécables dans chaque valeur : la ligne ne se coupe qu'entre deux réglages.
  return [e.film ? film : e.camera, e.focal, e.aperture, e.shutter, e.iso].filter(Boolean)
    .map(s => s!.replace(/ /g, '\u00a0')).join(' · ');
}

export function ratioLabel(r: number) {
  const known: [number, string][] = [[2.39, '2.39 : 1'], [1.5, '3 : 2'], [2 / 3, '2 : 3'], [1.25, '5 : 4'], [0.8, '4 : 5'], [16 / 9, '16 : 9'], [1, '1 : 1'], [5 / 3, '5 : 3']];
  const hit = known.find(([v]) => Math.abs(v - r) / v < 0.02);
  return hit ? hit[1] : `${r.toFixed(2)} : 1`;
}

/** Matériel le plus utilisé, relevé dans les fiches techniques. */
export function topCameras(limit = 3) {
  const count = new Map<string, number>();
  for (const p of all) if (p.exif?.camera) count.set(p.exif.camera, (count.get(p.exif.camera) || 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([c]) => c);
}
