# Pixelporträts

Browser-Anwendung mit drei detaillierten Pixelporträts in exakt 256 × 256 Pixeln:
ein Mann, eine Frau und Albert Einstein als berühmte Person. Jeder Kopf ist
leicht angewinkelt (3/4-Ansicht) dargestellt.

## Start

```bash
npm install
npm run dev
```

Dann die lokale Adresse aus dem Terminal öffnen (Standard: `http://127.0.0.1:5173`).

## Technik

- Die Bilder werden im Browser per Canvas auf 256 × 256 gemalt
  (Hautschattierung, Haarsträhnen, Augen, Bartschatten, Falten).
- Danach werden die Farben mit Bayer-Dither und Quantisierung reduziert,
  damit ein echtes Pixelbild entsteht.
- Die Anzeige erfolgt mit `image-rendering: pixelated`, sodass einzelne
  Pixel klar erkennbar bleiben. Über die Buttons lässt sich die Größe
  (256 / 384 / 512) umschalten, ein 16er-Raster einblenden und jedes
  Porträt als PNG in 256 × 256 herunterladen.
