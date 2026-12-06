# Tests

## Befehle

```bash
npm test
npm run check
node bin/bench.mjs doctor
```

`npm test` nutzt den Node-Testrunner. Es gibt keine externen Testabhängigkeiten.

## Abdeckung

| Bereich | Testdatei | Geprüft |
|---|---|---|
| Aufgaben | `test/tasks.test.mjs` | Titel, Hashes, bytegleicher Snapshot, alle Prompts |
| Läufe | `test/runs.test.mjs` | IDs, Wiederholungen, Snapshot, Regeln, Regelprüfung, Status, getrennte Noten, Verlauf, Import |
| Veröffentlichung | `test/publish.test.mjs` | Ausschlüsse, Geheimnisse, Limits, Symlinks, Manifest, Pfadausbruch |
| Hub | `test/hub.test.mjs` | Laufliste, Filter, persönliche Bewertungen, unveränderte veröffentlichte Läufe, Health, XSS-Escaping, CSP, CSRF, 404 |
| Vorschau | `test/preview.test.mjs` | Start, Header, Pfadausbruch, Stop, dist-Vorrang |
| Markdown | `test/markdown.test.mjs` | Escaping, Code, Listen, sichere Links |

## Stand 30.11.2026

| Prüfung | 3060 | 3070 |
|---|---|---|
| `npm test` | 24 bestanden | 24 bestanden |
| Hub-Health | geprüft | geprüft |
| Vorschau Start/Stop | geprüft | geprüft |

## Manuelle Prüfung im T3-Browser

1. Eigenen Hub auf einem freien Port starten, nicht den Nutzer-Hub.
2. Mit `preview_open` die Übersicht öffnen.
3. Filter, Detailseite und Regelanzeige prüfen.
4. Mobile Breite prüfen.
5. Konsole auf Fehler prüfen.
6. Screenshot für den Bericht.
7. Tab schließen und Testserver beenden.

Der Hub braucht für die Sichtprüfung keine echten Benchmark-Ergebnisse. Ein temporärer Demo-Lauf in einem separaten Datenverzeichnis reicht und wird nicht veröffentlicht.

## Nicht getestet

- Ein echter Benchmark-Lauf mit einem externen Modell.
- Technische Verhinderung von Regelverstößen. Es gibt keine Isolation; nur die nachträgliche Prüfung.
- Dynamische Dev-Server-Vorschau, `npm install` und WebSockets.
- Browser-Exploits und GPU-Seitenkanäle.
- Gleichzeitige Schreibzugriffe mehrerer Koordinatoren auf denselben Lauf.
- Große Ergebnisse über 25 MB.
- Windows und macOS.
- Tailscale-Ausfall während einer Vorschau.

## CI

`.github/workflows/ci.yml` prüft auf Ubuntu mit Node 22 die Tests und die Laufumgebung mit `bench doctor --json`.
