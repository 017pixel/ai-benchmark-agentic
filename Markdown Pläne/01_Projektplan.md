# Projektplan: AI Benchmark Agentic

## Ziel und Stand

Eine persönliche Benchmark-Umgebung vergleicht Coding-Modelle anhand vor allem visueller, browserbasierter Aufgaben. Der Coordinator nimmt Aufträge im T3-Code-Chat entgegen; ein Hub im Tailscale-Netz zeigt die Läufe und öffnet ihre Ergebnisse. Diese Datei ist ein Umsetzungsplan. Die Plattform, die Abschottung und der Hub existieren noch nicht.

Das Repository ist öffentlich und liegt auf beiden Servern. Prompts und veröffentlichte Ergebnisse werden über GitHub geteilt. Ein automatischer Gleichstand entsteht durch Git allein nicht: Abruf, Konfliktbehandlung und Veröffentlichung müssen ausdrücklich gestaltet werden.

## Arbeitsablauf

1. Eine Person legt eine einfache Markdown-Datei im Prompt-Ordner an oder wählt eine vorhandene Datei im Chat aus. Es gibt keine Pflicht für Frontmatter, Formulare oder besondere Benennung.
2. Im Chat bestimmt sie Modelle, Anbieter, verfügbare Reasoning-Stufen, Anzahl der Wiederholungen und die erlaubten Werkzeuge. Der Coordinator prüft die Verfügbarkeit der gewählten Kombinationen. Nicht unterstützte Varianten werden als solche gemeldet, nie still ersetzt.
3. Vor dem Start wird der genaue Inhalt der Aufgabe als unveränderlicher Snapshot mit Hash gesichert. Zusätzlich werden konkrete Modellkennung, Provider, Harness, Optionen, Werkzeugfreigaben und Zeitpunkt festgehalten. Ein geänderter Prompt ergibt eine neue Version.
4. Jeder Lauf erhält eine eindeutige Kennung und einen eigenen abgeschotteten Arbeitsbereich. Das getestete Modell erhält ausschließlich den festgelegten Auftrag und die eine ausgewählte Markdown-Aufgabe. Gleiche Aufgaben und Regeln gelten für alle verglichenen Varianten.
5. Der Coordinator startet die Läufe über die tatsächlich unterstützten T3-Delegationstools. Während der Bearbeitung sendet er dem getesteten Modell keine Hinweise oder Korrekturen. Wiederholungen bleiben eigenständige Läufe, auch wenn Modell und Einstellungen identisch sind.
6. Nach Abschluss, Abbruch oder Fehler sichert der Coordinator Ergebnis und soweit verfügbar den Arbeitsverlauf. Anschließend prüft er Umsetzung, sichtbares Verhalten, Fehler und mögliche Regelverstöße. Er unterscheidet belegte Befunde von Vermutungen und hält fest, wenn Informationen zur Arbeit nicht vorliegen.
7. Der Coordinator vergibt eine begründete Gesamtnote von 1 bis 100. Deine eigene Punktzahl und dein Feedback bleiben getrennt davon und werden auf Wunsch im Chat ergänzt oder geändert. Es gibt keine verpflichtenden Einzelkriterien als Punkteschema.
8. Nach einer Prüfung auf veröffentlichbare Inhalte werden Daten und Ergebnisse nach GitHub übernommen und auf den anderen Server geholt. Konflikte und ungesicherte lokale Änderungen blockieren den automatischen Abgleich statt überschrieben zu werden.

## Aufgaben

Die erste Sammlung umfasst die sechs unveränderten Dateien aus dem früheren Repository sowie Pixelporträts und eine Webseite mit genau zwei HEX-Farben. Ein Lauf muss eine eigenständig startbare Webanwendung erzeugen. HTML, CSS und JavaScript oder React sind passend; `npm install` und `npm run dev` sind der gemeinsame Startvertrag, sofern die jeweilige Aufgabe nichts anderes festlegt. Bestehende importierte Prompts bleiben unverändert; ein etwaiger zusätzlicher Startvertrag wird als identischer Rahmenauftrag gespeichert.

Beim Porträt-Test sollen drei 256 × 256 Pixel große, leicht angewinkelte Köpfe dargestellt werden: Mann, Frau und eine vom Modell gewählte berühmte Person. Beim Zwei-Farben-Test sind genau zwei Farben ohne weitere Farbtöne vorgegeben. Die Prüfung muss auch Transparenz, Bilder, Antialiasing und Browserdarstellung berücksichtigen und transparent dokumentieren, was tatsächlich messbar ist.

Neue Aufgaben können jederzeit als gewöhnliche Markdown-Datei hinzukommen. Dateien werden nicht automatisch als laufender Auftrag ausgeführt. Änderungen an vorhandenen Aufgaben dürfen frühere Ergebnisse nicht nachträglich verändern.

## Abschottung und Sicherheit

Ein separater Ordner oder Git-Worktree verhindert keinen Zugriff auf andere Läufe. Vor der Implementierung muss nachgewiesen werden, welche Isolation die T3-Delegation tatsächlich unterstützt und ob eine zusätzliche Betriebssystem-Isolation mit den ausgewählten Providern und ihren Werkzeugen vereinbar ist. Das ist ein technischer Untersuchungsauftrag, keine bereits zugesagte Funktion.

Ziel: Ein Lauf sieht nur seine Aufgabe und seinen Arbeitsbereich; keine anderen Läufe, Host-Dateien, Git-Zugangsdaten oder fremden Secrets. Schreibzugriffe, Prozessstarts, Netzwerk, Ressourcen und Laufzeit werden begrenzt. Auch erzeugte Anwendungen und deren Abhängigkeiten sind nicht vertrauenswürdig und brauchen für Installation, Start und Darstellung einen getrennten Schutz. Separate Browser-Origins und geeignete Sandbox-Grenzen sind zu prüfen.

T3-Anmeldung und Provider-Zugriff müssen funktionieren, ohne Credentials dem Modell oder erzeugtem Code offenzulegen. Diese Kombination ist vorab praktisch zu beweisen. Ein Test muss versuchen, fremde Dateien zu lesen und zu schreiben; zusätzlich Netzwerk- und Prozessgrenzen testen. Solange das nicht nachgewiesen ist, werden Läufe nicht als technisch isoliert bezeichnet oder automatisch ausgeführt. Docker steht nur auf dem 3070 zur Verfügung und ist deshalb keine stillschweigende Zwei-Server-Lösung.

Das öffentliche Repository darf keine Tokens, Sitzungsdaten, personenbezogenen Informationen oder versehentlich mitgeschnittenen Geheimnisse enthalten. Vor Veröffentlichung werden Aufgaben, Logs, Dateien und Abhängigkeiten geprüft; bei Verdacht wird der Import gestoppt. Ein späterer Fund erfordert gesonderte Bereinigung und gegebenenfalls Rotation, da Git-Historie öffentlich bleibt.

## Daten und Vergleichbarkeit

Für jede Aufgabe: stabiler Name, Snapshot und Hash. Für jeden Lauf: eindeutige ID, Zeitstempel, Server, Modell, Provider, Harness, Reasoning-Option, Wiederholungsnummer, Status, Auftragssnapshot und Freigaben. Mögliche Zustände: vorbereitet, läuft, abgeschlossen, fehlgeschlagen und abgebrochen. Fehlende Daten werden als unbekannt markiert statt erfunden.

Ergebnisse umfassen Quellcode und gegebenenfalls Textantwort, Startanweisungen, Ablaufzusammenfassung, beobachtbare Fehler, belegte Regelverstöße, Coordinator-Bewertung und persönliche Bewertung. Dauer und Kosten nur erfassen, wenn zuverlässig verfügbar; keine erfundenen Zahlen. Bewertungsänderungen sollen nachvollziehbar bleiben. Referenzen auf große Dateien und Repository-Wachstum früh prüfen; generierte Abhängigkeiten, Build-Dateien und Secrets gehören nicht ins Repo.

Vergleichbarkeit verlangt identischen Aufgaben-Snapshot und dokumentierte Rahmenbedingungen. Unterschiedliche Anbieter, Werkzeuge, Modellversionen oder Budgets werden angezeigt; gleiche Reasoning-Namen sind nicht automatisch gleichwertig. Wiederholungen werden einzeln gezeigt.

## Hub und Ergebnisstart

Der Hub ist eine schlanke Übersicht für Desktop und Mobilgeräte im eigenen Tailscale-Netz. Er zeigt Modelle, Aufgaben, Reasoning, Status, Datum und Bewertungen und erlaubt Filter nach Modell und Aufgabe. Eine Laufansicht zeigt Aufgabenfassung, Zusammenfassung, eigene Rückmeldung, Fehler und Textantwort. Konfiguration und Bearbeitung bleiben im T3-Chat.

Ein Button startet oder öffnet das ausgewählte fertige Ergebnis in einem neuen Tab. Das Ergebnis kann einen eigenen Prozess benötigen; sichere Portzuweisung, Zustand, fehlgeschlagener Start und kontrolliertes Stoppen müssen sichtbar sein. Keine bestehenden Nutzer-Previews, Ports oder Sessions verändern. Eine technische Schutzgrenze ist auch für den Ergebnisstart Pflicht. Der Hub selbst startet keine neuen Benchmarks per Knopfdruck.

Öffentliches GitHub-Repository und privater Hub sind zwei verschiedene Dinge. Zugang zum Hub muss auf das Tailscale-Netz begrenzt und überprüft werden; der konkrete Betrieb auf beiden Servern und die sichere Freigabe werden vor der Implementierung geklärt. Kein öffentliches Vercel-Deployment ist geplant.

## Technik und Reihenfolge

1. Fähigkeiten von T3-Code-Delegation, verfügbaren Modellen und Reasoning-Optionen anhand der tatsächlich verfügbaren Tools prüfen. Unterstützte Einstellungen nicht aus Namen ableiten. Ermitteln, welche Arbeitsverläufe nach Abschluss abrufbar sind.
2. Isolation und sicheren Ergebnisstart als kleinen Machbarkeitstest auf beiden Maschinen untersuchen. Scheitert die Schutzgrenze, zuerst eine kompatible Alternative entwerfen; keine ungeschützte Ausführung als Ersatz ausgeben.
3. Datenmodell, eindeutige Lauf-IDs, Prompt-Snapshots und sicheren Git-Austausch festlegen. Die Formate versionieren, Konflikte behandeln und Wiederherstellung testen.
4. Projektlokalen Coordinator-Skill entwickeln: neue Aufgaben wählen, Läufe konfigurieren und starten, Ergebnisse prüfen und Bewertungen eintragen. T3-Code-Tools bleiben die Schnittstelle; keine eigene Modell-API voraussetzen.
5. Einen lokalen Hub mit einem passenden Web-Stack und kleinem Server zur sicheren Dateiausgabe und Prozessverwaltung bauen. Stack, Berechtigungsmodell und Portkonzept erst nach dem Isolationstest endgültig wählen. Keine PWA oder Cloud-Datenbank voraussetzen.
6. Tests für Daten, Grenzen, T3-Adapter, Abbrüche, Start und Stop, Git-Konflikte und Schutz vor Geheimnissen schreiben. Darstellung und Ergebnisstart im T3-Browser mit eigenem Testserver prüfen; beide Server verifizieren.
7. Betrieb, Backup, Wiederherstellung und Update-Vertrag dokumentieren. Reproduzierbaren Start und Tailscale-Zugriff prüfen. Erst dann über einen dauerhaften Dienst entscheiden.

## Offene Entscheidungen

- Erste Modellanbieter und konkrete Reasoning-Varianten bestimmt der Nutzer bei einem Lauf. Internetzugriff und verfügbare Tools sind ebenfalls pro Benchmark zu entscheiden; derzeit nicht festgelegt.
- Ob technische Isolation mit den gewählten T3-Providern auf beiden Servern erreichbar ist, ist ungeprüft. Gleiches gilt für Start, Zugang und Ressourcenlimits von Ergebnissen.
- Bewertungsmaßstab, Zeit- und Kostenlimits sowie Vorgehen bei unvollständigen Läufen vor dem ersten Vergleich festlegen und dokumentieren.
- Synchronisation über GitHub braucht eine konkrete Strategie für gleichzeitige Änderungen und große Ergebnisse. Öffentliche Veröffentlichung bleibt ein eigener überprüfter Schritt.
