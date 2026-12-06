import { formatBytes, formatDate } from '../core/util.mjs';

const STATUS = {
  prepared: 'Vorbereitet',
  running: 'Läuft',
  completed: 'Abgeschlossen',
  failed: 'Fehlgeschlagen',
  cancelled: 'Abgebrochen',
};

const RULE_STATUS = {
  passed: 'Regeln eingehalten',
  violated: 'Regelverstoß',
  unclear: 'Regelprüfung unklar',
  unchecked: 'Ungeprüft',
};

const RUN_FILTERS = ['model', 'task', 'reasoning', 'status'];
const SHORT_DATE = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const LABEL_SORT = new Intl.Collator('de', { numeric: true });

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

function layout({ title, body, token = '', version = '', scripts = [] }) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="bench-token" content="${escapeHtml(token)}">
<title>${title === 'BBench' ? title : `${escapeHtml(title)} · BBench`}</title>
<link rel="stylesheet" href="/assets/hub-layout.css?v=${encodeURIComponent(version)}">
${scripts.map((script) => `<script src="/assets/${script}?v=${encodeURIComponent(version)}" defer></script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Zum Inhalt</a>
<main id="main" class="main" tabindex="-1">
${body}
</main>
<footer class="foot">Version ${escapeHtml(version)}</footer>
</body>
</html>`;
}

function statusLine(status) {
  const label = Object.hasOwn(STATUS, status) ? STATUS[status] : 'Status unbekannt';
  const tone = ['failed', 'running'].includes(status) ? ` is-${status}` : '';
  return `<span class="run-status${tone}">${label}</span>`;
}

function ruleStatus(status) {
  const label = Object.hasOwn(RULE_STATUS, status) ? RULE_STATUS[status] : RULE_STATUS.unchecked;
  const tone = ['violated', 'unclear'].includes(status) ? ' is-warning' : '';
  return `<span class="rule-status${tone}">${label}</span>`;
}

function timestamp(iso, short = false) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return 'Datum unbekannt';
  const label = short ? SHORT_DATE.format(date) : formatDate(iso);
  return `<time datetime="${date.toISOString()}">${escapeHtml(label)}</time>`;
}

function scoreValue(score) {
  const value = Number(score);
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : null;
}

function scoreScale(value) {
  return `<span class="score-scale" aria-hidden="true"><span style="--score:${value}%"></span></span>`;
}

function scoreBlock(label, score) {
  const value = scoreValue(score);
  return `<div class="rating">
    <h3>${label}</h3>
    ${value === null ? '<p class="rating-open muted">Offen</p>' : `
      <p class="rating-value">${value}<span> / 100</span></p>
      ${scoreScale(value)}`}
  </div>`;
}

function modelKey(run) {
  return `${run.model?.provider}/${run.model?.model}`;
}

function modelName(run) {
  return run.model?.label || run.model?.model || 'Modell unbekannt';
}

function modelLabels(runs) {
  const groups = groupsBy(runs, modelKey, modelName);
  const names = new Map();
  for (const { label } of groups) names.set(label, (names.get(label) || 0) + 1);
  return new Map(groups.map(({ key, label }) => [key, names.get(label) > 1 ? `${label} · ${key}` : label]));
}

function reasoningKey(run) {
  const options = run.model?.reasoning;
  if (!Array.isArray(options)) return '';
  return options.map(({ id, value }) => `${id}${value ? `=${value}` : ''}`)
    .sort().join(', ');
}

function reasoningName(key) {
  if (!key) return 'Reasoning unbekannt';
  const level = key.match(/^(?:variant|reasoningEffort|effort)=([\w-]+)$/)?.[1];
  return level ? level[0].toLocaleUpperCase('de-DE') + level.slice(1) : key;
}

function reasoningOption(key) {
  return key ? `config:${key}` : 'unknown';
}

function taskKey(run) {
  return run.task?.file || run.task?.title || '';
}

function taskName(run) {
  return run.task?.title || 'Benchmark ohne Titel';
}

function filtersFrom(query) {
  return Object.fromEntries(RUN_FILTERS.map((field) => [
    field, query instanceof URLSearchParams ? query.get(field) || '' : query?.[field] || '',
  ]));
}

function overviewUrl(filters) {
  const search = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
  return search ? `/?${search}` : '/';
}

function groupsBy(runs, keyOf, labelOf) {
  const groups = new Map();
  for (const run of runs) {
    const key = keyOf(run);
    if (!groups.has(key)) groups.set(key, { key, label: labelOf(run, key), runs: [] });
    groups.get(key).runs.push(run);
  }
  return [...groups.values()].sort((a, b) => LABEL_SORT.compare(a.label, b.label));
}

function branch(level, label, content) {
  return `<details class="branch branch-${level}" open>
    <summary class="branch-label">${escapeHtml(label)}</summary>
    <div class="branch-children">${content}</div>
  </details>`;
}

function runRow(run, filters) {
  const coordinator = scoreValue(run.evaluation?.coordinator?.score);
  const score = coordinator ?? scoreValue(run.evaluation?.personal?.score);
  const rule = run.ruleCheck?.status;
  const suffix = overviewUrl(filters).slice(1);
  return `<li><a class="run-row" href="/runs/${encodeURIComponent(run.id)}${escapeHtml(suffix)}">
    <span class="run-date">${timestamp(run.createdAt, true)}
      ${run.repetition?.total > 1 ? `<span class="run-subline">Wiederholung ${escapeHtml(run.repetition.index)}</span>` : ''}
    </span>
    <span class="row-status">${statusLine(run.status)}
      ${rule === 'violated' || rule === 'unclear' ? ruleStatus(rule) : ''}
    </span>
    ${score === null ? '<span class="row-score muted">Offen</span>' : `
      <span class="row-score" title="${coordinator === null ? 'Persönliche Bewertung' : 'Coordinator-Bewertung'}">
        <span class="row-points">${score}<span class="muted"> / 100</span></span>
        ${scoreScale(score)}
      </span>`}
    <span class="row-arrow" aria-hidden="true"></span>
  </a></li>`;
}

function filterField(name, label, value, options, autofocus = false) {
  const choices = [['', 'Alle'], ...options];
  const [selected, selectedLabel] = choices.find(([key]) => key === value) || choices[0];
  return `<details class="filter-field filter-picker" name="benchmark-filter">
    <summary class="filter-choice"${autofocus ? ' autofocus' : ''}>
      <span>${label}</span><span class="filter-value" data-filter-value>${escapeHtml(selectedLabel)}</span>
    </summary>
    <fieldset class="filter-options">
      <legend class="sr-only">${label}</legend>
      ${choices.map(([key, text]) => `<label class="filter-option">
        <input type="radio" name="${name}" value="${escapeHtml(key)}"${key === selected ? ' checked' : ''}>
        <span>${escapeHtml(text)}</span>
      </label>`).join('')}
    </fieldset>
  </details>`;
}

export function renderOverview({ runs, query, token, version }) {
  const filters = filtersFrom(query);
  const active = Object.values(filters).filter(Boolean).length;
  const filtered = runs.filter((run) =>
    (!filters.model || modelKey(run) === filters.model) &&
    (!filters.task || taskKey(run) === filters.task) &&
    (!filters.reasoning || reasoningOption(reasoningKey(run)) === filters.reasoning) &&
    (!filters.status || run.status === filters.status),
  );

  const models = modelLabels(runs);
  const taskOptions = groupsBy(runs, taskKey, taskName)
    .filter(({ key }) => key).map(({ key, label }) => [key, label]);
  const reasoningOptions = groupsBy(runs, reasoningKey, (_, key) => reasoningName(key))
    .map(({ key, label }) => [reasoningOption(key), label]);
  const tree = groupsBy(filtered, modelKey, (_, key) => models.get(key)).map((model) =>
    branch('model', model.label, groupsBy(model.runs, taskKey, taskName).map((task) =>
      branch('task', task.label, groupsBy(task.runs, reasoningKey, (_, key) => reasoningName(key)).map((reasoning) =>
        branch('reasoning', reasoning.key ? `Reasoning · ${reasoning.label}` : reasoning.label,
          `<ul class="run-list">${reasoning.runs.map((run) => runRow(run, filters)).join('')}</ul>`),
      ).join('')),
    ).join('')),
  ).join('');

  const body = `
  <header class="overview-head">
    <h1>BBench</h1>
    ${runs.length ? `<button class="button filter-trigger" id="filter-trigger" type="button" aria-haspopup="dialog" aria-controls="run-filters">
      <span class="filter-symbol" aria-hidden="true"></span>Filter${active ? ` (${active})` : ''}
    </button>` : ''}
  </header>
  ${runs.length ? `<dialog class="filter-dialog" id="run-filters" aria-labelledby="filter-title">
    <div class="filter-content filter-redesign">
      <header class="filter-head">
        <h2 id="filter-title">Läufe filtern</h2>
        <form method="dialog"><button class="button icon-button" type="submit" aria-label="Schließen"><span class="close-symbol" aria-hidden="true"></span></button></form>
      </header>
      <form class="filter-form" method="get" action="/">
        ${filterField('model', 'Modell', filters.model, [...models], true)}
        ${filterField('task', 'Benchmark', filters.task, taskOptions)}
        ${filterField('reasoning', 'Reasoning', filters.reasoning, reasoningOptions)}
        ${filterField('status', 'Status', filters.status, Object.entries(STATUS))}
        <div class="filter-actions">
          ${active ? '<a class="button quiet" href="/">Zurücksetzen</a>' : ''}
          <button class="button primary" type="submit">Anwenden</button>
        </div>
      </form>
    </div>
  </dialog>` : ''}
  ${tree ? `<section class="run-tree" aria-label="Läufe nach Modell, Benchmark und Reasoning">
    <div class="tree-columns" aria-hidden="true"><span>Lauf</span><span>Status</span><span>Bewertung</span></div>
    ${tree}
  </section>` : runs.length ? `<div class="empty">
    <p>Kein Lauf passt zu diesen Filtern.</p>
    <a class="button" href="/">Alle Läufe zeigen</a>
  </div>` : `<div class="empty"><p>Noch keine Läufe vorhanden.</p></div>`}
  `;
  return layout({ title: 'BBench', body, token, version, scripts: runs.length ? ['run-filters.js'] : [] });
}

function bulletList(entries) {
  return `<ul class="findings">${entries.map((entry) => `<li>${escapeHtml(entry)}</li>`).join('')}</ul>`;
}

function metadata(entries) {
  return `<dl class="run-data">${entries.map(([key, value]) => `<div><dt>${key}</dt><dd>${escapeHtml(value || 'Unbekannt')}</dd></div>`).join('')}</dl>`;
}

function personalEditor(run, personal, token, backUrl, feedbackForm) {
  const editing = scoreValue(personal.score) !== null;
  const score = feedbackForm?.score ?? personal.score ?? '';
  const text = feedbackForm?.text ?? personal.feedback ?? '';
  const error = feedbackForm?.error;
  return `<details class="feedback-editor"${error ? ' open' : ''}>
    <summary class="button">${editing ? 'Persönliche Bewertung ändern' : 'Persönlich bewerten'}</summary>
    <form class="feedback-form" method="post" action="/runs/${encodeURIComponent(run.id)}/feedback${escapeHtml(backUrl.slice(1))}">
      <input type="hidden" name="token" value="${escapeHtml(token)}">
      ${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ''}
      <label class="feedback-field">Punkte
        <span class="feedback-score">
          <input type="number" name="score" min="1" max="100" step="1" required inputmode="numeric" value="${escapeHtml(score)}">
          <span class="muted" aria-hidden="true">/ 100</span>
        </span>
      </label>
      <label class="feedback-field">Begründung
        <textarea name="feedback" rows="4" maxlength="2000" required>${escapeHtml(text)}</textarea>
      </label>
      <button class="button primary" type="submit">Bewertung speichern</button>
    </form>
  </details>`;
}

export function renderRun({ run, preview, query, token, version, feedbackForm }) {
  const coordinator = run.evaluation?.coordinator || {};
  const personal = run.evaluation?.personal || {};
  const backUrl = overviewUrl(filtersFrom(query));
  const scoreNotes = [
    ['Begründung', coordinator.rationale],
    ['Persönliches Feedback', personal.feedback],
  ].filter(([, note]) => note);
  const hasStatic = Boolean(run.result?.staticPreview);
  const findings = Array.isArray(run.findings) ? run.findings : [];
  const violations = Array.isArray(run.violations) ? run.violations : [];
  const errors = Array.isArray(run.execution?.errors) ? run.execution.errors : [];
  const unknowns = Array.isArray(run.execution?.unknowns) ? run.execution.unknowns : [];
  const reasoning = reasoningKey(run);
  const publication = run._published || run.publication?.published
    ? ['Veröffentlicht', run.publication?.manifestSha256?.slice(0, 12)].filter(Boolean).join(' · ')
    : 'Lokal';
  const resultSize = run.result?.available
    ? `${formatBytes(run.result.bytes)} · ${run.result.files} ${run.result.files === 1 ? 'Datei' : 'Dateien'}`
    : 'Nicht importiert';

  const body = `
  <article class="run-detail">
    <a class="button back" href="${escapeHtml(backUrl)}"><span class="back-arrow" aria-hidden="true"></span>Alle Läufe</a>
    <header class="detail-head">
      <div>
        <h1>${escapeHtml(taskName(run))}</h1>
        <p class="detail-model"><strong>${escapeHtml(modelName(run))}</strong><span>${escapeHtml(reasoning ? `Reasoning · ${reasoningName(reasoning)}` : reasoningName(reasoning))}</span></p>
        <p class="detail-context">
          ${statusLine(run.status)}
          ${timestamp(run.createdAt)}
          ${run.repetition?.total > 1 ? `<span>Wiederholung ${escapeHtml(run.repetition.index)} von ${escapeHtml(run.repetition.total)}</span>` : ''}
        </p>
      </div>
      ${hasStatic ? `<div class="preview-actions">
        <button class="button primary" id="preview-start" data-run="${escapeHtml(run.id)}">Ergebnis öffnen</button>
        <button class="button" id="preview-stop" data-run="${escapeHtml(run.id)}" hidden>Stoppen</button>
        <span class="action-state" id="preview-state" role="status" data-state="${escapeHtml(preview?.state || 'stopped')}">${preview?.state === 'running' ? 'Vorschau läuft' : 'Bereit'}</span>
      </div>` : ''}
    </header>

    <section class="detail-section" id="bewertung">
      <h2>Bewertung</h2>
      <div class="ratings">
        ${scoreBlock('Coordinator', coordinator.score)}
        ${scoreBlock('Persönlich', personal.score)}
      </div>
      ${query?.get?.('feedback') === 'saved' && !feedbackForm ? '<p class="saved-note" role="status">Bewertung gespeichert.</p>' : ''}
      ${personalEditor(run, personal, token, backUrl, feedbackForm)}
      ${scoreNotes.length ? `<details class="rating-notes">
        <summary>${scoreNotes.map(([label]) => label).join(' und ')}</summary>
        <div class="disclosure-content">
          ${scoreNotes.map(([label, note]) => `
            ${scoreNotes.length > 1 ? `<h3>${label}</h3>` : ''}
            <p class="prose">${escapeHtml(note)}</p>`).join('')}
        </div>
      </details>` : ''}
    </section>

    <section class="detail-section">
      <h2>Ergebnis</h2>
      ${run.execution?.summary ? `<p class="prose">${escapeHtml(run.execution.summary)}</p>` : '<p class="prose muted">Keine Zusammenfassung vorhanden.</p>'}
      ${hasStatic ? '' : '<p class="prose muted">Keine statische Vorschau verfügbar.</p>'}
      ${errors.length ? `<h3>Fehler</h3>${bulletList(errors)}` : ''}
    </section>

    <details class="detail-disclosure">
      <summary><span>Regelprüfung</span>${ruleStatus(run.ruleCheck?.status)}</summary>
      <div class="disclosure-content">
        ${run.ruleCheck?.checkedAt ? `<p class="muted">Geprüft am ${timestamp(run.ruleCheck.checkedAt)}</p>` : ''}
        ${run.ruleCheck?.evidence ? `<p class="prose">${escapeHtml(run.ruleCheck.evidence)}</p>` : ''}
        ${violations.length ? bulletList(violations) : ''}
        <p class="prose muted">Der Coordinator prüft im Nachhinein, ob das Modell nur im eigenen Laufordner gearbeitet hat.</p>
      </div>
    </details>

    ${findings.length ? `<section class="detail-section">
      <h2>Befunde</h2>
      ${bulletList(findings)}
    </section>` : ''}

    <details class="detail-disclosure">
      <summary>Aufgabe</summary>
      <div class="disclosure-content task-body">${run.taskText ? renderMarkdown(run.taskText) : '<p class="muted">Aufgabentext nicht verfügbar.</p>'}</div>
    </details>

    <details class="detail-disclosure">
      <summary>Technische Details</summary>
      <div class="disclosure-content">
        ${metadata([
          ['Lauf-ID', run.id], ['Anbieter', run.model?.provider], ['Modellkennung', run.model?.model],
          ['Reasoning', reasoning], ['Harness', run.model?.harness], ['Laufzeitmodus', run.model?.runtimeMode],
          ['Werkzeuge', run.model?.allowedTools?.join(', ') || 'Nicht festgelegt'], ['Netzwerk', run.model?.network],
          ['Verifikation', run.model?.verification?.status], ['Server', run.environment?.server],
          ['Commit', run.environment?.repoCommit?.slice(0, 12)], ['Laufordner', run.rules?.workspace],
          ['Aufgabendatei', run.task?.file], ['Aufgaben-Hash', run.task?.sha256],
          ['Ergebnisdateien', resultSize], ['Veröffentlichung', publication],
        ])}
        ${run.execution?.startInstructions ? `<h3>Startanleitung</h3><pre class="code" tabindex="0"><code>${escapeHtml(run.execution.startInstructions)}</code></pre>` : ''}
        ${unknowns.length ? `<h3>Offene Angaben</h3>${bulletList(unknowns)}` : ''}
      </div>
    </details>
  </article>`;
  return layout({ title: taskName(run), body, token, version, scripts: hasStatic ? ['hub.js'] : [] });
}

export function renderError({ title, message, token, version }) {
  const body = `<h1>${escapeHtml(title)}</h1><div class="empty"><p>${escapeHtml(message)}</p><a class="button" href="/">Alle Läufe</a></div>`;
  return layout({ title, body, token, version });
}
