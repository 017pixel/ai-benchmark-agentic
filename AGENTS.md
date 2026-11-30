# Arbeitsregeln

Dieses Repository enthält derzeit die Planung und Aufgaben, noch keine ausführbare Benchmark-Plattform. Vor Implementierungen den Projektplan lesen.

- Benchmark-Prompts sind eigenständige Markdown-Dateien in `prompts/` und sollen ohne Pflicht-Metadaten manuell erstellt werden können.
- Aufgabentext und Rahmenbedingungen eines Laufes unverändert dokumentieren. Coordinator und getestetes Modell arbeiten getrennt; während eines Laufes kein Feedback an das Modell geben.
- Abgeschottete Ausführung und Veröffentlichung erst nach nachgewiesener technischer Trennung implementieren. Git-Worktrees allein sind keine Sicherheitsgrenze.
- Geheimnisse, persönliche Daten und Zugangsdaten nicht veröffentlichen. Das Repository ist öffentlich.
- Nutzer-Previews, fremde Ports und Sitzungen nicht verändern. Flottenregeln aus `/projects/server-fleet/AGENTS.md` beachten.
- Projektänderungen folgen den Regeln in `/projects/server-fleet/AGENTS.md`. Vorhandene Prompts nicht stillschweigend für frühere Benchmarks verändern.
