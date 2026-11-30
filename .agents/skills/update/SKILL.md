---
name: update
description: Aktualisiert AI Benchmark Agentic nach ausdrücklichem Auftrag.
---

# Update

Ein Update nur auf ausdrücklichen Auftrag durchführen. Ziel (Development oder Production), Art (still oder Popup) und Quelle (lokaler Diff, Branch oder PR) klären. Fehlt die Art, anhand des Diffs entscheiden: kleine, unsichtbare Änderungen still; sichtbare oder strukturelle Änderungen mit Hinweis.

## Vorher

- `git status`, `git diff` und `git log -1` prüfen. Fremde uncommittete Änderungen nicht mitnehmen.
- `node bin/bench.mjs doctor` lesen. Benchmark-Läufe bleiben gesperrt, solange die Modell-Isolation fehlt.
- `npm test` laufen lassen.
- Bei Änderungen an `scripts/sandbox.sh`, `src/core/sandbox.mjs` oder an den Limits: `node bin/bench.mjs isolation probe` auf jedem betroffenen Server neu ausführen.
- Version in `package.json`, `CHANGELOG.md` und Hub-Footer zusammen ändern.

## Ausliefern

1. Commit mit Conventional-Commit-Präfix, ohne Versionspräfix.
2. Push nach Freigabe.
3. Auf dem zweiten Server `git pull --ff-only`.
4. Nur bei Code- oder Assetänderungen: `scripts/install-hub-service.sh`.
5. Health auf beiden Servern: `curl -fsS http://<tailscale-ip>:4310/healthz`.
6. Bei UI-Änderungen: Sichtprüfung im T3-Code-Browser, Screenshot, Tab schließen.
7. Keine fremden Dienste neu starten. Keine Nutzer-Previews, Ports oder Sessions anfassen.

## Nachher

- Produktion ist erst fertig, wenn der Hub auf beiden Servern die neue Version meldet und die Healthchecks antworten.
- Nicht behaupten, dass Benchmarks laufen. Sie sind gesperrt, bis ein neuer Isolationsnachweis für den Modellprozess vorliegt.
- Fehlgeschlagene Schritte und ungetestete Punkte ausdrücklich nennen.

## Grenzen

- Es gibt keinen automatischen Deploy-Webhook.
- Der Hub liest das Repository direkt. Ein Datenpull braucht keinen Neustart.
- Der Isolationsnachweis ist hostgebunden und wird nicht über Git verteilt.
