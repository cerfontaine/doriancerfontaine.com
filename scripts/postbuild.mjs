/**
 * Après « astro build » :
 *  1. calcule l'empreinte sha256 de chaque script inline exécutable et
 *     l'inscrit dans la Content-Security-Policy de dist/_headers ;
 *  2. vérifie qu'aucun fichier ne dépasse la limite de Cloudflare Pages
 *     (25 Mio par fichier, 20 000 fichiers) ;
 *  3. en local, retire du cache versionné (.cache/assets) les variantes qui
 *     ne servent plus (photo supprimée ou remplacée).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, unlinkSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk(dist);

const DATA_TYPES = /^(application\/(ld\+)?json|importmap)$/i;
const hashes = new Set();
for (const f of files.filter(f => f.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8');
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    if (/\ssrc\s*=/.test(attrs)) continue;
    const type = attrs.match(/\stype\s*=\s*["']?([^"'\s>]+)/i)?.[1] ?? '';
    if (DATA_TYPES.test(type)) continue;
    hashes.add(`'sha256-${createHash('sha256').update(m[2], 'utf8').digest('base64')}'`);
  }
}
const headersPath = join(dist, '_headers');
const headers = readFileSync(headersPath, 'utf8');
if (!headers.includes('__SCRIPT_HASHES__')) throw new Error('_headers : marqueur __SCRIPT_HASHES__ introuvable');
writeFileSync(headersPath, headers.replace('__SCRIPT_HASHES__', [...hashes].sort().join(' ')));

const LIMIT = 25 * 1024 * 1024;
const big = files.filter(f => statSync(f).size > LIMIT);
if (big.length) throw new Error(`Fichiers > 25 Mio (refusés par Cloudflare Pages) :\n${big.map(f => relative(dist, f)).join('\n')}`);
if (files.length > 20000) throw new Error(`${files.length} fichiers : au-delà de la limite de 20 000 de Cloudflare Pages`);

let pruned = 0;
const cache = fileURLToPath(new URL('../.cache/assets/', import.meta.url));
if (!process.env.CI && !process.env.CF_PAGES && existsSync(cache)) {
  const used = new Set(readdirSync(join(dist, '_astro')));
  for (const f of readdirSync(cache)) if (!used.has(f)) { unlinkSync(join(cache, f)); pruned++; }
}

const total = files.reduce((s, f) => s + statSync(f).size, 0);
console.log(`postbuild : ${hashes.size} empreinte(s) CSP, ${files.length} fichiers, ${(total / 1048576).toFixed(1)} Mio au total, aucun au-delà de 25 Mio.${pruned ? ` ${pruned} variante(s) obsolète(s) retirée(s) du cache.` : ''}`);
