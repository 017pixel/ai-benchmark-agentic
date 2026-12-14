# DUO — Zwei Farben. Null Ausreden.

Eine interaktive Website zum Thema **Beschränkung als Designprinzip**.
Die komplette Seite — Hintergrund, Schrift, Linien, Muster, Animationen —
besteht aus exakt zwei Farben:

| Rolle | Hexcode | Name |
| --- | --- | --- |
| Tiefe | `#0E0E0E` | Farbe 01 |
| Signal | `#CCFF00` | Farbe 02 |

Keine Zwischentöne, keine Verläufe, keine weiteren Farbtöne.
Tiefe entsteht allein durch Muster (Punkte, Streifen, Karo, Raster, Wellen),
Dichte, Winkel und Bewegung.

## Start

```bash
npm install
npm run dev
```

Danach läuft die Seite auf <http://localhost:5173>
(freier Port per Umgebungsvariable: `PORT=8080 npm run dev`).

Das Projekt braucht **keine Abhängigkeiten** — der Dev-Server ist ein
kleiner Node-eigener HTTP-Server (`server.mjs`), `npm install` ist daher
optional, aber Teil des üblichen Ablaufs.

## Farb-Audit

```bash
npm run audit:colors
```

Der Prüfer in `scripts/audit-colors.mjs` durchsucht den gesamten Code nach
Hexcodes, Farbfunktionen und Farbnamen und meldet jede Abweichung.
Ergebnis auf dieser Seite: genau zwei unterschiedliche Farben — bestanden.

## Was die Seite zeigt

- **Hero** mit animierter Punktwelle auf Canvas, die auf den Mauszeiger reagiert,
  und Buchstaben, die sich in der Nähe des Zeigers strecken und heben.
- **Manifest** mit Wort-für-Wort-Enthüllung beim Scrollen und drei Regeln.
- **Labor**: ein interaktiver Muster-Spielplatz mit fünf Mustern
  (Punkte, Streifen, Karo, Raster, Wellen), Reglern für Dichte, Winkel und
  Tempo, Farbtausch, Bewegungs-Schalter, Zufallsmodus und 3D-Neigung.
- **Arbeiten**: vier Plakat-Muster, die per Klick ins Labor geladen werden.
- **Beweis**: hochzählende Statistiken und ein Farb-Audit-Panel,
  das den kompletten Farb-Bestand auflistet.
- **Globales „Farben drehen“**: tauscht die Rollen der beiden Farben
  auf der ganzen Seite — der Bestand bleibt immer bei zwei.
- Eigener Cursor, magnetische Buttons, Scroll-Fortschritt, Laufschrift-Bänder
  und ein rotierendes Siegel — alles nur mit den zwei Hexcodes.

## Dateien

- `index.html` — Struktur und Inhalte
- `styles.css` — Design, Muster, Animationen (Farbdefinitionen in `:root`)
- `main.js` — Interaktionen, Canvas, Labor-Logik
- `server.mjs` — Dev-Server ohne Abhängigkeiten
- `scripts/audit-colors.mjs` — automatische Zwei-Farben-Prüfung

## Barrierefreiheit

- Semantische Struktur, fokussierbare Bedienelemente mit sichtbarem Fokus,
  `prefers-reduced-motion` reduziert alle Animationen,
  der eigene Cursor erscheint nur auf Geräten mit feinem Zeiger.
