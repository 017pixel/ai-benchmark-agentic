# Isolation und Prüfverfahren

## Ergebnis vorweg

| Prüfung | Ergebnis |
|---|---|
| Erzeugter Code in OS-Sandbox | 3060 bestanden; 3070 durch AppArmor blockiert |
| Host-Dateien lesen | auf 3060 blockiert |
| Host-Dateien schreiben | auf 3060 blockiert |
| Ausgehendes Netzwerk | auf 3060 blockiert |
| Ressourcenlimits | auf 3060 systemd-Scope, MemoryMax 1024 MB, CPUQuota 150 %, TasksMax 512 |
| T3-Modellprozess isoliert | nein |
| Benchmark-Läufe | gesperrt |

Der Nachweis für die Sandbox gilt nur für ausgeführten Code. Er ist kein Nachweis für einen T3-Kind-Thread und darf nicht als solcher verwendet werden.

## T3-Delegation: was tatsächlich vorhanden ist

Geprüft am 30.11.2026 anhand des tatsächlich verfügbaren `delegate_task`-Schemas und der Orchestrator-Fähigkeiten:

- `isolation` kennt genau `shared` und `worktree`.
- `shared` nutzt den Arbeitsordner des Parents.
- `worktree` erstellt einen separaten Git-Checkout ab dem Parent-Commit. Das trennt Dateien und Commits, aber keine Prozesse, Zugriffsrechte oder Netzwerk.
- `runtimeMode` kennt `inherit`, `approval-required`, `auto-accept-edits`, `auto` und `full-access`. Das sind Berechtigungsstufen des Harness, keine Betriebssystem-Sandbox. `full-access` bedeutet Vollzugriff auf den Host.
- Es gibt im Schema keinen Container-, Namespace-, Seccomp- oder Netzwerkparameter.
- Der Kind-Thread erhält keinen separaten Systembenutzer und keine eigene Netzwerkgrenze.

Damit ist die im Projektplan geforderte Trennung zwischen getestetem Modell und Host nicht belegt. Ein Worktree wäre eine falsche Sicherheitszusage. Deshalb wurde kein Benchmark gestartet.

## Sandbox für erzeugten Code

`scripts/sandbox.sh` startet einen Prozess in:

- User-Namespace mit Mapping des eigenen Benutzers auf Root innerhalb der Namespace
- Mount-Namespace mit einer eigenen Wurzel
- PID-Namespace, damit nur eigene Prozesse sichtbar sind
- Netzwerk-Namespace ohne externe Schnittstellen
- UTS-Namespace mit eigenem Hostnamen

Im Einzelnen:

- `/usr`, `/bin`, `/lib`, `/lib64`, `/sbin` kommen read-only aus dem Host. Notwendige Bibliotheken und Node bleiben verfügbar.
- `/etc` wird minimal neu aufgebaut: Passwort- und Gruppenliste, Hosts, leere Resolver-Datei, CA-Zertifikate. Host-Passwörter und Host-Schlüssel sind nicht enthalten.
- `/proc` ist frisch gemountet. `/dev` enthält nur `null`, `zero`, `random`, `urandom`, `tty`, `pts` und `shm`.
- `/tmp` und `/dev/shm` sind tmpfs mit Größenlimit.
- Nur der übergebene Arbeitsordner wird beschreibbar eingebunden.
- Die Umgebung wird mit `env -i` geleert. Tokens, SSH-Agent und Proxy-Variablen werden nicht übernommen.
- Nach dem Aufbau werden alle Capabilities mit `setpriv` abgelegt. Der Prozess kann `/usr` nicht wieder beschreibbar mounten.
- Ressourcenlimits kommen von `systemd-run --user --scope`: `MemoryMax`, `MemoryHigh`, `CPUQuota`, `TasksMax`. Der Aufrufer beendet die Prozessgruppe nach einem Timeout.
- Dateigröße, Prozesszahl und Dateideskriptoren werden zusätzlich per `ulimit` begrenzt.

### Prüfungen

Der Befehl `bench isolation probe` führt einen echten Prozess in der Sandbox aus und prüft:

| Prüfung | Erwartung |
|---|---|
| Host-Dateien lesen | `AGENTS.md`, privater SSH-Schlüssel und `/etc/shadow` nicht lesbar |
| Host-Dateien schreiben | kein Schreibzugriff außerhalb des Arbeitsordners |
| Host-Pfade | `/projects`, `/home`, `/var/lib`, `/run/user`, `/opt` fehlen |
| Systemdateien | `/usr` ist read-only |
| Arbeitsordner | Schreiben und Lesen funktioniert |
| Umgebung | keine Host-Geheimnisse |
| Prozesse | nur PID 1 und eigene Prozesse, PID 1 ist nicht systemd |
| Capabilities | effektive Capabilities sind leer |
| Mounts | keine Host-Pfade als Mountpunkt |
| Geräte | kein `/dev/mem`, kein `/dev/kmsg` |
| Netzwerk | keine Verbindung zu 1.1.1.1:53 |
| DNS | keine Namensauflösung |
| Limits | systemd-Scope aktiv |
| Protokoll | gültiges JSON |

Der Nachweis wird unter `.data/proofs/<hostname>.json` gespeichert. Er ist an Hostname, Skript-Hash, Ablaufdatum und Prüfergebnis gebunden. Eine Kopie von einem anderen Server ist ungültig. Ändert sich `scripts/sandbox.sh`, wird der Nachweis ungültig.

### Was die Sandbox nicht leistet

- Der Kernel wird geteilt. Ein Kernel-Exploit bleibt eine Restgrenze. Es gibt kein Seccomp-Profil und keine vollständige Capability-Beschränkung.
- GPU, WebGL und der T3-Browser sind nicht Teil der Sandbox. Die Vorschau läuft im normalen Browser des Nutzers.
- `npm install` ist nicht freigeschaltet. Es bräuchte einen kontrollierten Registry-Proxy und einen eigenen Test. Die aktuelle Vorschau dient nur statischen Builds.
- Der Arbeitsordner liegt auf dem Host-Dateisystem. Die tmpfs-Grenze gilt für `/tmp`, nicht für ein unbegrenztes Projektverzeichnis. Läufe werden deshalb mit Timeout und Größenprüfung behandelt.
- Die Sandbox verhindert keine Seitenkanäle über CPU, Cache oder Zeitmessung.
- Sie schützt keine Zugangsdaten, die ein Modell ohnehin im T3-Prozess sieht.

### Serverunterschied 3070

Auf dem 3070 blockiert `kernel.apparmor_restrict_unprivileged_userns=1` das Anlegen einer User-Namespace. `unshare --user --map-root-user true` endet mit `Operation not permitted`. Deshalb kann dort kein Sandbox-Nachweis erzeugt werden. Die Hub-Seite zeigt den Nachweis als ungültig, und die Ergebnisvorschau bleibt gesperrt.

Die Einstellung wurde nicht verändert. Sie ist eine Sicherheitsmaßnahme des Hosts. Eine Freigabe bräuchte eine bewusste Entscheidung, ein eigenes AppArmor-Profil oder einen anderen, getesteten Ausführungsweg. Ein stilles Abschalten der Schutzmaßnahme wäre kein akzeptabler Ersatz.

## Warum Benchmark-Läufe gesperrt bleiben

Der Plan verlangt, dass ein Lauf nur seine Aufgabe und seinen Arbeitsbereich sieht, keine Host-Dateien, Git-Zugangsdaten oder fremden Secrets. Für den Modellprozess ist das mit dem vorhandenen `delegate_task` nicht erreichbar. Ein Lauf in einem Worktree hätte weiterhin:

- Lesezugriff auf Host-Pfade je nach Harness und Werkzeug
- Netzwerkzugriff
- Zugriff auf den T3-Prozess und dessen Umgebung
- keinen eigenen Systembenutzer
- keine Ressourcengrenze, die nicht vom Harness durchgesetzt wird

Deshalb gibt es keinen `bench run`-Befehl, der stillschweigend delegiert. Der Coordinator-Skill verweigert den Start. Der Hub zeigt die Sperre sichtbar.

## Freigabeweg

Eine spätere Freigabe braucht einen neuen, belastbaren Nachweis für den Modellprozess, nicht nur für erzeugten Code. Möglich wären:

1. T3 stellt eine echte Sandbox oder einen eigenen Systembenutzer für Kind-Threads bereit.
2. Ein separater Ausführungsweg startet ein Agenten-CLI in der OS-Sandbox, mit einem Proxy, der nur die nötigen Provider-Endpunkte erreicht und Zugangsdaten nicht im Sandbox-Dateisystem ablegt.
3. Ein eigener Container oder eine VM auf dem 3070 mit getrenntem Benutzer, Netzwerk und Dateisystem.

Jeder Weg braucht denselben Test: fremde Dateien lesen und schreiben, Netzwerk, Prozesse, Umgebung, Ressourcen, Abbruch und Wiederaufnahme. Erst danach darf `bench run` oder ein Delegationsschritt freigegeben werden. Docker steht nur auf dem 3070 zur Verfügung; das ist keine Zwei-Server-Lösung.

## Reproduktion

```bash
node bin/bench.mjs isolation status
node bin/bench.mjs isolation probe
```

Der Probe-Lauf dauert wenige Sekunden und schreibt nichts außerhalb von `.data/` und dem temporären Arbeitsordner. Er verändert keine Nutzer-Previews, Ports oder Dienste.
