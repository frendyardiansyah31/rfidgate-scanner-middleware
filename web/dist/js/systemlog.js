// System Log page (#system-log): shows, filters and downloads the middleware log.

const REFRESH_MS = 5_000;
const HASH = '#system-log';

const $ = (id) => document.getElementById(id);

const FILTERS = {
  ALL: () => true,
  ERROR: (e) => e.level === 'ERROR' || e.level === 'FATAL',
  WARN: (e) => e.level === 'WARN',
  SYNC: (e) => e.module === 'mirror' || e.module === 'biblio',
  SCAN: (e) => e.msg === 'rfid decision',
};

const state = { level: 'ALL', query: '', paused: false, follow: true, cleared: false };
let entries = [];
let lastText = null;
let timer = null;

const pad = (n, width = 2) => String(n).padStart(width, '0');

function formatTime(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts ?? '');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

function formatBytes(n) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1; }
  return `${i ? n.toFixed(1) : n} ${units[i]}`;
}

// The log file holds one JSON object per line; anything else is kept as is.
function parse(line) {
  let data;
  try { data = JSON.parse(line); } catch { data = null; }
  if (!data || typeof data !== 'object') {
    return { level: '', module: '', msg: line, fields: [], time: 0, search: line.toLowerCase() };
  }
  const { level = '', ts, caller = '', msg = '', stacktrace, ...rest } = data;
  const e = {
    level: String(level).toUpperCase(),
    module: caller.includes('/') ? caller.split('/')[0].replace('golang-rfid-middleware', 'main') : caller,
    msg,
    fields: Object.entries(rest),
    time: Date.parse(ts) || 0,
    stamp: formatTime(ts),
  };
  e.search = `${line}\n${e.stamp}`.toLowerCase();
  return e;
}

function span(text, className) {
  const el = document.createElement('span');
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function highlight(e, key, value) {
  if (key === 'error') return 'uiii-log-bad';
  if (key === 'changed' && value > 0) return 'uiii-log-mark';
  if (key === 'decision') return value === 1 ? 'uiii-log-bad' : 'uiii-log-good';
  return '';
}

// Lines are built with textContent only: log values include scanned tags.
function renderLine(e) {
  const row = document.createElement('div');
  if (e.stamp) {
    row.append(span(`[${e.stamp}] `, 'uiii-log-dim'), span(`[${e.level}] `, `uiii-log-${e.level.toLowerCase()}`));
    if (e.module) row.append(span(`[${e.module}] `));
  }
  row.append(e.msg);
  for (const [key, value] of e.fields) {
    let text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (key === 'decision') text = value === 1 ? 'ALARM' : 'ALLOW';
    row.append(' ', span(`${key}=${text}`, highlight(e, key, value)));
  }
  return row;
}

function render() {
  const box = $('systemLog');
  const q = state.query.trim().toLowerCase();
  const shown = state.cleared ? [] : entries.filter((e) => FILTERS[state.level](e) && (!q || e.search.includes(q)));

  if (shown.length) box.replaceChildren(...shown.map(renderLine));
  else box.textContent = state.cleared ? 'View cleared. Click Refresh to reload the log.' : 'No matching log lines.';
  if (state.follow) box.scrollTop = box.scrollHeight;

  document.querySelectorAll('[data-level]').forEach((tab) => {
    const level = tab.dataset.level;
    tab.setAttribute('aria-pressed', String(level === state.level));
    tab.querySelector('b').textContent = entries.filter(FILTERS[level]).length.toLocaleString('en');
  });

  const hourAgo = Date.now() - 3_600_000;
  const recent = entries.filter((e) => e.time >= hourAgo);
  $('logErrors').textContent = recent.filter(FILTERS.ERROR).length;
  $('logWarnings').textContent = recent.filter(FILTERS.WARN).length;
  $('logMatches').textContent = `Matches: ${shown.length.toLocaleString('en')}`;
  $('logSummary').textContent =
    `Loaded last ${entries.length.toLocaleString('en')} lines · ${state.paused ? 'Auto-refresh paused' : 'Auto-refreshing every 5s'}`;
}

function setStatus(res) {
  const size = Number(res?.headers.get('X-Log-Size') || 0);
  const free = Number(res?.headers.get('X-Disk-Free') || 0);
  const pid = res?.headers.get('X-Service-Pid');
  $('logDot').classList.toggle('uiii-log-dot-off', !res);
  $('logService').textContent = res ? 'Active' : 'Unreachable';
  $('logPid').textContent = pid ? `(PID ${pid})` : '';
  $('logSize').textContent = size ? formatBytes(size) : '-';
  $('logDisk').textContent = free ? formatBytes(free) : '-';
}

async function load() {
  let text;
  let res = null;
  try {
    res = await fetch('/admin/logs');
    text = await res.text();
    if (!res.ok) throw new Error(text.trim() || `HTTP ${res.status}`);
  } catch (err) {
    text = `Cannot load the log: ${err.message}`;
  }
  setStatus(res);
  if (text === lastText) return;
  lastText = text;
  entries = text.split('\n').filter(Boolean).map(parse);
  render();
}

function show() {
  const active = location.hash === HASH;
  $('systemLogPage').hidden = !active;
  $('gateLogsPage').hidden = active;
  document.querySelectorAll('cds-side-nav-link').forEach((link) => {
    const current = link.getAttribute('href') === (active ? HASH : '#gate-logs');
    link.toggleAttribute('active', current);
    if (current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  clearInterval(timer);
  if (!active) return;
  load().then(() => { if (state.follow) $('systemLog').scrollTop = $('systemLog').scrollHeight; });
  timer = setInterval(() => { if (!state.paused) load(); }, REFRESH_MS);
}

document.querySelectorAll('[data-level]').forEach((tab) => {
  tab.addEventListener('click', () => {
    state.level = tab.dataset.level;
    state.cleared = false;
    render();
  });
});
$('logSearch').addEventListener('input', (event) => {
  state.query = event.target.value;
  state.cleared = false;
  render();
});
$('logPause').addEventListener('click', () => {
  state.paused = !state.paused;
  $('logPause').textContent = state.paused ? 'Resume Auto-Refresh' : 'Pause Auto-Refresh';
  if (!state.paused) load();
  render();
});
$('logClear').addEventListener('click', () => {
  state.cleared = true;
  render();
});
$('logRefresh').addEventListener('click', () => {
  state.cleared = false;
  load().then(render);
});
$('logWrap').addEventListener('change', (event) => {
  $('systemLog').classList.toggle('uiii-log-nowrap', !event.target.checked);
});
$('logFollow').addEventListener('change', (event) => {
  state.follow = event.target.checked;
  if (state.follow) $('systemLog').scrollTop = $('systemLog').scrollHeight;
});

window.addEventListener('hashchange', show);
show();
