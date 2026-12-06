# Pixelporträts

Drei detaillierte Pixelporträts auf einem exakten 256 × 256-Raster: ein Mann, eine Frau und Albert Einstein. Alles wird direkt im Browser berechnet – ohne Bilder, ohne externe Schriften, ohne Abhängigkeiten.

## Starten

```bash
npm install
npm run dev
```

Danach `http://127.0.0.1:5173` im Browser öffnen. Ein anderer Port geht über `PORT`, ein anderer Host über `HOST`:

```bash
PORT=8080 npm run dev
```

## Bedienung

- Ein Klick auf ein Porträt öffnet die große Ansicht.
- In der großen Ansicht wechseln `←` und `→` zwischen den drei Porträts, `Esc` schließt sie.
- Die Porträts werden pixelgenau vergrößert dargestellt, damit jeder Bildpunkt sichtbar bleibt.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `src/engine.js` | 256 × 256-Puffer, Rauschen, Flächen, Beleuchtung, Farb-Quantisierung |
| `src/face-kit.js` | Gemeinsame Gesichtsbausteine: Hintergrund, Hals, Schultern, Augen, Brauen, Lippen, Ohren |
| `src/portraits/man.js` | Porträt „Der Mann“ |
| `src/portraits/woman.js` | Porträt „Die Frau“ |
| `src/portraits/einstein.js` | Porträt „Albert Einstein“ |
| `src/portraits.js` | Liste aller Porträts |
| `src/main.js` | Galerie und große Ansicht |
| `server.mjs` | Kleiner statischer Entwicklungsserver (Node, ohne Abhängigkeiten) |

## Technik

Jedes Porträt ist ein kleines Rendering-Programm: Gesichtsform und Frisur werden als Flächen aufgebaut, aus denen eine Höhenkarte entsteht. Aus dieser Höhenkarte berechnet die Engine Normalen und beleuchtet das Gesicht mit einem warmen Hauptlicht und kühlem Umgebungslicht. Anschließend wird das Bild auf eine begrenzte Farbpalette quantisiert und gedithert – daher der Pixel-Look.

Weil jedes Pixel einzeln gesetzt wird, bleibt das Raster exakt 256 × 256. Es gibt keine Skalierung des Quellbildes.

## Vorschau erzeugen

```bash
npm run render
```

Schreibt PNG-Vorschauen und einen Kontaktbogen nach `preview/`. Das ist nur ein Entwicklungswerkzeug, die App braucht es nicht.
