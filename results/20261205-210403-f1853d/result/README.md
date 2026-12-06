# TERRAKERN

Ein vollständiger 2D-Sandbox-Klon im Terraria-Stil für den Browser: unendliche Welt, Blöcke abbauen und bauen, Survival- und Kreativmodus, Monster, ein Boss, PvP-Duell, NPC-Dorf und Speicherung im localStorage.

Keine Abhängigkeiten, kein Build-Schritt – reines HTML, CSS und JavaScript (ES-Module) mit Canvas 2D. Alle Texturen und Sprites werden beim Start prozedural gezeichnet.

## Starten

```bash
npm run dev
```

Dann <http://localhost:4000> öffnen. Ein `npm install` ist nicht nötig, es gibt keine Abhängigkeiten. Der Port lässt sich über die Umgebungsvariable `PORT` ändern.

## Steuerung

| Taste | Aktion |
| --- | --- |
| A / D | Laufen |
| Leertaste | Springen · im Kreativmodus: hochfliegen |
| S | Im Kreativmodus: sinken |
| Linke Maus | Abbauen / Angreifen |
| Rechte Maus | Block platzieren |
| 1–0 / Mausrad | Hotbar wählen |
| E | Mit NPCs sprechen · Altar benutzen |
| M | Survival / Kreativ umschalten |
| P | PvP-Duell starten oder beenden |
| F | Bauen & Rezepte |
| I | Inventar (Survival) / Block-Palette (Kreativ) |
| H | Hilfe |
| Esc | Pause, Speichern, Laden |

## Was drin ist

- **Unendliche Welt**: deterministische Chunk-Generierung in alle Richtungen, mit Biomen (Wald, Wüste, Schnee), Höhlen, Erzen, Bäumen und einer tiefen Glut-Zone.
- **Bauen & Abbauen**: 19 Tile-Typen, Platzierungsregeln, Drops als aufsammelbare Items, 30 Inventarplätze.
- **Survival**: Herzen, Kontaktschaden, Fallschaden, langsame Heilung, Erze für bessere Werkzeuge.
- **Kreativ**: Fliegen, unverwundbar, keine Herzen, Blöcke sofort abbrechen, Block-Palette mit unendlich vielen Blöcken.
- **Monster**: Schleime, Zombies, Fledermäuse, Dämonenaugen und Skelette mit eigener KI, Tag-/Nacht-Spawns und Angriffen.
- **PvP-Duell**: `P` ruft einen bewaffneten Rivalen herbei; beide können Schaden nehmen, ein Punktestand zeigt Kills und Tode.
- **Bosskampf**: Das Auge des Sturms wird am Altar beschworen, kämpft in drei Phasen, schießt Projektile, ruft Diener und lässt Beute fallen.
- **Animationen**: Lauf- und Sprunganimationen, Werkzeugschwünge, Abbau-Risse, Partikel, Trefferblitze, Boden- und Boss-Schatten.
- **NPCs & Dorf**: Startdorf mit Guide, Händlerin und Schmied, die das Spiel in Dialogen erklären.
- **Progression**: Aufträge, Erfahrungsstufen, herstellbare Werkzeugstufen vom Kupfer bis zur Wächterklinge.
- **Speichern**: drei Welten-Slots plus Autosave alle 30 Sekunden im localStorage. Gespeichert werden nur Weltänderungen, Spielerstand, Inventar, Quests und Zeit.
- **Tag/Nacht, Beleuchtung, Wetteroptik**: Lichtausbreitung in Höhlen, Fackelschein, Sonne, Mond, Sterne, Wolken und Parallax-Berge.

## Projektstruktur

```
index.html          Einstieg
style.css           Vollbild-Canvas
server.mjs          Dev-Server auf Port 4000 (nur Node-Standardbibliothek)
src/main.js         Bootstrap und Frame-Schleife
src/game.js         Spiellogik, Steuerung, Quests, Speichern
src/world.js        Chunks, Terrain, Höhlen, Dorf, Modifikationen
src/entities.js     Spieler, Monster, NPCs, Rivale, Boss, Projektile, Drops
src/render.js       Himmel, Chunks, Beleuchtung, Entities, Effekte
src/ui.js           HUD, Hotbar, Dialoge, Menüs, Titelbildschirm
src/art.js          Prozedurale Pixel-Texturen und Sprites
src/tiles.js        Tile-Registry
src/items.js        Items, Inventar und Rezepte
src/util.js         Mathe, Noise und Helfer
src/save.js         localStorage-Slots
src/audio.js        Synthetische Soundeffekte (WebAudio)
src/input.js        Tastatur und Maus
```

## Tests

```bash
npm test
```

Die Tests laufen ohne Browser mit Node und prüfen Weltgenerierung, Bewegung, Bergbau, Platzieren, Speichern/Laden, Moduswechsel, PvP, Boss und Quests.
