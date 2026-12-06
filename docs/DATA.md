# Datenmodell und Veröffentlichung

## Verzeichnisse

| Pfad | Sichtbarkeit | Inhalt |
|---|---|---|
| `prompts/` | öffentlich | Aufgaben, unverändert |
| `.data/runs/<id>/` | lokal, Modus 700 | `run.json`, `task.md`, `workspace/`, `result/` |
| `.data/previews/` | lokal | Zustand und Logs der Vorschau |
| `results/<id>/` | öffentlich | veröffentlichter Lauf mit Manifest |
| `results/index.json` | öffentlich | Übersicht der veröffentlichten Läufe |

`.data/` ist in `.gitignore`. `results/` wird bewusst versioniert.

## Lauf-ID

Format: `YYYYMMDD-HHMMSS-<6hex>`, zum Beispiel `20261130-183000-a1b2c3`.

- Zeitstempel in UTC
- Zufälliges Suffix gegen Kollisionen
- Nur Kleinbuchstaben, Ziffern und Bindestriche
- Wird als Ordnername und URL-Pfad verwendet
- Wiederholungen sind eigene Läufe mit eigener ID und gemeinsamer `groupId`

## `run.json`

Schema-Version 2. Pflichtfelder:

```json
{
  "schemaVersion": 2,
  "id": "20261130-183000-a1b2c3",
  "groupId": "20261130-182900-f00d-g",
  "repetition": { "index": 1, "total": 3 },
  "status": "prepared",
  "task": {
    "file": "pixel-portraits.md",
    "title": "Pixelporträts",
    "excerpt": "Erstelle eine im Browser ausführbare Anwendung …",
    "sha256": "…",
    "bytes": 505,
    "snapshot": "task.md"
  },
  "model": {
    "provider": "opencode",
    "providerInstanceId": null,
    "model": "opencode-go/deepseek-v4.1-flash",
    "label": null,
    "harness": "t3-code",
    "reasoning": [{ "id": "variant", "value": "max", "declared": true }],
    "runtimeMode": "full-access",
    "allowedTools": ["shell", "edit"],
    "network": "off",
    "verification": { "status": "verified", "source": "t3-orchestrator-capabilities", "checkedAt": "…" }
  },
  "environment": { "server": "…", "platform": "linux/x64", "repoCommit": "…" },
  "rules": {
    "mode": "instruction-only",
    "workspace": "/projects/ai-benchmark-agentic/.data/runs/<id>/workspace",
    "text": "# Arbeitsregeln für diesen Lauf …",
    "recordedAt": "…"
  },
  "ruleCheck": {
    "status": "unchecked",
    "evidence": "",
    "checkedAt": null,
    "history": []
  },
  "runnerPrompt": "# Benchmark-Lauf: …",
  "execution": {
    "startedAt": null,
    "endedAt": null,
    "durationSeconds": null,
    "summary": "",
    "startInstructions": "",
    "errors": [],
    "logs": [],
    "unknowns": []
  },
  "result": {
    "available": false,
    "kind": null,
    "path": null,
    "files": 0,
    "bytes": 0,
    "staticPreview": false
  },
  "findings": [],
  "violations": [],
  "evaluation": {
    "coordinator": { "score": null, "rationale": "", "history": [] },
    "personal": { "score": null, "feedback": "", "history": [] }
  },
  "publication": {
    "published": false,
    "publishedAt": null,
    "manifestSha256": null,
    "note": null
  },
  "notes": ""
}
```

### Status

| Wert | Bedeutung |
|---|---|
| `prepared` | angelegt, nicht gestartet |
| `running` | gestartet |
| `completed` | abgeschlossen und Ergebnis vorhanden |
| `failed` | fehlgeschlagen |
| `cancelled` | abgebrochen |

Ein vorbereiteter Lauf ist bereit für die Ausführung im T3-Chat. Der Status bleibt `prepared`, bis der Coordinator den Lauf startet.

### Regeln und Regelprüfung

- `rules.mode` ist immer `instruction-only`. Es gibt keine technische Isolation.
- `rules.text` ist die vollständige Anweisung, die auch in `workspace/REGELN.md` liegt.
- `runnerPrompt` ist der Text, mit dem der Subagent gestartet wird: Regeln plus Aufgabe.
- `ruleCheck.status` ist `unchecked`, `passed`, `violated` oder `unclear`.
- `violated` und `unclear` brauchen eine Begründung. Jede Prüfung wird in `history` angehängt.
- Der Hub zeigt einen Regelverstoß direkt in der Laufzeile und im Detail.

### Bewertung

- Beide Noten sind ganze Zahlen von 1 bis 100.
- Coordinator-Note braucht eine Begründung von mindestens 10 Zeichen.
- Persönliche Note und Feedback sind unabhängig.
- Persönliche Bewertungen lassen sich auch im Hub eintragen. Wenn nur ein veröffentlichter Lauf vorliegt, speichert der Hub seine persönliche Bewertung in `.data/runs/<id>/personal.json`. Diese lokale Datei wird bei der Veröffentlichung nicht übernommen.
- Jede Änderung wird in `history` mit Zeitpunkt, Wert und Text angehängt.
- Fehlende Noten bleiben `null`, nicht 0.

### Fehlende Daten

Unbekannte Dauer, Kosten, Arbeitsverlauf oder Fehler werden nicht erfunden. Sie stehen in `execution.unknowns` oder bleiben `null`. Der Hub zeigt sie als offen.

## Snapshot

`bench prepare` kopiert die ausgewählte Datei aus `prompts/` bytegleich nach `.data/runs/<id>/task.md`, zusätzlich als `workspace/AUFGABE.md` und schreibt `workspace/REGELN.md`. Der Hash im Lauf bezieht sich auf den Snapshot. Wird der Prompt später geändert, bleibt der alte Lauf unverändert und bekommt eine neue Version, sobald ein neuer Lauf vorbereitet wird.

## Import

```bash
bench import <id> --from <ordner> \
  --summary "Kurzbeschreibung" \
  --start "npm run dev" \
  --status completed
```

- `node_modules`, `.git` und `.DS_Store` werden nicht übernommen.
- `.env` wird lokal übernommen, damit die Veröffentlichungsprüfung sie sieht, und beim Veröffentlichen blockiert.
- `result.kind` ist `static`, wenn `index.html` oder `dist/index.html` existiert, sonst `dynamic`, sonst `unknown`.
- `result.staticPreview` steuert den Vorschau-Button.
- Dauer und Kosten werden nicht automatisch geschätzt.

## Veröffentlichung

`bench publish <id>` prüft zuerst, kopiert danach.

Ausschlüsse:

- `node_modules/`, `.git/`, `.data/`, `dist/`, `build/`, `.next/`, `.nuxt/`, `.vite/`, `coverage/`, `.cache/`, `.turbo/`
- `.DS_Store`
- symbolische Links
- Dateien über `maxFileBytes`
- Gesamtgröße über `maxBytes` oder Dateizahl über `maxFiles`

Geheimnisprüfung:

- private Schlüssel, GitHub-, OpenAI-, AWS-, Slack-, Google-, Tailscale- und JWT-Muster
- `Authorization: Bearer …`
- zugewiesene Werte bei `api_key`, `secret`, `token`, `password`
- Dateinamen wie `.env`, `id_rsa`, `.npmrc`, `credentials.json`, `*.pem`
- Der Inhalt eines gefundenen Werts wird nie ausgegeben.

Bei einem Fund wird die Veröffentlichung mit Exitcode 2 gestoppt. Es gibt keinen Force-Schalter. Falsch positive Treffer werden im Ergebnis bereinigt, nicht die Prüfung abgeschaltet.

Geschrieben werden:

```text
results/<id>/run.json
results/<id>/task.md
results/<id>/result/<geprüfte Dateien>
results/<id>/manifest.json
results/index.json
```

Das Manifest enthält Pfad, Größe und SHA-256 jeder veröffentlichten Datei. `run.json` verweist mit `publication.manifestSha256` darauf.

## Git-Austausch

1. Vor dem Veröffentlichen `git pull --ff-only` im Projekt.
2. `bench publish` ausführen.
3. `git status` und `git diff` prüfen. Keine fremden Änderungen übernehmen.
4. Commit und Push nur nach Freigabe.
5. Auf dem zweiten Server `git pull --ff-only` und `bench doctor` prüfen.

Konflikte werden nicht automatisch überschrieben. Bei einem Konflikt wird die Veröffentlichung gestoppt, der Lauf bleibt lokal, und der Konflikt wird manuell aufgelöst.

## Backup und Wiederherstellung

- `.data/` enthält lokale, nicht veröffentlichte Arbeit. Es wird nicht versioniert. Sicherung über `rsync` auf den zweiten Server oder ein lokales Backup.
- `results/` ist über Git gesichert.
- Ein Lauf lässt sich aus `run.json`, `task.md` und `result/` vollständig rekonstruieren.
- Vorschau-Zustände sind flüchtig und werden nach einem Neustart neu aufgebaut.

## Grenzen

- JSON-Dateien sind für einzelne Läufe gedacht, nicht für Millionen Einträge.
- Veröffentlichte Ergebnisse sind auf 2000 Dateien und 25 MB begrenzt. Größere Ergebnisse bleiben lokal.
- Binärdateien werden nicht inhaltlich auf Geheimnisse geprüft. Deshalb keine unbekannten Binärdateien veröffentlichen.
- Build-Ordner werden nicht versioniert. Statische Vorschauen funktionieren auf dem Server, auf dem der Build lokal liegt.
- Es gibt keine Datenbank, keine Sperrverwaltung über Prozesse hinweg und keine automatische Konfliktauflösung.
