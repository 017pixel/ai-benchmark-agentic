# Hub und Tailscale

## Start

```bash
node bin/bench.mjs hub --host 127.0.0.1 --port 4310
node bin/bench.mjs hub status
node bin/bench.mjs hub url
```

Ohne `--host` wird die Tailscale-IPv4 des Servers verwendet. Ist Tailscale nicht verfügbar, fällt der Hub auf `127.0.0.1` zurück. `0.0.0.0` wird nicht automatisch verwendet.

Im Flottenbetrieb läuft der Hub als User-Dienst:

```bash
scripts/install-hub-service.sh
systemctl --user status ai-benchmark-hub.service
journalctl --user -u ai-benchmark-hub.service -n 30 --no-pager
```

Der Dienst bindet nur an die Tailscale-Adresse. UFW erlaubt auf `tailscale0` allen Verkehr; im LAN und im Internet lauscht nichts.

## Adressen

| Server | URL |
|---|---|
| 3060 | `http://100.82.4.71:4310/` |
| 3070 | `http://100.108.177.21:4310/` |
| MagicDNS 3060 | `http://optiplex3060.tail6494b7.ts.net:4310/` |
| MagicDNS 3070 | `http://optiplex3070.tail6494b7.ts.net:4310/` |

Health:

```bash
curl -fsS "http://$(tailscale ip -4 | head -1):4310/healthz"
```

## Oberfläche

- Ergebnisraster mit Karten, echten Zählern und Filtern nach Aufgabe, Modell und Status.
- Jede Karte zeigt Aufgabe, Auszug, Modell, Reasoning, Datum, Status und Note als Score-Kante.
- Laufdetail als zweispaltiger Inspektor mit Aufgabe, Ergebnis, Befunden, Bewertungen, Modell- und Umgebungsdaten.
- Filter liegen auf kleinen Bildschirmen in einem einklappbaren Bereich, damit das Raster zuerst sichtbar ist.
- Isolation-Seite mit Sandbox-Nachweis, T3-Grenze und Prüfungen.
- Keine Bearbeitung von Konfiguration oder Bewertung im Hub. Das bleibt im T3-Chat.
- Keine sichtbaren Scrollbars. Mausrad, Trackpad, Finger und Tastatur funktionieren.
- Dark Mode, reduzierte Bewegung wird beachtet.

Der Hub liest lokale Läufe aus `.data/runs/` und veröffentlichte Läufe aus `results/`. Ein lokaler Lauf wird mit `lokal` markiert, solange er nicht veröffentlicht ist.

## Ergebnisvorschau

Der Button `Ergebnis öffnen` startet einen eigenen statischen Server auf einem freien Port zwischen 4400 und 4499 und öffnet ihn in einem neuen Tab.

Voraussetzungen:

- gültiger Sandbox-Nachweis auf diesem Server
- `result/dist/index.html` oder `result/index.html`
- Lauf mit importiertem Ergebnis

Auf dem 3070 fehlt der Nachweis, weil AppArmor unprivilegierte User-Namespaces blockiert. Dort bleibt der Button gesperrt. Das ist kein Fehler des Laufs.

Ablauf:

1. Der Hub prüft den Nachweis und das Ergebnis.
2. Er sucht einen freien Port und startet `src/preview/server.mjs` als eigenen Prozess.
3. Er wartet auf `/__bench_health`.
4. Erst dann erscheint die URL. Bei einem Fehlschlag steht die Logdatei in `.data/previews/<id>.log`.
5. `Stoppen` beendet die Prozessgruppe. Ein Hub-Neustart beendet die Vorschau nicht; der Zustand bleibt in `.data/previews/`.

Sicherheit:

- Eigene Origin, getrennt vom Hub.
- CSP beschränkt Skripte, Bilder, Medien und Netzwerk auf die eigene Origin.
- Keine CORS-Freigabe.
- `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`.
- CSRF-Token im Hub für Start und Stop. Ein anderer Origin kann den Hub nicht steuern.
- Der Vorschau-Server liest nur Dateien unter dem Ergebnisordner. Pfadausbrüche und Symlinks nach außen werden abgelehnt.

Grenzen:

- Nur statische Builds. Ein Vite-Dev-Server mit HMR, `npm install` oder WebSockets ist nicht freigeschaltet.
- Externe Assets, CDNs und Netzwerk-APIs werden durch die CSP blockiert. Das ist Absicht.
- Die Vorschau ist keine Sandbox für den Browser. Ein Browser-Exploit bleibt eine Restgrenze.
- Auf dem zweiten Server fehlt der lokale Build. Dort erscheint der Button nur, wenn ein statisches Ergebnis veröffentlicht wurde.

## Datenaktualisierung

Der Hub liest bei jeder Anfrage neu. Nach einem `git pull` sind neue veröffentlichte Läufe sofort sichtbar. Kein Neustart nötig.

Nach einer Änderung an Code oder Assets:

```bash
npm test
scripts/install-hub-service.sh
```

Der Installer startet den Dienst neu. Ein Neustart von T3 Code, Wrapt oder anderen Diensten ist nicht nötig.

## Fehlerbehebung

| Symptom | Prüfung |
|---|---|
| `EADDRINUSE` | `ss -ltnp | grep 4310`; keinen fremden Prozess beenden |
| Hub nur auf 127.0.0.1 | Tailscale-IP vorhanden? `tailscale ip -4` |
| Keine Vorschau | `bench isolation status`, `bench show <id>` |
| Vorschau startet nicht | `.data/previews/<id>.log` lesen |
| 403 im Hub | Seite neu laden, CSRF-Token ist an den Prozess gebunden |
| 404 nach Git-Pull | Lauf ist nicht veröffentlicht oder `results/` nicht gepullt |

Der Hub fasst keine Nutzer-Previews, Wrapt-Slots oder T3-Sitzungen an. Port 4310 und 4400–4499 sind für dieses Projekt reserviert; vor einer Änderung prüfen, ob sie frei sind.
