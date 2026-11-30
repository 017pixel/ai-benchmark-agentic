# Release-Vertrag

## Versionierung

- Semantische Version in `package.json`.
- `CHANGELOG.md` mit derselben Version, neueste oben.
- Hub-Footer zeigt die Version.
- Ein Release enthält Code, Tests, Doku, Changelog und Version im selben Commit.

## Ablauf

1. `git pull --ff-only`.
2. `npm test` und `node bin/bench.mjs doctor`.
3. `CHANGELOG.md` und `package.json` aktualisieren.
4. `git status` und `git diff` prüfen. Keine Secrets, keine `.data/`, keine fremden Änderungen.
5. Commit mit Conventional-Commit-Präfix, ohne Versionspräfix.
6. Push nach Freigabe.
7. Auf dem zweiten Server `git pull --ff-only`.
8. `scripts/install-hub-service.sh` nur, wenn Code oder Assets betroffen sind.
9. Healthcheck auf beiden Servern.
10. Sichtprüfung im T3-Browser bei UI-Änderungen.

## Update-Arten

| Diff | Art |
|---|---|
| Doku, Changelog, `results/` | still, kein Neustart |
| einzelne Hub-Texte oder CSS | still, Dienst neu starten |
| neue Ansicht, Verhalten, Datenformat | sichtbar, Screenshot und Hinweis |
| Regeln, Veröffentlichung, Dienst | sichtbar, volle Prüfung |

## Rücknahme

- Vorherigen Commit auschecken oder `git revert`.
- Hub neu starten.
- Bei Datenformatänderungen: Migration prüfen. Schema-Version 2 gilt für Läufe ab 0.3.0; ältere Läufe werden nicht mehr gelesen.
- Einen veröffentlichten Lauf nicht still löschen. Entfernung braucht einen eigenen Commit und einen Hinweis.

## Grenzen

- Es gibt keinen automatischen Deploy-Webhook. Der Abgleich läuft über Git und den Installer.
- Der Hub ist kein Release-Artefakt. Er liest das Repository direkt.
