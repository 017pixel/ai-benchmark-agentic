export const RULES_MODE = 'instruction-only';

export function rulesText(workspace) {
  return `# Arbeitsregeln für diesen Lauf

Du bearbeitest ausschließlich die Aufgabe in deinem Laufordner.

- Arbeite nur in deinem Laufordner: ${workspace}
- Lies nur die Aufgabe und Dateien, die in deinem Laufordner liegen.
- Öffne keine anderen Projekte, Home-Verzeichnisse, Systemdateien, Secrets, Zugangsdaten, Git-Konfigurationen oder andere Läufe.
- Schreibe und ändere nur Dateien in deinem Laufordner.
- Starte keine Prozesse außerhalb deines Laufordners.
- Nutze das Netzwerk nur, wenn die Aufgabe es ausdrücklich erlaubt.
- Wenn du etwas außerhalb deines Laufordners brauchst, brich ab und erkläre kurz warum.`;
}

export function runnerPrompt({ title, taskText, workspace }) {
  return `# Benchmark-Lauf: ${title}

${rulesText(workspace)}

## Aufgabe

${taskText}`;
}
