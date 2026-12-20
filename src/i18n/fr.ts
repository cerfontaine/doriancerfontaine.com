/**
 * Tous les textes du site en français.
 * Pour ajouter l'anglais : copier ce fichier en en.ts, traduire, puis créer
 * les pages sous src/pages/en/ (voir README, section « Langues »).
 */
export const fr = {
  lang: 'fr',
  locale: 'fr_BE',
  site: {
    name: 'Dorian Cerfontaine',
    role: 'Photographe',
    city: 'Liège',
    country: 'Belgique',
    email: 'dorian.cerfontaine@duckker.com',
    instagram: 'https://www.instagram.com/doriancerfontaine/',
    instagramHandle: '@doriancerfontaine',
  },
  nav: { gallery: 'Galerie', about: 'À propos', contact: 'Contact', home: 'Accueil', all: 'Tout' },
  a11y: { skip: 'Aller au contenu', menu: 'Menu', close: 'Fermer', prev: 'Photo précédente', next: 'Photo suivante', open: 'Agrandir la photo', zoom: 'Zoomer' },

  home: {
    title: 'Dorian Cerfontaine · Photographe à Liège',
    description: 'Dorian Cerfontaine, photographe à Liège. Portraits, mariages, soirées, entreprises, sport et voyage : des gens avant tout, cadrés comme des plans de cinéma.',
    heroTop: ['Photographies', 'Série Néon · 2025'],
    heroBottom: 'Portrait · Événementiel · Corporate · Sport · Voyage',
    scroll: 'Défiler',
    selectionLabel: 'Sélection',
    lede: 'Des visages, des mariages, des tatamis et des routes lointaines.',
    ledeMute: 'Les secondes qui ne se rejouent pas, cadrées comme des plans de cinéma.',
    neonLabel: 'Séquence',
    neonTitle: 'Néon',
    neonText: 'Des tubes de lumière rouge et verte, un peu de fumée, et une seule règle : que chaque image ressemble à l’arrêt sur image d’un film qui n’existe pas.',
    selectionTitle: 'À l’affiche',
    seeAll: 'Voir toute la galerie',
    aboutLabel: 'Générique',
  },

  gallery: {
    title: 'Galerie · Toutes les photographies',
    description: 'Toutes les photographies de Dorian Cerfontaine, photographe à Liège : portrait, événementiel, corporate, sport et voyage.',
    heading: 'Galerie',
    intro: 'Toutes les séries, dans le désordre organisé des formats. Cliquez sur une image pour la voir en grand.',
    photos: (n: number) => `${n} photographie${n > 1 ? 's' : ''}`,
    next: 'À suivre',
    plan: 'Plan',
  },

  about: {
    title: 'À propos · Dorian Cerfontaine, photographe à Liège',
    description: 'Dorian Cerfontaine, photographe à Liège, passionné de portrait et surtout des gens. Mariages, soirées, entreprises, sport et voyages.',
    heading: 'À propos',
    lead: 'Je m’appelle Dorian. Je vis à Liège et je photographie des gens.',
    body: [
      'Tout a commencé par des portraits, et je n’en suis jamais vraiment sorti. Même quand je couvre un mariage, un tournoi de judo ou une équipe au travail, ce que je cherche, c’est quelqu’un : un regard en coin, un fou rire, une main qui hésite. La seconde d’après, c’est déjà fini. C’est celle-là que je veux.',
      'La photo n’est pas mon métier principal, c’est ma façon de passer du temps avec les gens. Je parle beaucoup, je fais rire (ou j’essaie), et quand tout le monde a oublié l’appareil, je déclenche.',
      'J’aime les lumières qui ont du caractère : un néon rouge à deux heures du matin, un soleil qui se couche sur le désert, une guirlande de Noël. Et j’aime quand une image ressemble à un plan de film.',
    ],
    short: 'Photographe à Liège, passionné de portrait et surtout des gens. Mariages, soirées, entreprises, tatamis et routes lointaines : je cherche toujours la même chose, quelqu’un.',
    more: 'Lire la suite',
    credits: {
      photographer: 'Photographe',
      based: 'Basé à',
      obsession: 'Obsession',
      obsessionValue: 'Les gens',
      subjects: 'Au programme',
      subjectsValue: 'Portraits, mariages, soirées, entreprises, sport, voyages',
      gear: 'Matériel',
    },
    ctaTitle: 'On se rencontre ?',
    ctaText: 'Un portrait, un mariage, une équipe à mettre en lumière, ou juste une idée qui traîne. Écris-moi.',
  },

  contact: {
    title: 'Contact · Dorian Cerfontaine, photographe à Liège',
    description: 'Contacter Dorian Cerfontaine, photographe à Liège : portrait, mariage, événement, entreprise. Par email ou sur Instagram.',
    heading: 'Contact',
    lead: 'Un portrait, un mariage, une équipe à mettre en lumière, ou juste une idée qui traîne ?',
    text: 'Écris-moi en quelques lignes : qui, quoi, quand, où. On en parle autour d’un café, à Liège ou ailleurs.',
    emailLabel: 'Email',
    socialLabel: 'Instagram',
    whereLabel: 'Basé à',
    whereValue: 'Liège, Belgique. Et ailleurs.',
    copy: 'Copier l’adresse',
    copied: 'Adresse copiée',
  },

  footer: {
    end: 'Fin',
    question: 'Une histoire à raconter ?',
    write: 'Écrire à Dorian',
    rights: 'Tous droits réservés',
  },

  notFound: {
    title: 'Plan coupé au montage · Dorian Cerfontaine',
    description: 'Cette page n’existe pas ou plus.',
    heading: 'Coupé au montage',
    text: 'Cette page n’existe pas, ou plus. Le reste du film est par ici.',
    back: 'Retour à l’accueil',
    gallery: 'Voir la galerie',
  },

  lightbox: {
    of: '/',
    film: 'Argentique',
    loading: 'Chargement',
  },
};

export type Dict = typeof fr;
export const t = fr;
