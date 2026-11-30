export const T3_DELEGATION = {
  checkedAt: '2026-11-30',
  checkedAtLabel: '30.11.2026',
  source: 'delegate_task-Schema der T3-Code-Delegation, 30.11.2026',
  isolationModes: ['shared', 'worktree'],
  note: 'Das delegate_task-Werkzeug bietet shared und worktree als Checkout-Modi. Ein Worktree ist ein separater Git-Checkout, aber keine Betriebssystem-Isolation. Runtime-Modi wie full-access sind Berechtigungsstufen des Harness, keine Sandbox. Deshalb bleibt die Modell-Ausführung gesperrt, bis T3 eine nachweisbare Grenze bereitstellt oder ein separater, getesteter Ausführungsweg existiert.',
  benchmarkStatus: 'unproven',
};
