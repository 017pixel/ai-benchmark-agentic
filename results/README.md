# Veröffentlichte Ergebnisse

Jeder Unterordner ist ein Lauf, der mit `bench publish` geprüft wurde. Die Quelle bleibt `.data/` und ist lokal.

```text
<id>/
  run.json       Lauf, Bewertungen, Status
  task.md        bytegleicher Aufgaben-Snapshot
  result/        geprüfte Ergebnisdateien
  manifest.json  Pfade, Größen und SHA-256
```

`index.json` fasst alle veröffentlichten Läufe zusammen. Build-Ordner, Abhängigkeiten, `.env`-Dateien und Secrets gehören nicht hierher. Ein Lauf wird nicht stillschweigend verändert; Bewertungsänderungen bleiben im Verlauf von `run.json` nachvollziehbar.
