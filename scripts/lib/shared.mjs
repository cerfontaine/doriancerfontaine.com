// Logique partagée entre le script de préparation des photos et le site Astro.
// Garder ce fichier sans dépendance : il est importé des deux côtés.

export const IMAGE_EXT = /\.(jpe?g|png|webp|avif|tiff?)$/i;
export const MASTER_MAX = 3200; // plus grand côté des versions publiées (écrans 4K)

/** Transforme « Événement Été » en « evenement-ete ». */
export function slugify(input) {
  return String(input)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Dernier nombre présent dans le nom de fichier (« sport (12).jpg » → 12), sinon null. */
export function photoNumber(filename) {
  const base = filename.replace(/\.[^.]+$/, '');
  const all = base.match(/\d+/g);
  return all ? Number(all[all.length - 1]) : null;
}

/** Identifiant stable d'une photo, utilisé dans les URL (/sport#sport-12). */
export function photoId(category, filename) {
  const n = photoNumber(filename);
  if (n !== null) return `${category}-${n}`;
  return `${category}-${slugify(filename.replace(/\.[^.]+$/, ''))}`;
}

/** Tri « naturel » : par numéro, puis par nom (les noms sans numéro passent à la fin). */
export function comparePhotoFiles(a, b) {
  const na = photoNumber(a), nb = photoNumber(b);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  if (na === null && nb !== null) return 1;
  if (nb === null && na !== null) return -1;
  return a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' });
}

const MAKES = { 'nikon corporation': 'Nikon', nikon: 'Nikon', fujifilm: 'Fujifilm', canon: 'Canon', sony: 'Sony', panasonic: 'Panasonic', olympus: 'Olympus', leica: 'Leica', ricoh: 'Ricoh', apple: 'Apple' };
const SCANNERS = /ez controller|noritsu|frontier|epson scan|silverfast|vuescan/i;

/**
 * Nettoie la sortie d'exif-reader en une fiche technique lisible.
 * Ne conserve rien de sensible (pas de GPS, pas de numéro de série).
 */
export function cleanExif(raw) {
  if (!raw) return null;
  const img = raw.Image || raw.image || {};
  const ph = raw.Photo || raw.exif || {};
  const makeRaw = String(img.Make || '').trim();
  let model = String(img.Model || '').trim();
  const out = {};

  if (SCANNERS.test(model) || SCANNERS.test(String(img.Software || ''))) {
    out.film = true;
  } else if (model) {
    const make = MAKES[makeRaw.toLowerCase()] || makeRaw.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase());
    model = model.replace(new RegExp('^' + makeRaw + '\\s*', 'i'), '').replace(/^NIKON\s+/i, '').replace(/^FinePix\s+/i, '');
    model = model.replace(/_2$/, 'II').replace(/_3$/, 'III');
    out.camera = (model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`).trim();
  }

  const lens = String(ph.LensModel || '').trim();
  if (lens && !/^-+$/.test(lens)) {
    out.lens = lens.replace(/(\d+)\.0\b/g, '$1').replace(/(\d)\s*mm/g, '$1 mm').replace(/\bf\/(\d)/gi, 'ƒ/$1').replace(/^EF(\d)/, 'EF $1').replace(/\s+/g, ' ');
  }
  if (ph.FocalLength) out.focal = `${Math.round(ph.FocalLength)} mm`;
  if (ph.FNumber) out.aperture = `ƒ/${Number(ph.FNumber.toFixed(1))}`;
  if (ph.ExposureTime) {
    const t = ph.ExposureTime;
    out.shutter = t < 1 ? `1/${Math.round(1 / t)} s` : `${Number(t.toFixed(1))} s`;
  }
  const iso = Array.isArray(ph.ISOSpeedRatings) ? ph.ISOSpeedRatings[0] : (ph.ISOSpeedRatings || ph.PhotographicSensitivity);
  if (iso) out.iso = `ISO ${iso}`;
  const d = ph.DateTimeOriginal || img.DateTime;
  if (d instanceof Date && !isNaN(d)) out.date = d.toISOString().slice(0, 7);
  else if (typeof d === 'string' && /^\d{4}[:-]\d{2}/.test(d)) out.date = d.slice(0, 7).replace(':', '-');
  return Object.keys(out).length ? out : null;
}
