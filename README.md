# AI Benchmark Agentic

Chatgesteuerte Benchmark-Umgebung für Coding-Modelle. Ein Coordinator bereitet Läufe im T3-Code-Chat vor, ein schlanker Hub zeigt Ergebnisse und Bewertungen im Tailscale-Netz. Die Plattform ist als erste vollständige Version umgesetzt. Benchmark-Läufe selbst sind gesperrt, weil die T3-Delegation keine nachweisbare Betriebssystem-Isolation für den Modellprozess bietet.

## Stand

| Bereich | Status |
|---|---|
| Aufgaben und Snapshots | vorhanden, Prompts unverändert |
| Laufverwaltung | vorhanden, getrennte Arbeitsordner und IDs |
| Bewertung und Feedback | vorhanden, getrennt und mit Verlauf |
| Sandbox für erzeugten Code | 3060 nachgewiesen; auf 3070 durch AppArmor blockiert |
| Hub im Tailnet | vorhanden, Port 4310 |
| Statische Ergebnisvorschau | vorhanden, eigene Origin mit CSP |
| Benchmark-Ausführung | gesperrt, Modell-Isolation nicht nachgewiesen |
| Automatischer Modellstart | bewusst nicht implementiert |

Der Hub startet keine Benchmarks per Knopfdruck. Konfiguration und Bewertung bleiben im T3-Chat.

## Schnellstart

```bash
node bin/bench.mjs doctor
node bin/bench.mjs tasks
node bin/bench.mjs isolation probe
node bin/bench.mjs hub
```

Nach `scripts/install-cli.sh` steht der Befehl als `bench` in `~/.local/bin` bereit.

Ohne Tailscale bindet der Hub an `127.0.0.1`. Im Flottenbetrieb erkennt er die Tailscale-IPv4 automatisch und lauscht nur dort.

## Befehle

```text
bench doctor                  Umgebung, Nachweis und Sperren prüfen
bench tasks                   Aufgaben in prompts/ auflisten
bench prepare                 Lauf vorbereiten, ohne zu starten
bench list                    Läufe auflisten
bench show <id>               Lauf anzeigen
bench import <id> --from DIR  Ergebnis übernehmen
bench evaluate <id>           Coordinator-Note setzen
bench feedback <id>           Persönliche Note setzen
bench findings <id>           Befunde und Regelverstöße festhalten
bench status <id> <status>    Laufstatus setzen
bench publish <id> | --all    Ergebnis prüfen und veröffentlichen
bench preview start|stop|status|list
bench hub [status|url]        Hub starten oder prüfen
bench isolation probe|status  Sandbox prüfen
```

## Daten

- `.data/` ist lokal und nicht im Repository. Dort liegen Lauf-Workspaces, Vorschau-Logs und der Isolationsnachweis.
- `results/` ist veröffentlicht. `bench publish` kopiert nur geprüfte Dateien und schreibt ein Manifest mit Hashes.
- `prompts/` bleibt die Quelle der Aufgaben. Jeder Lauf speichert einen bytegleichen Snapshot mit SHA-256.
- `config/bench.config.json` enthält Ports, Limits und Prüfregeln.

## Grenzen

Die Sandbox schützt ausgeführten Code vor Host-Dateien, Netzwerk und fremden Prozessen. Sie schützt nicht den T3-Modellprozess: `delegate_task` kennt nur `shared` und `worktree` als Checkout-Modi, keine Betriebssystem-Grenze. Deshalb werden keine Benchmark-Läufe gestartet. Details und Prüfprotokoll stehen in [docs/ISOLATION.md](docs/ISOLATION.md).

Die Ergebnisvorschau dient nur statischen Builds mit `index.html`. Dynamische Dev-Server und `npm install` sind in dieser Version nicht freigeschaltet. Veröffentlichte Läufe enthalten keine Build-Ordner, Abhängigkeiten oder Secrets.

## Dokumentation

- [Architektur](docs/ARCHITECTURE.md)
- [Isolation und Prüfverfahren](docs/ISOLATION.md)
- [Datenmodell und Veröffentlichung](docs/DATA.md)
- [Hub und Tailscale](docs/HUB.md)
- [Betrieb und Wiederherstellung](docs/OPERATIONS.md)
- [Tests](docs/TESTING.md)
- [Release-Vertrag](docs/RELEASING.md)

## Voraussetzungen

- Node.js 22 oder neuer
- Linux mit unprivilegierten User-Namespaces für die Sandbox
- systemd-User-Scopes für Ressourcenlimits
- Tailscale für den Flottenzugriff

Keine npm-Abhängigkeiten. Tests laufen mit `npm test`.
