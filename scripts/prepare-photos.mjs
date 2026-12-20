#!/usr/bin/env node
/**
 * Prépare les photos publiées dans photos/<catégorie>/ :
 *  - redresse selon l'orientation EXIF et convertit en sRGB ;
 *  - réduit à 3200 px sur le plus grand côté (jamais d'agrandissement) ;
 *  - supprime TOUTES les métadonnées (EXIF, GPS, IPTC, XMP, numéro de série) ;
 *  - garde au passage une fiche technique propre (boîtier, focale, réglages)
 *    dans src/data/exif.json, affichée dans la lightbox.
 *
 * Une photo déjà préparée n'est jamais retraitée (pas de perte de qualité).
 *
 *   npm run photos                              → traite ce qui doit l'être dans photos/
 *   node scripts/prepare-photos.mjs --staged    → mode hook git (appelé avant chaque commit)
 *   node scripts/prepare-photos.mjs --import img → import initial depuis un dossier d'originaux
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import exifReader from 'exif-reader';
import { IMAGE_EXT, MASTER_MAX, photoId, cleanExif, slugify } from './lib/shared.mjs';

const ROOT = process.cwd();
const PHOTOS = path.join(ROOT, 'photos');
const EXIF_FILE = path.join(ROOT, 'src', 'data', 'exif.json');
// Correspondance des anciens noms de dossiers lors de l'import initial.
const IMPORT_MAP = { event: 'evenementiel', pro: 'corporate', professionel: 'corporate' };

const args = process.argv.slice(2);
const mode = args.includes('--staged') ? 'staged' : args.includes('--import') ? 'import' : 'all';

let exifStore = existsSync(EXIF_FILE) ? JSON.parse(await fs.readFile(EXIF_FILE, 'utf8')) : {};
let exifDirty = false;

async function inspect(file) {
  const m = await sharp(file, { failOn: 'none' }).metadata();
  const long = Math.max(m.width || 0, m.height || 0);
  const needs = long > MASTER_MAX || !!m.exif || !!m.icc || !!m.xmp || !!m.iptc
    || m.format !== 'jpeg' || (m.orientation && m.orientation !== 1);
  return { m, needs };
}

/** Écrit la version publiée de `input` dans `output` et mémorise sa fiche technique sous `id`. */
async function master(input, output, id) {
  const buf = await fs.readFile(input);
  const meta = await sharp(buf, { failOn: 'none' }).metadata();
  if (meta.exif) {
    try {
      const info = cleanExif(exifReader(meta.exif));
      if (info) { exifStore[id] = info; exifDirty = true; }
    } catch { /* EXIF illisible : on l'ignore, il sera supprimé de toute façon */ }
  }
  const out = await sharp(buf, { failOn: 'none' })
    .rotate()
    .resize({ width: MASTER_MAX, height: MASTER_MAX, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer({ resolveWithObject: true });
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, out.data);
  return { before: buf.length, after: out.data.length, w: out.info.width, h: out.info.height };
}

const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const mb = n => (n / 1048576).toFixed(1) + ' Mo';
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });

async function walk(dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p));
    else if (IMAGE_EXT.test(e.name)) out.push(p);
  }
  return out;
}

/** Traite un fichier de photos/ en place (ou en .jpg si le format change). */
async function processInPlace(file) {
  const { needs } = await inspect(file);
  if (!needs) return null;
  const category = path.basename(path.dirname(file));
  const target = file.replace(/\.[^.]+$/, '.jpg');
  const r = await master(file, target + '.tmp', photoId(category, path.basename(target)));
  await fs.rename(target + '.tmp', target);
  if (target !== file) await fs.unlink(file);
  console.log(`  ${rel(target)}  ${mb(r.before)} → ${mb(r.after)}  (${r.w}×${r.h}, métadonnées supprimées)`);
  return { file, target };
}

if (mode === 'import') {
  const src = path.resolve(ROOT, args[args.indexOf('--import') + 1] || 'img');
  let n = 0, before = 0, after = 0;
  for (const e of await fs.readdir(src, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const category = IMPORT_MAP[e.name.toLowerCase()] || slugify(e.name);
    for (const f of (await fs.readdir(path.join(src, e.name))).filter(f => IMAGE_EXT.test(f))) {
      const id = photoId(category, f);
      const out = path.join(PHOTOS, category, `${id}.jpg`);
      if (existsSync(out)) continue;
      const r = await master(path.join(src, e.name, f), out, id);
      n++; before += r.before; after += r.after;
      process.stdout.write(`\r  ${n} photos importées (${mb(before)} → ${mb(after)})   `);
    }
  }
  console.log(`\n✔ Import terminé : ${n} photos dans photos/.`);
} else if (mode === 'staged') {
  let staged = [];
  try { staged = git('diff', '--cached', '--name-only', '--diff-filter=AM', '-z', '--', 'photos/').split('\0').filter(f => IMAGE_EXT.test(f)); }
  catch { process.exit(0); }
  if (staged.length) console.log(`Préparation des photos (${staged.length} fichier·s indexé·s)…`);
  for (const f of staged) {
    const abs = path.join(ROOT, f);
    if (!existsSync(abs)) continue;
    const done = await processInPlace(abs);
    if (!done) continue;
    if (done.target !== done.file) git('rm', '--cached', '-q', '--', f);
    git('add', '--', rel(done.target));
  }
} else {
  if (!existsSync(PHOTOS)) { console.log('Aucun dossier photos/.'); process.exit(0); }
  let count = 0;
  for (const f of await walk(PHOTOS)) if (await processInPlace(f)) count++;
  console.log(count ? `✔ ${count} photo·s préparée·s.` : '✔ Toutes les photos sont déjà prêtes.');
}

if (exifDirty) {
  const sorted = Object.fromEntries(Object.entries(exifStore).sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true })));
  await fs.mkdir(path.dirname(EXIF_FILE), { recursive: true });
  await fs.writeFile(EXIF_FILE, JSON.stringify(sorted, null, 2) + '\n');
  if (mode === 'staged') git('add', '--', rel(EXIF_FILE));
}
