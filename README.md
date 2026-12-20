# doriancerfontaine.com

Portfolio photo de Dorian Cerfontaine, photographe à Liège.
Site statique fait avec [Astro](https://astro.build), hébergé sur Cloudflare Pages.

- Galerie justifiée qui respecte le format réel de chaque photo (aucun recadrage), avec les plans cinémascope 2.39:1 en bandeaux pleine largeur.
- Lightbox : vignette floutée affichée tout de suite, HD en fondu une fois décodée, swipe, zoom au pincement ou au double-tap, liens partageables (`/sport#sport-12`).
- Images en AVIF, WebP et JPEG, en plusieurs largeurs, générées au build. Les originaux ne sont jamais servis et les métadonnées (dont le GPS) sont supprimées.

---

## Ajouter des photos

Les photos du site sont dans `photos/<catégorie>/`. Le nom du dossier, c'est la catégorie.

1. **Copiez la photo** dans le bon dossier, par exemple `photos/portrait/`. Pour la mettre à la fin, nommez-la avec le numéro suivant : `portrait-20.jpg`. JPEG, PNG, WebP, TIFF ou AVIF, en pleine définition, peu importe le poids.
2. **Préparez-la** :
   ```sh
   npm run photos
   ```
   Le script redresse la photo, la réduit à 3200 px sur le plus grand côté, supprime toutes les métadonnées (EXIF, GPS, numéro de série…) et range la fiche technique (boîtier, objectif, réglages) dans `src/data/exif.json`, pour l'afficher dans la lightbox. Une photo déjà préparée n'est jamais retraitée.
   Si vous oubliez cette étape, le hook git s'en charge avant chaque commit.
3. **Décrivez-la (facultatif, mais conseillé pour le référencement)** dans `src/data/photos.json` :
   ```json
   "portrait-20": { "alt": "Une danseuse en robe rouge sous un néon vert", "caption": "Néon", "place": "Liège" }
   ```
   `alt` est le texte lu par les lecteurs d'écran et par Google. `caption` est un titre court et `place` un lieu, tous deux facultatifs.
4. **Vérifiez et publiez** :
   ```sh
   npm run dev       # aperçu sur http://localhost:4321
   git add photos src/data
   git commit -m "Ajout de portrait-20"
   git push          # Cloudflare reconstruit et publie le site en 2 ou 3 minutes
   ```

**Ordre d'affichage.** Les photos sont triées selon le numéro dans le nom du fichier (`-1`, `-2`, … `-10`). Un nom sans numéro est accepté et placé à la fin. La galerie compose ensuite des rangées équilibrées : elle peut décaler une photo de deux ou trois places pour éviter un trou.

**Mettre une photo en avant.** Dans `src/data/site.json` :
- `hero` : la photo d'ouverture de l'accueil (de préférence un format 2.39:1) ;
- `neon` : les plans de la séquence Néon, dans l'ordre ;
- `selection` : les photos de la section « À l'affiche » de l'accueil.

**Supprimer une photo.** Effacez le fichier dans `photos/`, puis sa ligne dans `src/data/photos.json` et dans `site.json` si elle y figure.

> Les originaux de `img/` ne sont **pas** envoyés sur GitHub (dossier ignoré). Gardez-les ailleurs en sauvegarde.

## Ajouter une catégorie

1. Créez le dossier `photos/<nom>/` (minuscules, sans accent ni espace, par exemple `photos/concert/`) et ajoutez-y les photos comme ci-dessus.
2. Ajoutez une entrée dans `src/data/categories.json`. Ce fichier fixe aussi l'ordre des catégories dans le menu :
   ```json
   {
     "folder": "concert",
     "slug": "concert",
     "label": "Concert",
     "tagline": "Scènes & lumières",
     "intro": "Une phrase ou deux pour présenter la série.",
     "seoTitle": "Photographe concert à Liège",
     "metaDescription": "150 caractères environ, pour Google.",
     "cover": "concert-1"
   }
   ```
La page `/concert`, le menu, le sitemap et les données structurées sont générés automatiquement. Un dossier sans entrée dans `categories.json` s'affiche quand même, avec un libellé déduit de son nom.

## Modifier les textes

Tous les textes du site (accueil, à propos, contact, pied de page…) sont dans `src/i18n/fr.ts`. Les textes propres aux catégories sont dans `src/data/categories.json`.

## Langues

Le site est en français et prêt pour une version anglaise :
1. copier `src/i18n/fr.ts` en `src/i18n/en.ts` et traduire ;
2. créer les pages sous `src/pages/en/` en important `en` à la place de `fr` ;
3. ajouter les balises `<link rel="alternate" hreflang>` dans `src/layouts/Base.astro`.

---

## Développement

Prérequis : Node.js 22 ou plus récent.

```sh
npm install        # installe aussi le hook git de préparation des photos
npm run dev        # serveur local
npm run build      # build de production dans dist/
npm run preview    # sert dist/ en local
```

| Dossier / fichier | Rôle |
| --- | --- |
| `photos/` | Photos publiées (versions préparées, 3200 px max, sans métadonnées) |
| `src/data/` | Catégories, textes des photos, mise en avant, fiches EXIF |
| `src/lib/photos.ts` | Lit les dossiers au build : le manifeste est généré, rien à tenir à jour à la main |
| `src/lib/compose.ts` | Composition des rangées justifiées |
| `src/scripts/` | Défilement, curseur, séquence Néon, lightbox |
| `scripts/prepare-photos.mjs` | Préparation des photos (aussi lancé par le hook pre-commit) |
| `scripts/postbuild.mjs` | Empreintes CSP + contrôle des limites Cloudflare |
| `public/_headers`, `public/_redirects` | Cache, en-têtes de sécurité, redirections |

Le premier build génère environ 2 000 variantes d'images et prend plusieurs minutes. Les suivants réutilisent le cache (`node_modules/.astro`).

## Mise en ligne sur Cloudflare Pages

### 1. Connecter le dépôt
1. Tableau de bord Cloudflare, **Workers & Pages**, **Create**, onglet **Pages**, **Connect to Git**.
2. Autoriser GitHub et choisir le dépôt `cerfontaine/doriancerfontaine.com`.
3. Réglages de build :
   - Framework preset : **Astro**
   - Build command : `npm run build`
   - Build output directory : `dist`
   - Variable d'environnement : `NODE_VERSION` = `22` (le fichier `.node-version` suffit en principe, la variable est une sécurité)
4. **Save and Deploy**. Chaque `git push` sur `main` publie ensuite le site. Les autres branches donnent des aperçus.

### 2. Brancher le domaine
1. Si le domaine n'est pas encore géré par Cloudflare : **Add a site**, `doriancerfontaine.com`, puis remplacer les serveurs DNS chez le registrar par ceux indiqués par Cloudflare.
2. Dans le projet Pages, **Custom domains**, **Set up a custom domain** : ajouter `doriancerfontaine.com`, puis `www.doriancerfontaine.com`. Cloudflare crée les enregistrements DNS et le certificat.

### 3. Rediriger www vers le domaine nu
**Rules**, **Redirect Rules**, **Create rule** (ou le modèle « Redirect from WWW to root ») :
- Si : *Hostname* égal à `www.doriancerfontaine.com`
- Alors : *Dynamic redirect*, expression `concat("https://doriancerfontaine.com", http.request.uri.path)`, code **301**, cocher *Preserve query string*.

### 4. Après la mise en ligne
- **SSL/TLS** : mode *Full (strict)*, et activer *Always Use HTTPS*.
- **Google Search Console** : ajouter le domaine et soumettre `https://doriancerfontaine.com/sitemap.xml`.
- **Cloudflare Web Analytics** (facultatif) : si vous l'activez, ajoutez `https://static.cloudflareinsights.com` à `script-src` et `https://cloudflareinsights.com` à `connect-src` dans `public/_headers`. Sans cela, la politique de sécurité (CSP) bloque le script.

---

## Licences

- Photographies : © Dorian Cerfontaine, tous droits réservés.
- Polices : Archivo et Geist Mono, sous licence SIL Open Font License (voir `src/assets/fonts/`).
