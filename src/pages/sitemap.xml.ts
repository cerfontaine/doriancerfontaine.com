import type { APIRoute } from 'astro';
import { getCategories, site, type Photo } from '../lib/photos';
import { hdSources } from '../lib/images';

/** Sitemap avec extension image : chaque page liste les photos qu'elle montre. */
export const GET: APIRoute = async ({ site: base }) => {
  const origin = base!;
  const today = new Date().toISOString().slice(0, 10);
  const pages: { path: string; priority: string; photos: Photo[] }[] = [
    { path: '/', priority: '1.0', photos: [site.hero, ...site.neon] },
    { path: '/galerie', priority: '0.9', photos: [] },
    ...getCategories().map(c => ({ path: `/${c.slug}`, priority: '0.8', photos: c.photos })),
    { path: '/a-propos', priority: '0.6', photos: [] },
    { path: '/contact', priority: '0.6', photos: [] },
  ];
  const seen = new Set<string>();
  const body = await Promise.all(pages.map(async p => {
    const imgs = await Promise.all(p.photos.filter(ph => !seen.has(ph.id) && seen.add(ph.id)).map(async ph =>
      `    <image:image><image:loc>${new URL((await hdSources(ph)).src, origin).href}</image:loc></image:image>`));
    return `  <url>\n    <loc>${new URL(p.path, origin).href.replace(/\/$/, p.path === '/' ? '/' : '')}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${p.priority}</priority>\n${imgs.join('\n')}${imgs.length ? '\n' : ''}  </url>`;
  }));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
