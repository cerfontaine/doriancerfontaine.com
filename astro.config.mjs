// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://doriancerfontaine.com',
  // Cache des variantes d'images, versionné (.cache/assets) : Cloudflare n'encode
  // que les nouvelles photos au lieu de tout régénérer (20 min max par build).
  cacheDir: './.cache',
  // URL propres sans barre finale : /sport, /a-propos (Cloudflare sert sport.html sur /sport).
  trailingSlash: 'never',
  build: {
    format: 'file',
    // Le CSS est petit : il est intégré à chaque page pour supprimer une requête bloquante.
    inlineStylesheets: 'always',
  },
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
      config: {
        avif: { effort: 4, chromaSubsampling: '4:2:0' },
        webp: { effort: 4, smartSubsample: true },
        jpeg: { mozjpeg: true, progressive: true },
      },
    },
  },
  devToolbar: { enabled: false },
  prefetch: false,
  compressHTML: true,
});
