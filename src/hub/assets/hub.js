(() => {
  const drawer = document.querySelector('.filter-drawer');
  if (drawer && window.matchMedia('(max-width: 680px)').matches) {
    const params = new URLSearchParams(window.location.search);
    const active = ['task', 'model', 'status'].some((key) => params.get(key));
    if (!active) drawer.open = false;
  }

  const token = document.querySelector('meta[name="bench-token"]')?.content || '';
  const start = document.getElementById('preview-start');
  const stop = document.getElementById('preview-stop');
  const state = document.getElementById('preview-state');
  if (!start || !state) return;

  const runId = start.dataset.run;
  let poll = null;

  function setState(text, tone) {
    state.textContent = text;
    state.dataset.state = tone || '';
  }

  async function api(action) {
    const response = await fetch(`/api/preview/${encodeURIComponent(runId)}/${action}`, {
      method: 'POST',
      headers: { 'X-Bench-Token': token, 'Accept': 'application/json' },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
    return payload;
  }

  async function refresh() {
    try {
      const response = await fetch(`/api/preview/${encodeURIComponent(runId)}`, { headers: { Accept: 'application/json' } });
      const payload = await response.json();
      if (payload.state === 'running') {
        setState('Vorschau läuft', 'running');
        if (stop) stop.hidden = false;
        if (start) start.textContent = 'Erneut öffnen';
      } else if (payload.state === 'failed') {
        setState('Start fehlgeschlagen', 'failed');
        if (stop) stop.hidden = false;
      } else {
        setState(start.disabled ? 'Keine statische Vorschau' : 'Bereit', 'stopped');
        if (stop) stop.hidden = true;
      }
    } catch {
      setState('Status nicht erreichbar', 'failed');
    }
  }

  start.addEventListener('click', async () => {
    if (start.disabled) return;
    start.disabled = true;
    setState('Startet …', 'starting');
    try {
      const payload = await api('start');
      setState('Vorschau läuft', 'running');
      if (stop) stop.hidden = false;
      if (payload.url) {
        const opened = window.open(payload.url, '_blank', 'noopener');
        if (!opened) {
          setState('Popup blockiert · Link unten', 'running');
          let link = document.getElementById('preview-link');
          if (!link) {
            link = document.createElement('a');
            link.id = 'preview-link';
            link.className = 'text-link';
            link.textContent = 'Vorschau öffnen';
            state.after(link);
          }
          link.href = payload.url;
          link.target = '_blank';
          link.rel = 'noopener';
        }
      }
      start.textContent = 'Erneut öffnen';
      start.disabled = false;
      if (poll) clearInterval(poll);
      poll = setInterval(refresh, 5000);
    } catch (error) {
      setState(error.message || 'Start fehlgeschlagen', 'failed');
      start.disabled = false;
      start.textContent = 'Erneut versuchen';
    }
  });

  stop?.addEventListener('click', async () => {
    stop.disabled = true;
    setState('Stoppt …', 'stopping');
    try {
      await api('stop');
      setState('Gestoppt', 'stopped');
      stop.hidden = true;
      if (start) start.textContent = 'Ergebnis öffnen';
      if (poll) clearInterval(poll);
    } catch (error) {
      setState(error.message || 'Stoppen fehlgeschlagen', 'failed');
    } finally {
      stop.disabled = false;
    }
  });

  refresh();
})();
