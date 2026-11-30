# Arbeitsregeln

Die Plattform ist umgesetzt. Der Hub, die Laufverwaltung, die Bewertung und die Regelprüfung sind vorhanden. Es gibt keine technische Isolation des Modellprozesses. Die Arbeitsregeln sind eine strikte Anweisung im Prompt und in `workspace/REGELN.md`; der Coordinator prüft nach dem Lauf die Spuren und hält das Urteil fest.

- Vor Implementierungen den Projektplan und die Projektdoku lesen.
- Benchmark-Prompts sind eigenständige Markdown-Dateien in `prompts/` und sollen ohne Pflicht-Metadaten manuell erstellt werden können. Vorhandene Prompts nicht verändern.
- Aufgabentext und Rahmenbedingungen eines Laufes unverändert dokumentieren. Coordinator und getestetes Modell arbeiten getrennt; während eines Laufes kein Feedback an das Modell geben.
- Niemals behaupten, die Arbeitsregeln seien eine technische Isolation oder Sandbox. Sie verhindern nichts, sie werden geprüft.
- Nach jedem Lauf die Regelprüfung mit `bench rules` festhalten: `passed`, `violated` oder `unclear`, mit Belegen. Unklare Fälle nicht schönreden.
- Ergebnisse erst nach `bench publish`-Prüfung veröffentlichen. Keine Secrets, `.env`-Dateien, Abhängigkeiten oder Build-Ordner ins öffentliche Repository übernehmen.
- `.data/` ist lokal. `results/` ist veröffentlicht. Beide nicht vermischen.
- Nutzer-Previews, fremde Ports und Sitzungen nicht verändern. Flottenregeln aus `/projects/server-fleet/AGENTS.md` beachten.
- Der Hub läuft als User-Dienst auf Port 4310 und lauscht nur auf der Tailscale-Adresse. T3 Code, Wrapt und andere Dienste nicht neu starten, wenn es nicht die Aufgabe verlangt.
- Projektänderungen folgen den Regeln in `/projects/server-fleet/AGENTS.md`. Änderungen an beiden Servern verifizieren.
