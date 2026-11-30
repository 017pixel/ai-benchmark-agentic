---
name: benchmark-hub
description: Startet, prüft und wartet den AI-Benchmark-Hub im Tailscale-Netz. Verwende diesen Skill für Hub-Dienst, Tailscale-Adresse, Healthcheck, Sichtprüfung im T3-Browser und Vorschau-Fehler. Ändert keine fremden Previews, Ports oder Dienste.
---

# Benchmark-Hub

## Zweck

Der Hub zeigt Läufe und Bewertungen im Tailnet. Er startet keine Benchmarks. Konfiguration und Bewertung bleiben im T3-Chat.

## Regeln

- Nur den eigenen Hub auf Port 4310 und Vorschauen auf 4400–4499 anfassen.
- Keine Nutzer-Previews, Wrapt-Slots, T3-Sitzungen oder fremden Ports verändern.
- T3 Code, Wrapt, code-server und Hermes nicht neu starten.
- Der Hub lauscht nur auf der Tailscale-Adresse. Kein `0.0.0.0` ohne ausdrückliche Freigabe.
- Keine Anmeldung im Hub. Der Schutz ist das Tailnet. Keine öffentliche Freigabe.
- Keine Benchmarks über den Hub starten. Es gibt keinen solchen Knopf.

## Prüfen

```bash
ss -ltn | grep -E ':(4310|44[0-9][0-9])\b'
curl -fsS "http://$(tailscale ip -4 | head -1):4310/healthz"
systemctl --user status ai-benchmark-hub.service
journalctl --user -u ai-benchmark-hub.service -n 30 --no-pager
```

Erwartet: Health `ok`, Version, Anzahl Läufe. Der Port lauscht auf der Tailscale-IPv4, nicht auf `0.0.0.0`.

## Starten oder aktualisieren

```bash
cd /projects/ai-benchmark-agentic
git pull --ff-only
npm test
scripts/install-hub-service.sh
```

Der Installer ist idempotent. Er startet den Dienst beim ersten Mal und startet ihn bei einer Aktualisierung neu. Ein reiner Datenpull braucht keinen Neustart.

## Sichtprüfung

1. Eigenen Testserver auf einem freien Port starten, nicht den Nutzer-Hub:
   `BENCH_HUB_HOST=127.0.0.1 BENCH_HUB_PORT=4399 node bin/bench.mjs hub`
2. Im T3-Browser `http://127.0.0.1:4399/` öffnen.
3. Übersicht, Filter, Detailseite und Isolation-Seite prüfen.
4. Mobile Breite prüfen.
5. Konsole auf Fehler prüfen.
6. Screenshot für den Bericht.
7. Tab schließen, Testserver beenden. Den Nutzer-Hub nicht anfassen.

Für die Sichtprüfung reicht ein temporärer Demo-Lauf in einem separaten Datenverzeichnis. Er wird nicht veröffentlicht.

## Vorschau

- Button `Ergebnis öffnen` startet einen statischen Server auf einer eigenen Origin.
- Voraussetzung: gültiger Sandbox-Nachweis und `index.html`.
- Zustand, Port und Fehler stehen in der Oberfläche und in `.data/previews/<id>.log`.
- `Stoppen` beendet die Prozessgruppe.
- Ein Hub-Neustart beendet die Vorschau nicht. Nach einem Serverneustart den Zustand prüfen.
- Nur statische Builds. Kein `npm install`, kein Dev-Server, keine WebSockets.

## Fehler

| Symptom | Vorgehen |
|---|---|
| Port belegt | Prozess identifizieren; nicht blind beenden; fremden Dienst melden |
| Hub auf 127.0.0.1 | `tailscale ip -4` prüfen; Dienst neu starten |
| Vorschau gesperrt | `bench isolation status`; Probe auf diesem Server ausführen |
| Vorschau startet nicht | Log lesen; fehlendes `index.html` oder Portkonflikt |
| 403 | Seite neu laden; CSRF-Token ist an den Prozess gebunden |
| Keine Läufe | `bench list`; veröffentlichte Läufe brauchen `results/` aus Git |

## Grenzen

- Kein automatischer Deploy. Aktualisierung über Git und Installer.
- Kein Datenbank-Backend. JSON-Dateien und Git.
- Kein öffentlicher Zugang. Kein Vercel.
- Der Isolationsnachweis ist hostgebunden und wird nicht über Git verteilt.
