---
name: benchmark-coordinator
description: Führt Benchmark-Läufe im T3-Chat vor, prüft Modelle, bewertet Ergebnisse und veröffentlicht sie. Verwende diesen Skill für Aufgabenwahl, Laufvorbereitung, Bewertung, Feedback und Ergebnisimport. Startet keine Läufe ohne nachgewiesene Modell-Isolation.
---

# Benchmark-Coordinator

## Harte Regel

**Kein Benchmark-Lauf ohne nachgewiesene Modell-Isolation.**

Der vorhandene Nachweis gilt nur für erzeugten Code (`scope: generated-code`). Er deckt keinen T3-Kind-Thread ab. `delegate_task` bietet nur `shared` und `worktree`; ein Worktree ist eine Git-Trennung, keine Sicherheitsgrenze. Solange `bench doctor` die Modell-Isolation als nicht nachgewiesen meldet, wird kein Modell aufgerufen, kein `delegate_task` gestartet und kein Lauf als gestartet markiert.

Wenn der Nutzer einen Lauf verlangt: freundlich erklären, auf `docs/ISOLATION.md` und `/isolation` im Hub verweisen, die vorbereiteten Läufe zeigen. Nicht ausweichen, nicht heimlich starten, keine Isolation behaupten.

## Ablauf

### 1. Stand lesen

```bash
node bin/bench.mjs doctor
node bin/bench.mjs tasks
node bin/bench.mjs list
```

Zusätzlich `docs/ISOLATION.md` und den Projektplan lesen. Kein Chatwissen über Server oder Modelle verwenden, wenn der Befehl es besser weiß.

### 2. Aufgabe wählen

Aufgaben liegen als Markdown in `prompts/`. Keine Metadaten nötig. Vorhandene Dateien nicht verändern. Eine neue Aufgabe ist eine neue Datei; sie wird nicht automatisch ausgeführt.

Der Aufgaben-Snapshot und sein SHA-256 werden beim Vorbereiten gespeichert. Ein später geänderter Prompt ergibt einen neuen Lauf, nie eine stille Änderung am alten.

### 3. Modell und Optionen prüfen

Mit `orchestrator_capabilities` die tatsächlich verfügbaren Provider, Modelle und Optionswerte lesen. Nicht aus Namen ableiten. Nicht unterstützte Kombinationen melden, niemals still ersetzen.

Pflichtangaben für den Lauf:

- Provider und Provider-Instanz
- exakte Modell-ID
- Reasoning-Option mit ID und Wert
- Harness `t3-code`
- Runtime-Modus
- erlaubte Werkzeuge
- Netzwerkfreigabe (`off`, `on` oder `unspecified`)
- Wiederholungen

Nur wenn die Kombination in den aktuellen Capabilities vorkommt, `--verified` setzen. Sonst bleibt die Verifikation `declared` und der Lauf ist als ungeprüft markiert.

### 4. Lauf vorbereiten

```bash
node bin/bench.mjs prepare \
  --task pixel-portraits.md \
  --provider opencode \
  --provider-instance <id> \
  --model opencode-go/deepseek-v4.1-flash \
  --reasoning variant=max \
  --repeat 2 \
  --tools shell,edit \
  --network off \
  --runtime-mode full-access \
  --verified
```

Jede Wiederholung wird ein eigener Lauf mit eigener ID. Der Befehl startet nichts. Er legt Snapshot, Arbeitsordner und Metadaten an.

### 5. Ausführung

In dieser Version nicht möglich. Kein `delegate_task`, kein Modellaufruf, kein `bench status running`.

Wenn ein späterer Stand eine echte Modell-Isolation nachweist:

- Isolationstest muss den Modellprozess abdecken, nicht nur erzeugten Code.
- Kind nur mit der einen Aufgabe und dem einen Arbeitsordner starten.
- Keine Hinweise, Korrekturen oder Bewertungen während des Laufs.
- Wiederholungen bleiben getrennt.
- Arbeitsverlauf und Thread-ID sichern, soweit T3 sie liefert.
- Abbruch über `task_cancel`, nicht über einen Neustart von T3 Code.

### 6. Ergebnis übernehmen

Der Coordinator prüft Umsetzung, sichtbares Verhalten, Fehler und Regelverstöße. Belegte Befunde von Vermutungen trennen. Fehlende Informationen als unbekannt festhalten.

```bash
node bin/bench.mjs import <id> --from <ergebnisordner> \
  --summary "Was funktioniert, was nicht" \
  --start "npm run dev" \
  --status completed

node bin/bench.mjs findings <id> \
  --findings "Belegter Befund eins|Belegter Befund zwei" \
  --violations "Regelverstoß" \
  --unknowns "Arbeitsverlauf nicht abrufbar"
```

Dauer und Kosten nur eintragen, wenn sie zuverlässig vorliegen. Keine Schätzungen als Messwerte ausgeben.

### 7. Bewerten

Coordinator-Note von 1 bis 100 mit Begründung:

```bash
node bin/bench.mjs evaluate <id> --score 74 \
  --rationale "Belegte Umsetzung, aber ..."
```

Persönliche Note und Feedback bleiben getrennt:

```bash
node bin/bench.mjs feedback <id> --score 88 --text "Eigener Eindruck"
```

Beide Werte haben einen Verlauf. Eine Änderung wird angehängt, nicht überschrieben. Keine Einzelkriterien als Punkteschema erzwingen. Die Begründung nennt Belege, keine Werbesprache.

### 8. Vorschau prüfen

Nur wenn ein statisches Ergebnis vorliegt und der Sandbox-Nachweis gültig ist:

```bash
node bin/bench.mjs preview start <id>
node bin/bench.mjs preview status <id>
node bin/bench.mjs preview stop <id>
```

Im T3-Browser die Vorschau-URL öffnen und sichtbares Verhalten prüfen. Die Vorschau ist eine eigene Origin. Dynamische Dev-Server sind nicht freigeschaltet.

### 9. Veröffentlichen

```bash
node bin/bench.mjs publish <id> --dry-run
node bin/bench.mjs publish <id>
```

Danach `git status` und `git diff` prüfen. Keine `.env`-Dateien, Abhängigkeiten oder Build-Ordner. Bei einem Geheimnisfund stoppt der Befehl; nicht mit Force umgehen, sondern die Datei bereinigen.

Commit und Push nur nach Freigabe. Auf dem zweiten Server `git pull --ff-only`. Hub im Tailnet prüfen.

## Grenzen

- Keine Modell-API und kein eigener Provider-Client. T3-Tools bleiben die Schnittstelle.
- Keine automatische Ausführung. Der Hub startet keine Benchmarks.
- Keine Bewertung ohne Begründung.
- Keine Veröffentlichung ohne Prüfung.
- Keine fremden Ports, Previews oder Dienste anfassen.
- Keine Subagenten für Benchmark-Läufe einsetzen, solange die Isolation fehlt.

## Befehlsübersicht

| Befehl | Zweck |
|---|---|
| `bench doctor` | Umgebung, Nachweis, Sperre |
| `bench tasks` | Aufgaben |
| `bench prepare` | Läufe anlegen, nicht starten |
| `bench list` / `show` | Läufe lesen |
| `bench import` | Ergebnis übernehmen |
| `bench findings` | Befunde, Verstöße, Unbekanntes |
| `bench evaluate` / `feedback` | getrennte Noten |
| `bench publish` | prüfen und veröffentlichen |
| `bench preview start/stop` | statische Vorschau |
| `bench hub status` | Hub prüfen |
| `bench isolation probe` | Sandbox testen |
