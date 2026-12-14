import { fetchLogs, fetchOpacURL, openStream } from './api.js';
import { applyFilters, groupItems, sortItems } from './table.js';
import { setOpacURL } from './format.js';
import {
  BOOK_ICON, renderSortIcons, renderTable, renderBanner, showCoverPreview, hideCoverPreview,
} from './view.js';

const MAX_ITEMS = 1000;       // cap memory; the DB keeps everything
const RESYNC_MS = 60_000;     // safety net in case an SSE event was missed
const TOAST_MS = 4_000;

// Column names used by the header cells -> item fields.
const SORT_FIELDS = { dateIso: 'date', itemCode: 'itemCode', epc: 'rfid', title: 'title', times: 'times' };

const byKey = new Map();
const state = {
  items: [], loading: true, restOk: true, streamLive: false, error: '',
  search: '', status: '', date: '',
  sort: { col: 'dateIso', dir: 'desc' },
  pageSize: 50,
};

const $ = (id) => document.getElementById(id);

// ─── Rendering (coalesced to one per frame) ──────────────────────────────────

let queued = false;
function render() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const grouped = groupItems(applyFilters(state.items, state));
    const sorted = sortItems(grouped, { key: SORT_FIELDS[state.sort.col], dir: state.sort.dir });
    renderTable(sorted.slice(0, state.pageSize), sorted.length, state.loading);
    renderSortIcons({ key: state.sort.col, dir: state.sort.dir });
    let banner = '';
    if (!navigator.onLine || (!state.restOk && !state.streamLive)) {
      banner = state.items.length
        ? 'Offline mode — showing last saved data. Connection to the RFID service is interrupted.'
        : `Failed to load data${state.error ? `: ${state.error}` : ''}`;
    }
    renderBanner(banner);
  });
}

// ─── Data ────────────────────────────────────────────────────────────────────

function merge(incoming) {
  for (const item of incoming) {
    if (!byKey.has(item.key)) byKey.set(item.key, item);
  }
  state.items = [...byKey.values()]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, MAX_ITEMS);
  if (byKey.size > state.items.length) {
    byKey.clear();
    state.items.forEach((it) => byKey.set(it.key, it));
  }
}

async function load() {
  try {
    const [opacURL, logs] = await Promise.all([fetchOpacURL(), fetchLogs()]);
    setOpacURL(opacURL);
    merge(logs);
    state.restOk = true;
    state.error = '';
    return true;
  } catch (err) {
    console.error('[dashboard] load failed', err);
    state.restOk = false;
    state.error = err instanceof Error ? err.message : String(err);
    return false;
  } finally {
    state.loading = false;
    render();
  }
}

// ─── Wiring ──────────────────────────────────────────────────────────────────

let toastTimer = null;
async function refresh() {
  $('refreshLoading').hidden = false;
  $('refreshBtn').setAttribute('disabled', '');
  const ok = await load();
  $('refreshLoading').hidden = true;
  $('refreshBtn').removeAttribute('disabled');
  if (!ok) return;
  const toast = $('syncToast');
  toast.setAttribute('subtitle', `RFID gate logs synchronized (${groupItems(state.items).length} passes).`);
  toast.setAttribute('open', '');
  $('toastContainer').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toastContainer').hidden = true; }, TOAST_MS);
}

function resetFilters() {
  Object.assign(state, { search: '', status: '', date: '', pageSize: 50 });
  $('searchInput').value = '';
  $('statusDropdown').value = 'all';
  $('dateInput').value = '';
  $('rowsSelect').value = '50';
  render();
}

function bindControls() {
  const search = $('searchInput');
  const onSearch = (e) => { state.search = e.detail?.value ?? search.value ?? ''; render(); };
  search.addEventListener('cds-search-input', onSearch);
  search.addEventListener('input', onSearch);

  $('statusDropdown').addEventListener('cds-dropdown-selected', (e) => {
    const value = e.detail?.item?.value ?? 'all';
    state.status = value === 'all' ? '' : value;
    render();
  });

  const onDate = (e) => {
    const picked = e.detail?.selectedDates?.[0];
    if (picked instanceof Date && !Number.isNaN(picked.getTime())) {
      const mm = String(picked.getMonth() + 1).padStart(2, '0');
      const dd = String(picked.getDate()).padStart(2, '0');
      state.date = `${picked.getFullYear()}-${mm}-${dd}`;
    } else {
      state.date = $('dateInput').value || '';
    }
    render();
  };
  $('datePicker').addEventListener('cds-date-picker-changed', onDate);
  $('dateInput').addEventListener('change', onDate);

  $('rowsSelect').addEventListener('change', (e) => { state.pageSize = Number(e.target.value) || 50; render(); });
  $('resetBtn').addEventListener('click', resetFilters);
  $('emptyResetBtn').addEventListener('click', resetFilters);
  $('refreshBtn').addEventListener('click', refresh);

  document.querySelectorAll('cds-table-header-cell[data-sort-col]').forEach((cell) => {
    cell.addEventListener('click', () => {
      const col = cell.dataset.sortCol;
      state.sort = state.sort.col === col
        ? { col, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' }
        : { col, dir: col === 'dateIso' || col === 'times' ? 'desc' : 'asc' };
      render();
    });
  });

  const body = $('gateTableBody');
  body.addEventListener('mouseover', (e) => {
    const img = e.target.closest('img[data-large]');
    if (img) showCoverPreview(img);
  });
  body.addEventListener('mouseout', (e) => {
    if (e.target.closest('img[data-large]')) hideCoverPreview();
  });
  // 'error' does not bubble, so listen in the capture phase.
  body.addEventListener('error', (e) => {
    if (e.target.tagName === 'IMG') e.target.outerHTML = BOOK_ICON;
  }, true);

  window.addEventListener('online', load);
  window.addEventListener('offline', render);
}

// Carbon fixes the date input at 288px inside its shadow root, which page CSS
// cannot reach; let it follow its column like the other filters.
async function fitDateInput() {
  await customElements.whenDefined('cds-date-picker-input');
  const host = $('dateInput');
  await host.updateComplete;
  const style = document.createElement('style');
  style.textContent = '.cds--date-picker__input { inline-size: 100% !important; min-inline-size: 0 !important; }'
    + ' .cds--date-picker-input__wrapper, .cds--date-picker-input__wrapper > span { inline-size: 100%; }';
  host.shadowRoot?.appendChild(style);
}

function start() {
  $('year').textContent = new Date().getFullYear();
  bindControls();
  fitDateInput();
  render();
  load();

  let hasOpened = false;
  openStream({
    onOpen: () => {
      state.streamLive = true;
      // On a reconnect, refetch to fill the gap; merge() de-duplicates.
      if (hasOpened) load();
      hasOpened = true;
      render();
    },
    onEntry: (item) => { merge([item]); render(); },
    onError: () => { state.streamLive = false; render(); },
  });

  setInterval(() => { if (navigator.onLine) load(); }, RESYNC_MS);
}

start();
