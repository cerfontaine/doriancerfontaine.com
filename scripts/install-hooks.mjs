/**
 * Installé par « npm install » (script prepare) : ajoute un hook git
 * pre-commit qui prépare automatiquement les photos ajoutées dans photos/
 * (redimensionnement à 3200 px, suppression des métadonnées et du GPS).
 * Ne fait rien en intégration continue ni hors d'un dépôt git.
 */
import { existsSync, mkdirSync, writeFileSync, chmodSync } from 'node:fs';

if (process.env.CI || process.env.CF_PAGES || !existsSync('.git')) process.exit(0);
mkdirSync('.git/hooks', { recursive: true });
const hook = '#!/bin/sh\n# Généré par scripts/install-hooks.mjs\nnode scripts/prepare-photos.mjs --staged || exit 1\n';
writeFileSync('.git/hooks/pre-commit', hook);
try { chmodSync('.git/hooks/pre-commit', 0o755); } catch {}
console.log('Hook pre-commit installé (préparation automatique des photos).');
