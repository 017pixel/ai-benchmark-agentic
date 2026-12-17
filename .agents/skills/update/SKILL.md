---
name: update
description: Aktualisiert AI Benchmark Agentic nach ausdrücklichem Auftrag.
---

# Update

Ein Update nur auf ausdrücklichen Auftrag durchführen. Ziel ist der lokale Hub auf den Home-Servern; Popups und Development-/Production-Trennung gibt es hier nicht. Quelle ist der lokale Diff, ein Branch oder eine PR.

## Zeitbudget

- Kleines Update: 15 Minuten, Obergrenze 20 Minuten.
- Größeres Update: bis 2 Stunden. Danach den blockierenden Schritt melden.

## Vorher

- `git status`, `git diff` und `git log -1` prüfen. Fremde uncommittete Änderungen nicht mitnehmen.
- `node bin/bench.mjs doctor` lesen. Es gibt keine technische Isolation; die Arbeitsregeln sind eine Anweisung und werden nachträglich geprüft.
- `npm test` laufen lassen.
- Version in `package.json`, `CHANGELOG.md` und Hub-Footer zusammen ändern.
- Größe nach `global/AGENTS.md` (XS–XL) bestimmen; nur die betroffenen Prüfungen fahren.

## Ausliefern

1. Commit mit Conventional-Commit-Präfix, ohne Versionspräfix.
2. Push nach Freigabe.
3. Auf dem zweiten Server `git pull --ff-only`.
4. Nur bei Code- oder Assetänderungen: `scripts/install-hub-service.sh`.
5. Health auf beiden Servern: `curl -fsS http://<tailscale-ip>:4310/healthz`.
6. Bei UI-Änderungen: Sichtprüfung im T3-Code-Browser, Screenshot, Tab schließen.
7. Keine fremden Dienste neu starten. Keine Nutzer-Previews, Ports oder Sessions anfassen.
8. CI: Höchstens 3 Minuten warten. Billing-/Infrastrukturblocker einmal melden, nicht retryen.

## Nachher

- Fertig, wenn der Hub auf beiden Servern die neue Version meldet und die Healthchecks antworten.
- Nicht behaupten, dass die Arbeitsregeln technisch isolieren. Sie sind eine Anweisung mit nachträglicher Prüfung.
- Fehlgeschlagene Schritte und ungetestete Punkte ausdrücklich nennen.

## Abschlussbericht

Kurz: Version, Größe (XS–XL), Tests, Commit, Health auf beiden Servern, offene Blocker.

## Grenzen

- Es gibt keinen automatischen Deploy-Webhook.
- Der Hub liest das Repository direkt. Ein Datenpull braucht keinen Neustart.
- Kein Popup, kein Development/Production-Deploy, keine Nutzerdaten löschen.
