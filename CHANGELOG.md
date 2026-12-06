# Changelog

Alle relevanten Änderungen werden als Stichpunkte dokumentiert. Keine Code-Anzeigen!

## [0.5.0] - 2026-12-06

### Erstellt
- Persönliche Punkte und Begründung direkt im Lauf speichern und später ändern.

### Verändert
- Die Übersicht heißt BBench. Die Filter verwenden eigene aufklappbare Auswahllisten.
- Der Coordinator bewertet sichtbare Mängel, fehlende Anforderungen und belegte Regelverstöße strenger.

## [0.4.0] - 2026-12-06

### Verändert
- Aufklappbare Laufliste, gruppiert nach Modell, Benchmark und Reasoning. Datum, Status und Bewertung stehen direkt in der Laufzeile.
- Modell, Benchmark, Reasoning und Status lassen sich über ein gemeinsames Filterfenster einstellen.
- Laufdetails zeigen Bewertungen als Balken und stellen Ergebnis und Befunde in den Vordergrund. Aufgabentext, Regelbelege und technische Details lassen sich aufklappen.

## [0.3.0] - 2026-11-30

### Erstellt
- Strikte Arbeitsregeln für Subagenten: nur eigene Aufgabe und eigener Laufordner
- Regelprüfung durch den Coordinator mit Urteil `eingehalten`, `verletzt` oder `unklar`
- Anzeige der Regelprüfung auf Ergebnis-Karten und im Laufdetail

### Verändert
- Lauf-Prompt enthält Regeln und Aufgabe als vollständige Startanweisung
- Hub zeigt keine Isolationsseite und keine Sperrhinweise mehr
- Vorschau hängt nur noch vom statischen Ergebnis ab, nicht von einem Nachweis
- Doku, Skills und Tests auf den neuen Ablauf umgestellt

### Gelöscht
- Sandbox für erzeugten Code samt Nachweisdateien und Prüfskript
- Isolationsseite, Isolationsbefehle und Sperrlogik für Benchmark-Läufe

## [0.2.1] - 2026-11-30

### Erstellt
- Aufgaben-Auszug im Lauf-Snapshot für die Ergebnisübersicht

### Verändert
- Hub-Übersicht als dichtes Ergebnisraster statt Präsentationsseite
- Laufdetail als zweispaltiger Inspektor mit Modell- und Umgebungsdaten
- Filter auf kleinen Bildschirmen einklappbar
- Abstände, Kontraste, Typografie und Kartenraster an die Design-Regeln angepasst

## [0.2.0] - 2026-11-30

### Erstellt
- Coordinator-Skill für Aufgabenwahl, Laufvorbereitung, Bewertung und Veröffentlichung
- Laufverwaltung mit eindeutigen IDs, bytegleichen Aufgaben-Snapshots und getrennten Wiederholungen
- Getrennte Coordinator- und persönliche Bewertung mit nachvollziehbarem Verlauf
- Sandbox für erzeugten Code mit Host-, Netzwerk-, Prozess- und Ressourcengrenzen
- Isolationsprüfung mit hostgebundenem Nachweis
- Tailscale-Hub mit Übersicht, Filtern, Laufdetail und Isolationsseite
- Statische Ergebnisvorschau auf eigener Origin mit Start, Stop und Fehlerzustand
- Veröffentlichungsprüfung mit Geheimnis-, Größen- und Dateifilter sowie Manifest
- Tests für Aufgaben, Läufe, Bewertung, Veröffentlichung, Hub, Vorschau, Markdown und Sandbox
- Betriebs-, Daten-, Hub-, Isolations- und Release-Dokumentation
- User-Dienst und Installationsskript für beide Server

### Verändert
- README und Projektregeln auf den implementierten Stand gebracht
- Hub zeigt gesperrte Läufe sichtbar statt einen Start vorzutäuschen

### Gelöscht
- Nichts
