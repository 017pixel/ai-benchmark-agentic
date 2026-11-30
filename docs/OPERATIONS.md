# Betrieb

## Erstinstallation auf einem Server

Voraussetzungen: Node 22, Git, unprivilegierte User-Namespaces, systemd-User-Manager, Tailscale.

```bash
cd /projects/ai-benchmark-agentic
git pull --ff-only
node bin/bench.mjs doctor
node bin/bench.mjs isolation probe
scripts/install-cli.sh
scripts/install-hub-service.sh
curl -fsS "http://$(tailscale ip -4 | head -1):4310/healthz"
```

`isolation probe` muss auf jedem Server einmal laufen. Der Nachweis ist hostgebunden und wird nicht über Git geteilt. Auf dem 3070 blockiert AppArmor unprivilegierte User-Namespaces; dort bleibt die Vorschau gesperrt. Die Einstellung nicht ohne ausdrückliche Entscheidung ändern.

Der Installer:

- kopiert `deploy/ai-benchmark-hub.service` nach `~/.config/systemd/user/`
- lädt systemd neu
- aktiviert und startet den Dienst
- startet ihn bei einer Aktualisierung neu

Er fasst keine anderen Dienste an.

## Täglicher Ablauf

1. `bench tasks` zeigt die Aufgaben.
2. Der Coordinator prüft Modell und Reasoning mit den T3-Tools.
3. `bench prepare` legt die Läufe an. Es wird nichts gestartet.
4. Benchmark-Läufe bleiben gesperrt, solange die Modell-Isolation fehlt.
5. Ein vorhandenes Ergebnis wird mit `bench import` übernommen.
6. `bench findings` und `bench evaluate` dokumentieren Befunde und Note. Persönliches Feedback mit `bench feedback`.
7. `bench publish --dry-run`, dann `bench publish`.
8. Diff prüfen, committen, pushen. Auf dem zweiten Server pullen.
9. Hub im T3-Browser prüfen.

## Backup

Lokale, nicht veröffentlichte Arbeit:

```bash
rsync -a --delete /projects/ai-benchmark-agentic/.data/ \
  bbecker@100.108.177.21:/projects/ai-benchmark-agentic/.data/
```

Nur bei Bedarf und nur, wenn der Zielserver keine neuere lokale Arbeit hat. Vorher `bench list` auf beiden Seiten vergleichen. Kein automatischer Abgleich.

Veröffentlichte Arbeit liegt in `results/` und ist über Git gesichert.

## Wiederherstellung

1. Repository klonen oder `git pull --ff-only`.
2. `.data/` aus dem Backup zurückholen, falls lokale Läufe gebraucht werden.
3. `node bin/bench.mjs doctor`.
4. `node bin/bench.mjs isolation probe` neu ausführen. Der alte Nachweis kann nach einem Serverwechsel oder Skriptupdate ungültig sein.
5. `scripts/install-hub-service.sh`.
6. Healthcheck und einen Lauf im Browser öffnen.

## Update-Vertrag

Jedes Update nennt Ziel, Art und Quelle. Für dieses Projekt:

- Ziel: Development (lokaler Dienst) oder Production (beide Server).
- Art: still bei Daten- oder Dokuänderungen, sichtbar bei UI- oder Verhaltensänderungen.
- Quelle: lokaler Diff, Branch oder PR.

Pflicht bei jedem Update:

1. `git status` und `git diff` prüfen. Fremde Änderungen nicht mitnehmen.
2. `npm test` und `node bin/bench.mjs doctor`.
3. Bei Änderungen an `scripts/sandbox.sh`: `bench isolation probe` auf beiden Servern neu.
4. Version in `package.json`, `CHANGELOG.md` und Hub-Footer zusammen aktualisieren.
5. `scripts/install-hub-service.sh` nur bei Code- oder Assetänderungen. Ein reiner Datenpull braucht keinen Neustart.
6. Danach `curl` gegen `/healthz` auf beiden Servern.
7. T3 Code, Wrapt, code-server und Hermes nicht neu starten.

Kleine Updates sollen innerhalb von 15 Minuten draußen sein. Große dürfen bis zu zwei Stunden brauchen. Blockiert ein Schritt länger als 20 Minuten, wird er gemeldet, statt die vollständige E2E-Suite als Beruhigungsübung zu starten.

## Ports und Dienste

| Port | Zweck | Bindung |
|---|---|---|
| 4310 | Hub | Tailscale-IPv4 |
| 4400–4499 | statische Vorschauen | Tailscale-IPv4 |
| 3773 | T3 Code | 127.0.0.1, extern über Tailscale Serve 8444 |
| 3010 | Wrapt | 127.0.0.1 |
| 8080 | code-server | 127.0.0.1 |

Der Hub verändert keine dieser fremden Bindungen. Vor einem Start prüfen:

```bash
ss -ltn | grep -E ':(4310|44[0-9][0-9])\b'
```

## Logs

```bash
journalctl --user -u ai-benchmark-hub.service -n 50 --no-pager
tail -n 50 .data/previews/<id>.log
```

## Sicherheit

- Keine Tokens in `results/`, `docs/` oder Commits.
- `.data/` bleibt lokal und Modus 700.
- Der Hub hat keine Anmeldung. Der Schutz ist die Tailscale-Bindung. Wer Zugriff auf das Tailnet hat, sieht die Ergebnisse.
- Die Vorschau ist eine eigene Origin, aber kein eigener Browser-Sandbox-Prozess.
- Der Sandbox-Nachweis ist Voraussetzung für die Vorschau. Fehlt er, bleibt der Button wirkungslos.
- Bei einem vermuteten Geheimnis in `results/`: Veröffentlichung stoppen, History prüfen, Wert rotieren. Git-History bleibt öffentlich.

## Flotte

- Der Dienst ist eine User-Unit auf beiden Servern. `loginctl enable-linger` ist gesetzt.
- Jede Änderung wird auf beiden Servern geprüft.
- Der Hub läuft unabhängig auf beiden Servern. Es gibt keinen gemeinsamen Schreibzugriff.
- Docker bleibt auf dem 3070. Es ist kein Teil dieser Version.
- Der Hub startet keine Benchmarks und keine fremden Prozesse.
