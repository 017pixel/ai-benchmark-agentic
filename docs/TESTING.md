# Tests

## Befehle

```bash
npm test
npm run check
node bin/bench.mjs doctor
node bin/bench.mjs isolation probe
```

`npm test` nutzt den Node-Testrunner. Es gibt keine externen Testabhängigkeiten.

## Abdeckung

| Bereich | Testdatei | Geprüft |
|---|---|---|
| Aufgaben | `test/tasks.test.mjs` | Titel, Hashes, bytegleicher Snapshot, alle Prompts |
| Läufe | `test/runs.test.mjs` | IDs, Wiederholungen, Snapshot, Status, getrennte Noten, Verlauf, Import |
| Veröffentlichung | `test/publish.test.mjs` | Ausschlüsse, Geheimnisse, Limits, Symlinks, Manifest, Pfadausbruch |
| Hub | `test/hub.test.mjs` | Übersicht, Detail, Health, XSS-Escaping, CSP, CSRF, 404 |
| Vorschau | `test/preview.test.mjs` | Nachweis, Start, Header, Pfadausbruch, Stop, dist-Vorrang |
| Sandbox | `test/sandbox.test.mjs` | Ausführung, Host-Pfade, Netzwerk |
| Markdown | `test/markdown.test.mjs` | Escaping, Code, Listen, sichere Links |

## Stand 30.11.2026

| Prüfung | 3060 | 3070 |
|---|---|---|
| `npm test` | 27 bestanden | 25 bestanden, 2 Sandbox-Tests übersprungen |
| `bench isolation probe` | bestanden | nicht möglich, AppArmor blockiert User-Namespaces |
| Sandbox-Nachweis | gültig bis 30.12.2026 | kein Nachweis |
| Hub-Health | geprüft | geprüft |
| Vorschau Start/Stop | geprüft | gesperrt, kein Nachweis |

Die Sandbox-Tests werden übersprungen, wenn `unshare` oder User-Namespaces auf der Maschine nicht funktionieren. Das ist eine ehrliche Teilprüfung, kein bestandener Nachweis.

## Manuelle Prüfung im T3-Browser

1. Eigenen Hub auf einem freien Port starten, nicht den Nutzer-Hub.
2. Mit `preview_open` die Übersicht öffnen.
3. Filter, Detailseite, Isolation-Seite prüfen.
4. Mobile Breite prüfen.
5. Konsole auf Fehler prüfen.
6. Screenshot für den Bericht.
7. Tab schließen und Testserver beenden.

Der Hub braucht für die Sichtprüfung keine echten Benchmark-Ergebnisse. Ein temporärer Demo-Lauf in einem separaten Datenverzeichnis reicht und wird nicht veröffentlicht.

## Nicht getestet

- Ein echter Benchmark-Lauf. Die Modell-Isolation fehlt.
- Dynamische Dev-Server-Vorschau, `npm install` und WebSockets.
- Browser-Exploits und GPU-Seitenkanäle.
- Gleichzeitige Schreibzugriffe mehrerer Koordinatoren auf denselben Lauf.
- Große Ergebnisse über 25 MB.
- Windows und macOS. Die Sandbox ist Linux-spezifisch.
- Tailscale-Ausfall während einer Vorschau.

## CI

`.github/workflows/ci.yml` läuft `npm test` auf Ubuntu mit Node 22. Die Sandbox-Tests überspringen sich, wenn GitHub keine User-Namespaces erlaubt. Der Isolationsnachweis wird in der CI nicht erzeugt; er ist hostgebunden und gehört nicht in ein öffentliches Repository.
