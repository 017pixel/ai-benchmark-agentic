# AI Benchmark Agentic

Chatgesteuerte Benchmark-Umgebung für Coding-Modelle. Ein Coordinator bereitet Läufe im T3-Code-Chat vor, startet das getestete Modell mit einer strikten Arbeitsanweisung und prüft danach, ob es sich daran gehalten hat. BBench zeigt Ergebnisse und Bewertungen im Tailscale-Netz.

Die Arbeitsregeln sind eine klare Anweisung an das Modell, keine technische Isolation. Es gibt keine Sandbox und keinen Nachweis, der eine Betriebssystem-Grenze behauptet. Diese Grenze wird offen dokumentiert.

## Stand

| Bereich | Status |
|---|---|
| Aufgaben und Snapshots | bytegleicher Aufgabentext je Lauf |
| Laufverwaltung | vorhanden, getrennte Arbeitsordner und IDs |
| Arbeitsregeln | strikte Anweisung im Prompt und als Datei im Laufordner |
| Regelprüfung | Coordinator prüft nach dem Lauf und hält das Urteil fest |
| Bewertung und Feedback | vorhanden, getrennt und mit Verlauf |
| BBench im Tailnet | Läufe filtern, Ergebnisse öffnen und persönlich bewerten |
| Statische Ergebnisvorschau | vorhanden, eigene Origin mit CSP |
| Benchmark-Ausführung | im T3-Chat, ohne automatischen Start |
| Technische Isolation | nicht vorhanden, absichtlich |

Konfiguration, Ausführung und Coordinator-Bewertung laufen im T3-Chat. Persönliche Bewertungen lassen sich auch direkt in den Laufdetails in BBench eintragen.

## Schnellstart

```bash
node bin/bench.mjs doctor
node bin/bench.mjs tasks
node bin/bench.mjs hub
```

Nach `scripts/install-cli.sh` steht der Befehl als `bench` in `~/.local/bin` bereit.

Ohne Tailscale bindet der Hub an `127.0.0.1`. Im Flottenbetrieb erkennt er die Tailscale-IPv4 automatisch und lauscht nur dort.

## Befehle

```text
bench doctor                  Umgebung und Konfiguration prüfen
bench tasks                   Aufgaben in prompts/ auflisten
bench prepare                 Lauf vorbereiten, ohne zu starten
bench list                    Läufe auflisten
bench show <id>               Lauf anzeigen
bench import <id> --from DIR  Ergebnis übernehmen
bench evaluate <id>           Coordinator-Note setzen
bench feedback <id>           Persönliche Note setzen
bench findings <id>           Befunde und Regelverstöße festhalten
bench rules <id>              Regelprüfung festhalten
bench status <id> <status>    Laufstatus setzen
bench publish <id> | --all    Ergebnis prüfen und veröffentlichen
bench preview start|stop|status|list
bench hub [status|url]        Hub starten oder prüfen
```

## Daten

- `.data/` ist lokal und nicht im Repository. Dort liegen Lauf-Workspaces und Vorschau-Logs.
- `results/` ist veröffentlicht. `bench publish` kopiert nur geprüfte Dateien und schreibt ein Manifest mit Hashes.
- `prompts/` bleibt die Quelle der Aufgaben. Jeder Lauf speichert einen bytegleichen Snapshot mit SHA-256.
- `config/bench.config.json` enthält Ports und Grenzen.

## Grenzen

Die Arbeitsregeln stehen im Prompt und in `workspace/REGELN.md`. Sie verbieten fremde Ordner, Secrets und andere Läufe. Ein Modell kann sie trotzdem ignorieren; niemand verhindert das technisch. Der Coordinator prüft nach dem Lauf die Spuren und hält `eingehalten`, `verletzt` oder `unklar` fest. Das ist eine ehrliche Bewertung, kein Schutzversprechen.

Die Ergebnisvorschau dient nur statischen Builds mit `index.html`. Dynamische Dev-Server und `npm install` sind nicht freigeschaltet. Veröffentlichte Läufe enthalten keine Build-Ordner, Abhängigkeiten oder Secrets.

## Dokumentation

- [Architektur](docs/ARCHITECTURE.md)
- [Datenmodell und Veröffentlichung](docs/DATA.md)
- [Hub und Tailscale](docs/HUB.md)
- [Betrieb und Wiederherstellung](docs/OPERATIONS.md)
- [Tests](docs/TESTING.md)
- [Release-Vertrag](docs/RELEASING.md)

## Voraussetzungen

- Node.js 22 oder neuer
- systemd-User-Dienste für den Hub
- Tailscale für den Flottenzugriff

Keine npm-Abhängigkeiten. Tests laufen mit `npm test`.
