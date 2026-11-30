# AI Benchmark Agentic

Geplante Arbeitsumgebung zum Vergleichen von KI-Modellen anhand browserbasierter Aufgaben. Ein Coordinator konfiguriert die Läufe im T3-Code-Chat; ein späterer Hub zeigt Ergebnisse und Bewertungen im Tailscale-Netz.

Derzeit enthält das Repository die Planung und Benchmark-Prompts. Die Plattform ist noch nicht implementiert.

## Prompts

Jede Markdown-Datei in `prompts/` ist eine eigenständige Aufgabe. Du kannst dort selbst eine Datei erstellen und diese später im Chat für einen Benchmark-Lauf auswählen. Die sechs ursprünglichen Aufgaben stammen aus [ai-model-benchmarks/Promts](https://github.com/017pixel/ai-model-benchmarks/tree/main/Promts), veröffentlicht unter der MIT-Lizenz; siehe `prompts/QUELLE.txt`.

## Planung

Der [Projektplan](Markdown%20Pl%C3%A4ne/01_Projektplan.md) beschreibt Ablauf, Daten, Abschottung, Oberfläche und Umsetzungsschritte. Ein laufender Dienst oder ein Deploy ist noch nicht eingerichtet.
