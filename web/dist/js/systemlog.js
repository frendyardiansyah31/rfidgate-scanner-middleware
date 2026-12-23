// System Log page (#system-log): shows the end of the middleware log file.

const REFRESH_MS = 5_000;
const HASH = '#system-log';

const $ = (id) => document.getElementById(id);
let timer = null;

async function load() {
  const box = $('systemLog');
  // Follow new lines only while the reader is already at the bottom.
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  let text;
  try {
    const res = await fetch('/admin/logs');
    text = await res.text();
    if (!res.ok) throw new Error(text.trim() || `HTTP ${res.status}`);
  } catch (err) {
    text = `Cannot load the log: ${err.message}`;
  }
  if (box.textContent === text) return;
  box.textContent = text;
  if (atBottom) box.scrollTop = box.scrollHeight;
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
  load().then(() => { $('systemLog').scrollTop = $('systemLog').scrollHeight; });
  timer = setInterval(load, REFRESH_MS);
}

window.addEventListener('hashchange', show);
show();
