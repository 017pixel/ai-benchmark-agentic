# Release-Vertrag

## Versionierung

- Semantische Version in `package.json`.
- `CHANGELOG.md` mit derselben Version, neueste oben.
- Hub-Footer zeigt die Version.
- Ein Release enthält Code, Tests, Doku, Changelog und Version im selben Commit.

## Ablauf

1. `git pull --ff-only`.
2. `npm test` und `node bin/bench.mjs doctor`.
3. Bei Sandbox-Änderungen: `node bin/bench.mjs isolation probe` auf beiden Servern.
4. `CHANGELOG.md` und `package.json` aktualisieren.
5. `git status` und `git diff` prüfen. Keine Secrets, keine `.data/`, keine fremden Änderungen.
6. Commit mit Conventional-Commit-Präfix, ohne Versionspräfix.
7. Push nach Freigabe.
8. Auf dem zweiten Server `git pull --ff-only`.
9. `scripts/install-hub-service.sh` nur, wenn Code oder Assets betroffen sind.
10. Healthcheck auf beiden Servern.
11. Sichtprüfung im T3-Browser bei UI-Änderungen.

## Update-Arten

| Diff | Art |
|---|---|
| Doku, Changelog, `results/` | still, kein Neustart |
| einzelne Hub-Texte oder CSS | still, Dienst neu starten |
| neue Ansicht, Verhalten, Datenformat | sichtbar, Screenshot und Hinweis |
| Sandbox, Auth, Veröffentlichung, Dienst | sichtbar, Nachweis und volle Prüfung |

## Rücknahme

- Vorherigen Commit auschecken oder `git revert`.
- Hub neu starten.
- Bei Datenformatänderungen: Migration prüfen. Schema-Version bleibt 1, solange keine Migration nötig ist.
- Einen veröffentlichten Lauf nicht still löschen. Entfernung braucht einen eigenen Commit und einen Hinweis.

## Grenzen

- Es gibt keinen automatischen Deploy-Webhook. Der Abgleich läuft über Git und den Installer.
- Der Hub ist kein Release-Artefakt. Er liest das Repository direkt.
- Der Isolationsnachweis ist kein Release-Bestandteil und wird pro Server neu erzeugt.
