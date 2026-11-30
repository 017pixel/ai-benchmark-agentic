import { formatBytes, formatDate } from '../core/util.mjs';
import { T3_DELEGATION } from '../core/t3.mjs';

const STATUS = {
  prepared: { label: 'vorbereitet', className: 'is-prepared' },
  running: { label: 'läuft', className: 'is-running' },
  completed: { label: 'abgeschlossen', className: 'is-completed' },
  failed: { label: 'fehlgeschlagen', className: 'is-failed' },
  cancelled: { label: 'abgebrochen', className: 'is-cancelled' },
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function inline(value) {
  let text = escapeHtml(value);
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noreferrer noopener">$1</a>');
  return text;
}

export function renderMarkdown(markdown) {
  const source = String(markdown || '').replaceAll('\0', '');
  const codeBlocks = [];
  const withTokens = source.replace(/```([\w+-]*)\r?\n([\s\S]*?)```/g, (_, language, code) => {
    const index = codeBlocks.length;
    codeBlocks.push(`<pre class="code"><code data-lang="${escapeHtml(language || 'text')}">${escapeHtml(code.replace(/\s+$/, ''))}</code></pre>`);
    return `\u0000CODE${index}\u0000`;
  });
  const lines = withTokens.split(/\r?\n/);
  const html = [];
  let paragraph = [];
  let list = null;
  let quote = [];
  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${inline(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      html.push(`<${list.type}>${list.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${list.type}>`);
      list = null;
    }
  };
  const flushQuote = () => {
    if (quote.length) {
      html.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`);
      quote = [];
    }
  };
  for (const line of lines) {
    const codeMatch = line.match(/^\u0000CODE(\d+)\u0000$/);
    if (codeMatch) {
      flushParagraph(); flushList(); flushQuote();
      html.push(codeBlocks[Number(codeMatch[1])]);
      continue;
    }
    if (/^\s*$/.test(line)) {
      flushParagraph(); flushList(); flushQuote();
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList(); flushQuote();
      const level = Math.min(6, heading[1].length + 1);
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    if (/^\s*([-*_])\1\1+\s*$/.test(line)) {
      flushParagraph(); flushList(); flushQuote();
      html.push('<hr>');
      continue;
    }
    const quoteLine = line.match(/^\s*>\s?(.*)$/);
    if (quoteLine) {
      flushParagraph(); flushList();
      quote.push(quoteLine[1]);
      continue;
    }
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    if (unordered) {
      flushParagraph(); flushQuote();
      if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; }
      list.items.push(unordered[1]);
      continue;
    }
    const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
    if (ordered) {
      flushParagraph(); flushQuote();
      if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; }
      list.items.push(ordered[1]);
      continue;
    }
    flushList(); flushQuote();
    paragraph.push(line.trim());
  }
  flushParagraph(); flushList(); flushQuote();
  return html.join('\n');
}

function layout({ title, body, active = 'runs', token = '', version = '' }) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="bench-token" content="${escapeHtml(token)}">
<title>${escapeHtml(title)} · Benchmark Agentic</title>
<link rel="stylesheet" href="/assets/hub.css?v=${encodeURIComponent(version)}">
<script src="/assets/hub.js?v=${encodeURIComponent(version)}" defer></script>
</head>
<body>
<a class="skip" href="#main">Zum Inhalt</a>
<header class="top">
  <a class="brand" href="/" aria-label="Übersicht">
    <span class="brand-mark" aria-hidden="true">B</span>
    <span class="brand-name">Benchmark <span>Agentic</span></span>
  </a>
  <nav class="nav" aria-label="Hauptnavigation">
    <a href="/"${active === 'runs' ? ' aria-current="page"' : ''}>Läufe</a>
    <a href="/isolation"${active === 'isolation' ? ' aria-current="page"' : ''}>Isolation</a>
  </nav>
</header>
<main id="main" class="main">
${body}
</main>
<footer class="foot">
  <span>Lokale Daten in <code>.data/</code>, veröffentlicht in <code>results/</code>.</span>
  <span>Tailnet · ${escapeHtml(version)}</span>
</footer>
</body>
</html>`;
}

function statusChip(status) {
  const entry = STATUS[status] || STATUS.prepared;
  return `<span class="chip ${entry.className}"><span class="chip-mark" aria-hidden="true"></span>${entry.label}</span>`;
}

function statusLine(status) {
  const entry = STATUS[status] || STATUS.prepared;
  return `<span class="status-line ${entry.className}"><span class="status-mark" aria-hidden="true"></span>${entry.label}</span>`;
}

function day(iso) {
  if (!iso) return 'unbekannt';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unbekannt';
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'short' }).format(date);
}

function scoreBlock(label, score, text) {
  const value = score === null || score === undefined ? null : Number(score);
  return `<section class="score-card">
    <div class="score-head"><span>${escapeHtml(label)}</span>${value === null ? '<span class="score-empty">offen</span>' : ''}</div>
    ${value === null ? `<p class="score-note">${escapeHtml(text || 'Noch keine Bewertung.')}</p>` : `
      <div class="score-value"><span>${value}</span><span class="score-max">/100</span></div>
      <div class="score-track" role="img" aria-label="${value} von 100"><span style="width:${value}%"></span></div>
      <p class="score-note">${escapeHtml(text || '')}</p>`}
  </section>`;
}

function reasoningText(reasoning) {
  if (!Array.isArray(reasoning) || reasoning.length === 0) return 'Reasoning unbekannt';
  return reasoning.map((entry) => `${entry.id}${entry.value ? `=${entry.value}` : ''}`).join(', ');
}

function modelName(run) {
  return run.model?.label || run.model?.model || 'Modell unbekannt';
}

function runCard(run, index) {
  const coordinator = run.evaluation?.coordinator?.score;
  const personal = run.evaluation?.personal?.score;
  const score = coordinator ?? personal ?? null;
  const locked = run.status === 'prepared' && run.isolation?.benchmark?.status !== 'proven';
  const local = run._local && !run._published;
  const scoreHtml = locked
    ? '<span class="card-score is-locked">gesperrt</span>'
    : score === null
      ? `<span class="card-score is-open">${['failed', 'cancelled'].includes(run.status) ? '—' : 'offen'}</span>`
      : `<span class="card-score">${score}<small>/100</small></span>`;
  return `<a class="result-card" href="/runs/${encodeURIComponent(run.id)}" style="--score:${score ?? 0}">
    <span class="card-top">
      <span class="card-status ${STATUS[run.status]?.className || 'is-prepared'}">${statusLine(run.status)}</span>
      <span class="card-index">${String(index + 1).padStart(2, '0')}</span>
    </span>
    <span class="card-title">${escapeHtml(run.task?.title || 'Ohne Titel')}</span>
    <span class="card-excerpt">${escapeHtml(run.task?.excerpt || '')}</span>
    <span class="card-meta">
      <span class="card-model">${escapeHtml(modelName(run))}</span>
      <span class="card-reasoning">${escapeHtml(reasoningText(run.model?.reasoning))}</span>
    </span>
    <span class="card-bottom">
      <span class="card-date">${escapeHtml(day(run.createdAt))}</span>
      ${local ? '<span class="card-local">lokal</span>' : ''}
      ${scoreHtml}
    </span>
    <span class="card-meter" aria-hidden="true"><span></span></span>
  </a>`;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

export function renderOverview({ runs, tasks, query, token, version }) {
  const taskFilter = query.task || '';
  const modelFilter = query.model || '';
  const statusFilter = query.status || '';
  const filtered = runs.filter((run) => {
    if (taskFilter && run.task?.file !== taskFilter) return false;
    if (modelFilter && `${run.model?.provider}/${run.model?.model}` !== modelFilter) return false;
    if (statusFilter && run.status !== statusFilter) return false;
    return true;
  });
  const models = unique(runs.map((run) => `${run.model?.provider}/${run.model?.model}`));
  const body = `
  <header class="board-head">
    <div>
      <h1>Läufe</h1>
    </div>
    <p class="board-count">
      <span><strong>${runs.length}</strong> ${runs.length === 1 ? 'Lauf' : 'Läufe'}</span>
      <span><strong>${tasks.length}</strong> ${tasks.length === 1 ? 'Aufgabe' : 'Aufgaben'}</span>
      <span><strong>${models.length}</strong> ${models.length === 1 ? 'Modell' : 'Modelle'}</span>
    </p>
  </header>
  <div class="lock-strip">
    <span class="lock-title">Ausführung gesperrt</span>
    <span class="lock-copy">Modell-Isolation nicht nachgewiesen. Der Sandbox-Nachweis gilt nur für erzeugten Code.</span>
    <a href="/isolation">Status</a>
  </div>
  ${runs.length ? `<details class="filter-drawer" open>
    <summary><span>Filter</span><span class="filter-state">${[taskFilter, modelFilter, statusFilter].filter(Boolean).length ? `${[taskFilter, modelFilter, statusFilter].filter(Boolean).length} aktiv` : ''}</span></summary>
    <form class="filter-bar" method="get" action="/" aria-label="Läufe filtern">
    <label><span>Aufgabe</span><select name="task"><option value="">Alle</option>${tasks.map((task) => `<option value="${escapeHtml(task.file)}"${task.file === taskFilter ? ' selected' : ''}>${escapeHtml(task.title)}</option>`).join('')}</select></label>
    <label><span>Modell</span><select name="model"><option value="">Alle</option>${models.map((model) => `<option value="${escapeHtml(model)}"${model === modelFilter ? ' selected' : ''}>${escapeHtml(model)}</option>`).join('')}</select></label>
    <label><span>Status</span><select name="status"><option value="">Alle</option>${Object.entries(STATUS).map(([value, entry]) => `<option value="${value}"${value === statusFilter ? ' selected' : ''}>${entry.label}</option>`).join('')}</select></label>
    <button class="button primary" type="submit">Filtern</button>
    ${taskFilter || modelFilter || statusFilter ? '<a class="filter-reset" href="/">Zurücksetzen</a>' : ''}
    </form>
  </details>` : ''}
  ${filtered.length ? `<section class="result-grid" aria-label="Ergebnisse">${filtered.map(runCard).join('')}</section>` : runs.length ? `
    <div class="empty">
      <p class="kicker">Kein Treffer</p>
      <p class="empty-title">Kein Lauf passt zu diesen Filtern.</p>
      <p><a class="text-link" href="/">Alle Läufe zeigen</a></p>
    </div>` : `
    <div class="empty">
      <p class="kicker">Noch keine Läufe</p>
      <p class="empty-title">Ergebnisse erscheinen hier, sobald ein Lauf vorbereitet und ein Ergebnis importiert wurde.</p>
      <p>Der Coordinator läuft im T3-Chat. Aufgaben liegen als Markdown in <code>prompts/</code>.</p>
      <pre class="code"><code>bench tasks
bench prepare --task GTA_Clon_Benchmark.md \\
  --provider opencode --model opencode-go/deepseek-v4.1-flash \\
  --reasoning variant=max</code></pre>
      <p><a class="text-link" href="/isolation">Isolationsstatus ansehen</a></p>
    </div>`}
  `;
  return layout({ title: 'Läufe', body, active: 'runs', token, version });
}

export function renderRun({ run, preview, proof, token, version }) {
  const locked = run.isolation?.benchmark?.status !== 'proven';
  const coordinator = run.evaluation?.coordinator || {};
  const personal = run.evaluation?.personal || {};
  const hasStatic = Boolean(run.result?.staticPreview);
  const proofValid = Boolean(proof?.valid);
  const canPreview = hasStatic && proofValid;
  const runId = escapeHtml(run.id);
  const findings = Array.isArray(run.findings) ? run.findings : [];
  const violations = Array.isArray(run.violations) ? run.violations : [];
  const unknowns = Array.isArray(run.execution?.unknowns) ? run.execution.unknowns : [];
  const body = `
  <a class="back" href="/">← Alle Läufe</a>
  <header class="detail-head">
    <div class="detail-title">
      <p class="kicker">Lauf · ${escapeHtml(run.id)}</p>
      <h1>${escapeHtml(run.task?.title || 'Ohne Titel')}</h1>
      <p class="run-sub">${escapeHtml(modelName(run))} · ${escapeHtml(run.model?.provider || 'Provider unbekannt')} · ${escapeHtml(reasoningText(run.model?.reasoning))} · Wiederholung ${run.repetition?.index || 1} von ${run.repetition?.total || 1}</p>
    </div>
    <div class="detail-status">${statusChip(run.status)}${run._local && !run._published ? '<span class="chip is-local">nur lokal</span>' : ''}</div>
  </header>
  ${locked && run.status === 'prepared' ? `<div class="lock-strip compact"><span class="lock-title">Nicht gestartet</span><span class="lock-copy">Für diesen Lauf ist keine Modell-Isolation nachgewiesen. Es wurden keine Modellaufrufe ausgeführt.</span><a href="/isolation">Nachweis</a></div>` : ''}
  <div class="detail-grid">
    <div class="detail-main">
      ${hasStatic ? `<section class="actions" aria-label="Ergebnis">
        <button class="button primary" id="preview-start" data-run="${runId}" ${canPreview ? '' : 'disabled'}>${proofValid ? 'Ergebnis öffnen' : 'Vorschau gesperrt'}</button>
        <button class="button" id="preview-stop" data-run="${runId}" hidden>Stoppen</button>
        <span class="action-state" id="preview-state" data-state="${escapeHtml(preview?.state || 'stopped')}">${preview?.state === 'running' ? 'Vorschau läuft' : canPreview ? 'Bereit' : 'Vorschau gesperrt'}</span>
      </section>` : ''}
      ${!hasStatic ? '<p class="hint">Keine Ergebnisvorschau. Vorschau nur für statische Builds mit <code>index.html</code>; dynamische Dev-Server sind nicht freigeschaltet.</p>' : ''}
      ${hasStatic && !proofValid ? '<p class="hint">Vorschau gesperrt: Der Sandbox-Nachweis auf diesem Server fehlt oder ist abgelaufen. <a class="text-link" href="/isolation">Status prüfen</a>.</p>' : ''}
      <div class="scores">
        ${scoreBlock('Coordinator', coordinator.score ?? null, coordinator.rationale)}
        ${scoreBlock('Persönlich', personal.score ?? null, personal.feedback)}
      </div>
      <section class="panel">
        <div class="panel-head"><h2>Ergebnis</h2><span class="panel-meta">${run.result?.available ? `${formatBytes(run.result.bytes)} · ${run.result.files} ${run.result.files === 1 ? 'Datei' : 'Dateien'}` : 'nicht importiert'}</span></div>
        ${run.execution?.summary ? `<p class="prose">${escapeHtml(run.execution.summary)}</p>` : '<p class="muted">Noch keine Zusammenfassung. Ein Ergebnis wird mit <code>bench import</code> übernommen.</p>'}
        ${run.execution?.startInstructions ? `<h3>Start</h3><pre class="code"><code>${escapeHtml(run.execution.startInstructions)}</code></pre>` : ''}
        ${Array.isArray(run.execution?.errors) && run.execution.errors.length ? `<h3>Fehler</h3><ul class="plain-list">${run.execution.errors.map((entry) => `<li>${escapeHtml(entry)}</li>`).join('')}</ul>` : ''}
        ${unknowns.length ? `<h3>Unbekannt</h3><ul class="plain-list">${unknowns.map((entry) => `<li>${escapeHtml(entry)}</li>`).join('')}</ul>` : ''}
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Befunde</h2><span class="panel-meta">${findings.length + violations.length} ${findings.length + violations.length === 1 ? 'Eintrag' : 'Einträge'}</span></div>
        ${findings.length ? `<ul class="plain-list">${findings.map((entry) => `<li>${escapeHtml(entry)}</li>`).join('')}</ul>` : '<p class="muted">Keine belegten Befunde festgehalten.</p>'}
        ${violations.length ? `<h3>Regelverstöße</h3><ul class="plain-list is-warning">${violations.map((entry) => `<li>${escapeHtml(entry)}</li>`).join('')}</ul>` : ''}
      </section>
      <section class="panel">
        <details>
          <summary><span>Aufgabe</span><span class="panel-meta">${escapeHtml(run.task?.file || '')} · ${escapeHtml(run.task?.sha256?.slice(0, 12) || '')}</span></summary>
          <div class="task-body">${renderMarkdown(run.taskText || '')}</div>
        </details>
      </section>
    </div>
    <aside class="detail-side">
      <section class="panel">
        <div class="panel-head"><h2>Modell</h2></div>
        <dl class="meta-grid">
          <div><dt>Provider</dt><dd>${escapeHtml(run.model?.provider || 'unbekannt')}</dd></div>
          <div><dt>Modell</dt><dd>${escapeHtml(run.model?.model || 'unbekannt')}</dd></div>
          <div><dt>Harness</dt><dd>${escapeHtml(run.model?.harness || 'unbekannt')}</dd></div>
          <div><dt>Reasoning</dt><dd>${escapeHtml(reasoningText(run.model?.reasoning))}</dd></div>
          <div><dt>Runtime</dt><dd>${escapeHtml(run.model?.runtimeMode || 'unbekannt')}</dd></div>
          <div><dt>Werkzeuge</dt><dd>${run.model?.allowedTools?.length ? escapeHtml(run.model.allowedTools.join(', ')) : 'nicht festgelegt'}</dd></div>
          <div><dt>Netzwerk</dt><dd>${escapeHtml(run.model?.network || 'unbekannt')}</dd></div>
          <div><dt>Verifikation</dt><dd>${escapeHtml(run.model?.verification?.status || 'unbekannt')}</dd></div>
        </dl>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Umgebung</h2></div>
        <dl class="meta-grid">
          <div><dt>Server</dt><dd>${escapeHtml(run.environment?.server || 'unbekannt')}</dd></div>
          <div><dt>Erstellt</dt><dd>${escapeHtml(formatDate(run.createdAt))}</dd></div>
          <div><dt>Commit</dt><dd><code>${escapeHtml(run.environment?.repoCommit?.slice(0, 12) || 'unbekannt')}</code></dd></div>
          <div><dt>Veröffentlichung</dt><dd>${run.publication?.published ? `veröffentlicht · ${escapeHtml(run.publication.manifestSha256?.slice(0, 12) || '')}` : 'nur lokal'}</dd></div>
        </dl>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Isolation</h2></div>
        <dl class="meta-grid">
          <div><dt>Benchmark</dt><dd>${escapeHtml(run.isolation?.benchmark?.status || 'unproven')}</dd></div>
          <div><dt>Ausführung</dt><dd>${escapeHtml(run.isolation?.execution?.status || 'not-run')}</dd></div>
        </dl>
      </section>
    </aside>
  </div>
  `;
  return layout({ title: run.task?.title || run.id, body, active: 'runs', token, version });
}

export function renderIsolation({ proof, capabilities, t3, token, version }) {
  const checks = proof?.checks || [];
  const body = `
  <header class="board-head">
    <div>
      <h1>Isolation</h1>
    </div>
    <p class="board-count">
      <span><strong>Code</strong> ${proof?.valid ? 'nachgewiesen' : 'nicht nachgewiesen'}</span>
      <span><strong>Modell</strong> nicht isoliert</span>
    </p>
  </header>
  <div class="lock-strip">
    <span class="lock-title">Benchmark-Läufe gesperrt</span>
    <span class="lock-copy">Solange der Modellprozess Host-Dateien, Netzwerk und andere Läufe erreichen kann, werden keine Läufe gestartet. Ein Worktree ist keine Sicherheitsgrenze.</span>
  </div>
  <div class="isolation-grid">
  <section class="panel">
    <div class="panel-head"><h2>Sandbox für erzeugten Code</h2><span class="chip ${proof?.valid ? 'is-completed' : 'is-failed'}">${proof?.valid ? 'nachgewiesen' : 'nicht nachgewiesen'}</span></div>
    ${proof?.valid ? `
      <dl class="meta-grid">
        <div><dt>Server</dt><dd>${escapeHtml(proof.host || '')}</dd></div>
        <div><dt>Erstellt</dt><dd>${escapeHtml(formatDate(proof.generatedAt))}</dd></div>
        <div><dt>Läuft ab</dt><dd>${escapeHtml(formatDate(proof.expiresAt))}</dd></div>
        <div><dt>Grenze</dt><dd>${escapeHtml(proof.limits?.mode || 'keine')}</dd></div>
        <div><dt>Speicher</dt><dd>${escapeHtml(String(proof.limits?.memoryMb || '–'))} MB</dd></div>
        <div><dt>CPU</dt><dd>${escapeHtml(String(proof.limits?.cpuPercent || '–'))} %</dd></div>
        <div><dt>Skript</dt><dd><code>${escapeHtml(proof.scriptSha256?.slice(0, 16) || '')}</code></dd></div>
      </dl>
      <div class="check-list">${checks.map((check) => {
        const detail = typeof check.detail === 'string' ? check.detail : JSON.stringify(check.detail ?? '');
        return `<div class="check ${check.pass ? 'is-pass' : 'is-fail'}"><span class="check-mark" aria-hidden="true">${check.pass ? '✓' : '×'}</span><span>${escapeHtml(check.label)}</span><span class="check-detail" title="${escapeHtml(detail)}">${escapeHtml(detail)}</span></div>`;
      }).join('')}</div>
    ` : `
      <p class="muted">Kein gültiger Nachweis auf diesem Server. Die Vorschau bleibt gesperrt.</p>
      ${proof?.failure?.message ? `<p class="prose">${escapeHtml(proof.failure.message)}</p>` : ''}
      ${capabilities.apparmorRestrictUserns === '1' ? '<p class="prose">AppArmor blockiert auf diesem Server unprivilegierte User-Namespaces. Die Einstellung wurde nicht verändert. Details stehen in <code>docs/ISOLATION.md</code>.</p>' : ''}
      <pre class="code"><code>bench isolation probe</code></pre>
      ${proof?.reasons?.length ? `<ul class="plain-list is-warning">${proof.reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join('')}</ul>` : ''}
    `}
  </section>
  <aside class="isolation-side">
  <section class="panel">
    <div class="panel-head"><h2>T3-Delegation</h2><span class="chip is-failed">nicht isoliert</span></div>
    <dl class="meta-grid">
      <div><dt>Checkout</dt><dd>shared oder worktree</dd></div>
      <div><dt>Grenze</dt><dd>Git-Trennung, keine OS-Grenze</dd></div>
      <div><dt>Runtime-Modus</dt><dd>Berechtigungsmodus, keine Sandbox</dd></div>
      <div><dt>Geprüft</dt><dd>${escapeHtml(t3.checkedAtLabel || t3.checkedAt)}</dd></div>
    </dl>
    <p class="prose">${escapeHtml(t3.note)}</p>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Was der Nachweis abdeckt</h2></div>
    <dl class="meta-grid">
      <div><dt>Abgedeckt</dt><dd>Host-Dateien, Netzwerk, Prozesse, Umgebung, Schreibrechte, Ressourcenlimits</dd></div>
      <div><dt>Nicht abgedeckt</dt><dd>T3-Modellprozess, Provider-Zugangsdaten, Browser/GPU, npm-Registry</dd></div>
      <div><dt>Gültigkeit</dt><dd>nur auf diesem Server und für dieses Skript</dd></div>
      <div><dt>Werkzeuge</dt><dd>${escapeHtml(capabilities.unshare ? 'unshare' : 'unshare fehlt')} · ${escapeHtml(capabilities.systemdRun ? 'systemd-run' : 'systemd-run fehlt')}</dd></div>
    </dl>
  </section>
  </aside>
  </div>
  `;
  return layout({ title: 'Isolation', body, active: 'isolation', token, version });
}

export function renderError({ title, message, token, version }) {
  const body = `<div class="empty"><p class="kicker">${escapeHtml(title)}</p><h2>${escapeHtml(message)}</h2><p><a class="text-link" href="/">Zur Übersicht</a></p></div>`;
  return layout({ title, body, active: 'runs', token, version });
}
