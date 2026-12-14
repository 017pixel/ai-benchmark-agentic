# Pixelterra

Ein vollständiger 2D-Terraria-Klon für den Browser – ohne Abhängigkeiten, nur Node zum Ausliefern.

## Start

```bash
npm run dev
```

Dann im Browser öffnen: **http://localhost:4000**

## Was drin ist

- **Laufen, Springen, Sprinten** (A/D, W/Leertaste, Shift), Schwerkraft und Sturzschaden im Überleben
- **Bauen & Abbauen**: Linksklick abbauen/kämpfen, Rechtsklick bauen, Hotbar mit 1–0 oder Mausrad, Q wechselt den Bau-Block
- **Zwei Modi mit F wechselbar**: Überleben (Herzen, Schaden, Abbau braucht Zeit mit Riss-Animation und passendem Werkzeug) und Creative (Fliegen mit W/S, keine Herzen, kein Schaden, Sofort-Abbau)
- **Monster**: Schleime tagsüber, Zombies, Skelette mit Knochen-Wurf und Spinnen nachts, Fledermäuse in Höhlen – alle greifen an
- **PvP mit V**: Rex erscheint als Duell-Gegner (KI), lokal steuerbar mit Pfeiltasten (Pfeil runter schlägt zu); Punktestand wird gespeichert
- **Boss**: „Auge der Nacht" – fliegender Boss mit Phasen, Projektilen und Lebensbalken; rufbar mit G (Nacht-Auge aus dem Handwerk) oder am Altar im Dorf
- **Werkzeug-Animationen**: Schwingende Arme mit Spitzhacke, Axt, Schaufel und Schwert in 5 Stufen (Holz → Stein → Eisen → Gold → Diamant)
- **Texturen & Schatten**: Prozedural gezeichnete Pixel-Texturen für jeden Block, Tag/Nacht-Zyklus mit Sonne/Mond, dunkle Höhlen, Fackel-Licht und Bodenschatten unter jedem Wesen
- **Höhlen & unendliche Welt**: Chunk-basierte Generierung ohne Ende nach links/rechts, Höhlensysteme, Erze in wachsender Tiefe (Kohle → Eisen → Gold → Diamant), Wüsten, Schneefelder, Bäume
- **Fortschritt**: Vom Dorf-Start über Handwerk (C) bis zum Diamant-Schwert; die Aufgaben-Anzeige führt durchs Spiel
- **Startdorf mit NPCs**: Mara (Bürgermeisterin), Bram (Bergmann), Lina (Heilerin) und Finn (Kundschafter) mit Dialogen [E] und Belohnungen
- **Speichern im localStorage**: Mehrere Welten mit Namen und Seed anlegen, laden, löschen; Autosave alle 25 Sekunden

## Steuerung kurz

A/D laufen · W/Leertaste springen · Shift sprinten · Linksklick abbauen/kämpfen · Rechtsklick bauen · E reden · C Handwerk · F Modus · V PvP · G Boss · Q Bau-Block · Enter speichern · M Ton

## Technik

Vanilla HTML/CSS/JavaScript auf Canvas, Node-Server (`server.mjs`) auf Port 4000. Keine Datenbank, keine Build-Schritte, keine externen Assets.
