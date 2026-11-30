# Architektur

## Überblick

```text
T3-Chat
  Coordinator-Skill
        │
        ├── bench tasks / prepare ──────► .data/runs/<id>/
        │                                   run.json, task.md, workspace/
        │
        ├── T3-Delegation ──────────────► gesperrt: keine Modell-Isolation
        │
        ├── bench import ◄────────────── Ergebnisordner
        │        │
        │        ├── bench evaluate / feedback
        │        └── bench publish ─────► results/<id>/
        │                                   run.json, task.md, result/, manifest.json
        │
        └── git commit/push ────────────► GitHub ──► zweiter Server
                                                         │
                                                         ▼
                                              Hub auf Tailscale :4310
                                                         │
                                                         └── statische Vorschau :4400–4499
```

## Komponenten

| Komponente | Datei | Aufgabe |
|---|---|---|
| CLI | `bin/bench.mjs`, `src/cli.mjs` | Laufverwaltung, Bewertung, Veröffentlichung, Hub, Isolation |
| Aufgaben | `src/core/tasks.mjs` | Prompts lesen, Titel, Byte-Snapshot, SHA-256 |
| Läufe | `src/core/runs.mjs` | IDs, Status, Wiederholungen, Bewertungen, Import |
| Veröffentlichung | `src/core/publish.mjs` | Geheimnisprüfung, Limits, Manifest, `results/index.json` |
| Sandbox | `scripts/sandbox.sh`, `src/core/sandbox.mjs` | Namespaces, Prüfprotokoll, Nachweis |
| Vorschau | `src/preview/server.mjs`, `src/core/preview.mjs` | statischer Server, Ports, Start/Stop |
| Hub | `src/hub/server.mjs`, `src/hub/render.mjs`, `src/hub/assets/` | Übersicht, Detail, Isolation, API |
| Coordinator | `.agents/skills/benchmark-coordinator/SKILL.md` | Ablauf im T3-Chat |
| Hub-Betrieb | `.agents/skills/benchmark-hub/SKILL.md` | Dienst, Tailscale, Sichtprüfung |
| Dienst | `deploy/ai-benchmark-hub.service`, `scripts/hub-service.sh` | User-Unit, Bindung an Tailscale |

## Datenfluss

1. Der Coordinator liest eine Aufgabe aus `prompts/` und prüft die gewählte Modellkombination mit den T3-Tools.
2. `bench prepare` legt pro Wiederholung einen eigenen Lauf an: eigene ID, eigener Ordner, eigener Snapshot, eigener Status. Es wird nichts gestartet.
3. Nach einem Lauf importiert `bench import` das Ergebnis in den Lauf. Der Coordinator hält Befunde, Fehler und Unbekanntes fest.
4. Coordinator-Note und persönliche Note werden getrennt gespeichert. Beide haben einen Verlauf.
5. `bench publish` prüft Dateien und Inhalte, kopiert nur erlaubte Dateien und schreibt ein Manifest. Danach folgen Diff-Prüfung, Commit und Push.
6. Der andere Server zieht `results/` per Git. Sein Hub liest lokale und veröffentlichte Läufe zusammen.
7. Eine statische Vorschau wird nur gestartet, wenn auf dem Server ein gültiger Sandbox-Nachweis liegt und der Lauf ein `index.html` enthält.

## Grenzen

| Grenze | Umsetzung | Nachgewiesen |
|---|---|---|
| Modellprozess | T3-Delegation, Checkout `shared` oder `worktree` | nein |
| Erzeugter Code | User-, Mount-, PID-, Netzwerk-, UTS-Namespace und chroot | ja, pro Server |
| Ressourcen | systemd-Scope mit MemoryMax, CPUQuota, TasksMax, Timeout | ja, pro Server |
| Browser-Vorschau | eigene Origin, CSP, keine CORS-Freigabe, CSRF-Token im Hub | ja, lokal getestet |
| Hub-Zugang | Bindung an Tailscale-IPv4, kein LAN- oder Internet-Listener | im Flottenbetrieb geprüft |
| Veröffentlichung | Dateinamen-, Inhalts- und Größenprüfung, Manifest | ja, Tests |

Der Modellprozess ist die offene Grenze. Deshalb gibt es keinen automatischen Start und keinen `delegate_task`-Aufruf für Benchmarks. Der Sandbox-Nachweis ist ausdrücklich auf `generated-code` beschränkt. Siehe [ISOLATION.md](ISOLATION.md).

## Entscheidungen

- Keine npm-Abhängigkeiten. Der Hub und die CLI laufen mit Node-Bordmitteln. Das senkt Angriffsfläche und Wartung.
- JSON statt Datenbank. Läufe sind klein, versionierbar und ohne Dienst lesbar. Große Ergebnisse werden nicht ins Repository übernommen.
- Server-gerendertes HTML. Kein Client-Framework, keine externe Schrift, keine externen Assets. Der Hub funktioniert ohne Build.
- Statische Vorschau statt Dev-Server. Ein Dev-Server würde `npm install` und damit Netzwerk und Abhängigkeiten brauchen. Das ist ein eigener Isolationstest und nicht Teil dieser Version.
- Ein Hub pro Server, Datenabgleich über Git. Kein gemeinsamer Schreibzugriff, keine stillen Überschreibungen.
- Der Hub ist lesend. Aktionen im Hub sind auf Start/Stop der lokalen Vorschau begrenzt.
