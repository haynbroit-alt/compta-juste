# Compta Juste

Compta Juste est une application web gratuite pour la comptabilité du micro-entrepreneur :
noter une recette en un geste, déposer ses papiers d'un coup (factures, tickets, relevés de banque, avis Urssaf),
tenir son livre des recettes, vérifier ses factures selon la loi, repérer les arnaques (faux RIB, offres déguisées)
et obtenir le chiffre à déclarer à l'Urssaf.

**Aperçu :** https://compta-juste.pages.dev

Les données restent sur l'appareil (stockage du navigateur). Pas de compte. Seules les photos de tickets ou de factures
sont envoyées, une à une, à un service de lecture sur Cloudflare (Workers AI), qui ne les enregistre pas.
L'IA ne fait que lire : tous les calculs et toutes les vérifications sont faits par du code sur l'appareil.

## Contenu

```
public/     l'application (HTML, CSS, JS, PDF.js dans vendor/)
worker/     le Worker Cloudflare de lecture des photos
tools/      scripts qui préparent un déploiement Cloudflare Pages (sans identifiant de compte)
tests/      tests (tests/run_all.sh) et lots de pièces SYNTHÉTIQUES (aucune donnée réelle)
sources/    copies des pages officielles utilisées comme sources des règles
shots/      captures d'écran du mode Aperçu (données fictives)
NOTES.md    journal de travail (mesures, correctifs)
```

## Lancer les tests

Node ≥ 20, Python 3, Playwright + Chromium.

```
tests/run_all.sh
```

## Avertissement

Les résultats sont indicatifs. **Ce n'est pas un conseil juridique ni comptable.**

## Licence

MIT — voir [LICENSE](LICENSE).
