# Architektur

## Überblick

```text
T3-Chat
  Coordinator-Skill
        │
        ├── bench tasks / prepare ──────► .data/runs/<id>/
        │                                   run.json, task.md, workspace/
        │
        ├── T3-Delegation ──────────────► Modell mit strikter Arbeitsanweisung
        │                                   nur Aufgabe und eigener Laufordner
        │
        ├── Regelprüfung ◄────────────── Spuren im Lauf und im Projekt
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
| CLI | `bin/bench.mjs`, `src/cli.mjs` | Laufverwaltung, Bewertung, Regelprüfung, Veröffentlichung, Hub |
| Aufgaben | `src/core/tasks.mjs` | Prompts lesen, Titel, Byte-Snapshot, SHA-256 |
| Regeln | `src/core/rules.mjs` | Arbeitsanweisung und Prompt für den Subagenten |
| Läufe | `src/core/runs.mjs` | IDs, Status, Wiederholungen, Bewertungen, Regelprüfung, Import |
| Veröffentlichung | `src/core/publish.mjs` | Geheimnisprüfung, Limits, Manifest, `results/index.json` |
| Vorschau | `src/preview/server.mjs`, `src/core/preview.mjs` | statischer Server, Ports, Start/Stop |
| Hub | `src/hub/server.mjs`, `src/hub/render.mjs`, `src/hub/assets/` | Übersicht, Detail, API |
| Coordinator | `.agents/skills/benchmark-coordinator/SKILL.md` | Ablauf im T3-Chat |
| Hub-Betrieb | `.agents/skills/benchmark-hub/SKILL.md` | Dienst, Tailscale, Sichtprüfung |
| Dienst | `deploy/ai-benchmark-hub.service`, `scripts/hub-service.sh` | User-Unit, Bindung an Tailscale |

## Datenfluss

1. Der Coordinator liest eine Aufgabe aus `prompts/` und prüft die gewählte Modellkombination mit den T3-Tools.
2. `bench prepare` legt pro Wiederholung einen eigenen Lauf an: eigene ID, eigener Ordner, eigener Snapshot, eigene Regeln. Es wird nichts gestartet.
3. Der Coordinator startet den Subagenten mit genau einer Aufgabe und dem eigenen Laufordner. Während des Laufs gibt es keine Hinweise oder Bewertungen.
4. Nach dem Lauf prüft der Coordinator die Spuren und hält das Urteil mit `bench rules` fest. `bench import` übernimmt das Ergebnis.
5. Coordinator-Note und persönliche Note werden getrennt gespeichert. Beide haben einen Verlauf.
6. `bench publish` prüft Dateien und Inhalte, kopiert nur erlaubte Dateien und schreibt ein Manifest. Danach folgen Diff-Prüfung, Commit und Push.
7. Der andere Server zieht `results/` per Git. Sein Hub liest lokale und veröffentlichte Läufe zusammen.
8. Eine statische Vorschau startet nur, wenn der Lauf ein `index.html` enthält.

## Grenzen

| Grenze | Umsetzung | Technisch erzwungen |
|---|---|---|
| Modellprozess | strikte Arbeitsanweisung im Prompt und in `REGELN.md` | nein |
| Regelkontrolle | Coordinator prüft Spuren und Urteil im Lauf | nein, nachträglich |
| Browser-Vorschau | eigene Origin, CSP, keine CORS-Freigabe, CSRF-Token im Hub | ja |
| Hub-Zugang | Bindung an Tailscale-IPv4, kein LAN- oder Internet-Listener | im Flottenbetrieb geprüft |
| Veröffentlichung | Dateinamen-, Inhalts- und Größenprüfung, Manifest | ja, Tests |

Die Arbeitsregeln sind bewusst nur eine Anweisung. Es gibt keine Namespaces, keine Sandbox und keinen Nachweis. Der Coordinator prüft nach dem Lauf, ob das Modell nur im eigenen Ordner gearbeitet hat. Ein geschicktes Modell kann Spuren verwischen; das Urteil bleibt deshalb eine Einschätzung mit Belegen.

## Entscheidungen

- Keine npm-Abhängigkeiten. Der Hub und die CLI laufen mit Node-Bordmitteln. Das senkt Angriffsfläche und Wartung.
- Keine technische Isolation. Eine halbe Sandbox, die den Modellprozess nicht abdeckt, wäre ein falsches Versprechen. Stattdessen eine klare Anweisung und eine ehrliche Prüfung.
- JSON statt Datenbank. Läufe sind klein, versionierbar und ohne Dienst lesbar. Große Ergebnisse werden nicht ins Repository übernommen.
- Server-gerendertes HTML. Kein Client-Framework, keine externe Schrift, keine externen Assets. Der Hub funktioniert ohne Build.
- Statische Vorschau statt Dev-Server. Ein Dev-Server würde `npm install` und damit Netzwerk und Abhängigkeiten brauchen.
- Ein Hub pro Server, Datenabgleich über Git. Kein gemeinsamer Schreibzugriff, keine stillen Überschreibungen.
- Der Hub zeigt die Laufdaten an, speichert persönliche Bewertungen mit Verlauf und verwaltet Start und Stop der lokalen Vorschau.
