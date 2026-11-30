# Arbeitsregeln

Die erste vollständige Version der Plattform ist umgesetzt. Der Hub, die Laufverwaltung, die Bewertung und die Sandbox für erzeugten Code sind vorhanden. Benchmark-Läufe bleiben gesperrt, weil die Modell-Isolation der T3-Delegation nicht nachgewiesen ist.

- Vor Implementierungen den Projektplan und `docs/ISOLATION.md` lesen.
- Benchmark-Prompts sind eigenständige Markdown-Dateien in `prompts/` und sollen ohne Pflicht-Metadaten manuell erstellt werden können. Vorhandene Prompts nicht verändern.
- Aufgabentext und Rahmenbedingungen eines Laufes unverändert dokumentieren. Coordinator und getestetes Modell arbeiten getrennt; während eines Laufes kein Feedback an das Modell geben.
- Keinen Benchmark-Lauf über `delegate_task` starten, solange `bench doctor` die Modell-Isolation als nicht nachgewiesen meldet. Ein Git-Worktree ist keine Sicherheitsgrenze.
- Die Sandbox `scripts/sandbox.sh` gilt nur für erzeugten Code. Sie darf nicht als Nachweis für den Modellprozess ausgegeben werden.
- Ergebnisse erst nach `bench publish`-Prüfung veröffentlichen. Keine Secrets, `.env`-Dateien, Abhängigkeiten oder Build-Ordner ins öffentliche Repository übernehmen.
- `.data/` ist lokal. `results/` ist veröffentlicht. Beide nicht vermischen.
- Nutzer-Previews, fremde Ports und Sitzungen nicht verändern. Flottenregeln aus `/projects/server-fleet/AGENTS.md` beachten.
- Der Hub läuft als User-Dienst auf Port 4310 und lauscht nur auf der Tailscale-Adresse. T3 Code, Wrapt und andere Dienste nicht neu starten, wenn es nicht die Aufgabe verlangt.
- Projektänderungen folgen den Regeln in `/projects/server-fleet/AGENTS.md`. Änderungen an beiden Servern verifizieren.
