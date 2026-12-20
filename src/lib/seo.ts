/** Données structurées JSON-LD (schema.org). */
import { t } from '../i18n/fr';
import type { Category, Photo } from './photos';

const s = t.site;
const abs = (path: string, site: URL) => new URL(path, site).href;
export const personId = (site: URL) => abs('/#person', site);

export function personLd(site: URL, image?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': personId(site),
    name: s.name,
    givenName: 'Dorian',
    familyName: 'Cerfontaine',
    jobTitle: s.role,
    url: abs('/', site),
    ...(image ? { image } : {}),
    email: `mailto:${s.email}`,
    address: { '@type': 'PostalAddress', addressLocality: s.city, addressCountry: 'BE' },
    sameAs: [s.instagram],
    knowsAbout: ['Photographie de portrait', 'Photographie de mariage', 'Photographie événementielle', 'Photographie corporate', 'Photographie de sport', 'Photographie de voyage'],
  };
}

export function businessLd(site: URL, image: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    '@id': abs('/#studio', site),
    name: `${s.name}, photographe`,
    description: t.home.description,
    url: abs('/', site),
    image,
    email: s.email,
    address: { '@type': 'PostalAddress', addressLocality: s.city, addressRegion: 'Province de Liège', addressCountry: 'BE' },
    areaServed: [{ '@type': 'City', name: 'Liège' }, { '@type': 'Country', name: 'Belgique' }],
    founder: { '@id': personId(site) },
    sameAs: [s.instagram],
    knowsLanguage: 'fr',
  };
}

export function websiteLd(site: URL) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': abs('/#website', site),
    name: s.name,
    url: abs('/', site),
    inLanguage: 'fr-BE',
    publisher: { '@id': personId(site) },
  };
}

export interface LdImage { photo: Photo; url: string }

export function galleryLd(site: URL, opts: { name: string; description: string; path: string; images: LdImage[] }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name: opts.name,
    description: opts.description,
    url: abs(opts.path, site),
    inLanguage: 'fr-BE',
    author: { '@id': personId(site) },
    image: opts.images.map(({ photo, url }) => ({
      '@type': 'ImageObject',
      contentUrl: url,
      width: photo.width,
      height: photo.height,
      caption: photo.alt,
      name: photo.caption || photo.alt,
      creator: { '@type': 'Person', '@id': personId(site), name: s.name },
      creditText: s.name,
      copyrightNotice: `© ${s.name}`,
      ...(photo.exif?.date ? { dateCreated: photo.exif.date } : {}),
      ...(photo.place ? { contentLocation: { '@type': 'Place', name: photo.place } } : {}),
    })),
  };
}

export function breadcrumbLd(site: URL, items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path, site) })),
  };
}

export const categoryPath = (c: Category) => `/${c.slug}`;
