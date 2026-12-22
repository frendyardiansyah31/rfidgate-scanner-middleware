// DOM rendering into the Carbon markup of index.html; all strings are escaped.
import { esc, formatDate, hasCover, thumbSrc, largeSrc } from './format.js';

const $ = (id) => document.getElementById(id);

const BOOK_ICON = `<span class="inline-flex items-center justify-center w-10 h-14 bg-light-surface-secondary border border-light-border text-light-on-surface-secondary" aria-label="Book cover placeholder">
  <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13 2H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1zm0 11H4V3h1v10h1V3h7v10z"></path></svg></span>`;

const PERMITTED = `<cds-tag type="green" size="sm" class="whitespace-nowrap">
  <svg slot="icon" width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1a7 7 0 1 0 7 7 7 7 0 0 0-7-7zm-1.1 9.6L4.3 8l1-1 1.6 1.6 3.8-3.8 1 1z"></path></svg>
  Permitted</cds-tag>`;

const NOT_PERMITTED = `<cds-tag type="red" size="sm" class="whitespace-nowrap">
  <svg slot="icon" width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1a7 7 0 1 0 7 7 7 7 0 0 0-7-7zm2.7 10.4L8 8.7l-2.7 2.7-.7-.7L7.3 8 4.6 5.3l.7-.7L8 7.3l2.7-2.7.7.7L8.7 8l2.7 2.7z"></path></svg>
  Not Permitted</cds-tag>`;

const SORT_ICONS = {
  asc: '<path d="M8 14V3.7L4.4 7.3l-.7-.7L8 2.3l4.3 4.3-.7.7L8 3.7V14z"></path>',
  desc: '<path d="M8 2v10.3l3.6-3.6.7.7L8 13.7 3.7 9.4l.7-.7L8 12.3V2z"></path>',
  none: '<path d="M5 3v8.3L3.1 9.4l-.7.7L5.5 13.2l3.1-3.1-.7-.7L6 11.3V3H5zm6 10V4.7l1.9 1.9.7-.7L10.5 2.8 7.4 5.9l.7.7L10 4.7V13h1z"></path>',
};

export function renderSortIcons(sort) {
  document.querySelectorAll('cds-table-header-cell[data-sort-col]').forEach((cell) => {
    const svg = cell.querySelector('svg.sort-icon');
    if (!svg) return;
    const active = cell.dataset.sortCol === sort.key;
    svg.classList.toggle('opacity-80', !active);
    svg.innerHTML = SORT_ICONS[active ? sort.dir : 'none'];
  });
}

const CELL = 'font-body text-[16px] leading-6';

// "15 Sept 2026" and "13:36" stay whole, but may wrap onto two lines.
function dateCell(iso) {
  const text = formatDate(iso);
  const at = text.lastIndexOf(' ');
  return [text.slice(0, at), text.slice(at + 1)]
    .map((part) => `<span class="whitespace-nowrap">${esc(part)}</span>`)
    .join(' ');
}

function row(item, no) {
  const cover = hasCover(item.imageName)
    ? `<img src="${esc(thumbSrc(item.imageName))}" data-large="${esc(largeSrc(item.imageName))}" alt="" loading="lazy"
        class="w-10 h-14 object-cover border border-light-border cursor-zoom-in">`
    : BOOK_ICON;
  const tag = item.rfid.length > 24 ? `${item.rfid.slice(0, 24)}...` : item.rfid;
  return `<cds-table-row size="sm">
    <cds-table-cell class="${CELL} text-light-on-surface-secondary tabular-nums">${no}</cds-table-cell>
    <cds-table-cell class="${CELL} text-light-on-surface tabular-nums">${dateCell(item.date)}</cds-table-cell>
    <cds-table-cell class="font-mono text-[14px] leading-5 font-normal tracking-[-0.35px] text-light-on-surface tabular-nums whitespace-nowrap">${esc(item.itemCode) || '—'}</cds-table-cell>
    <cds-table-cell class="font-mono text-[12px] leading-4 font-normal text-light-on-surface-secondary tabular-nums max-w-[140px] break-all xl:max-w-none xl:whitespace-nowrap" title="${esc(item.rfid)}">${esc(tag)}</cds-table-cell>
    <cds-table-cell>${cover}</cds-table-cell>
    <cds-table-cell class="${CELL} font-bold text-light-on-surface min-w-[120px]">${esc(item.title) || '—'}</cds-table-cell>
    <cds-table-cell>${item.status === 'Permitted' ? PERMITTED : NOT_PERMITTED}</cds-table-cell>
    <cds-table-cell class="${CELL} font-bold text-light-on-surface tabular-nums">${item.times}</cds-table-cell>
  </cds-table-row>`;
}

export function renderTable(rows, total, loading) {
  $('gateTableBody').innerHTML = rows.map((item, i) => row(item, i + 1)).join('');
  $('emptyState').hidden = loading || rows.length > 0;
  $('summaryText').innerHTML = `Showing <strong class="font-semibold text-light-on-surface">${rows.length}</strong> of <strong class="font-semibold text-light-on-surface">${total}</strong> passes`;
}

export function renderBanner(message) {
  $('offlineBanner').textContent = message;
  $('offlineBanner').hidden = !message;
}

// ─── Cover hover preview (single fixed element, so the table can't clip it) ──

const PREVIEW_WIDTH = 220;
const PREVIEW_HEIGHT = Math.round((PREVIEW_WIDTH * 4) / 3);
const PREVIEW_GAP = 12;
let preview = null;

export function showCoverPreview(img) {
  if (!preview) {
    preview = document.createElement('img');
    preview.alt = '';
    preview.className = 'fixed z-50 aspect-[3/4] object-cover shadow-2xl border border-light-border pointer-events-none bg-light-surface';
    preview.style.width = `${PREVIEW_WIDTH}px`;
    preview.onerror = () => { preview.hidden = true; };
    document.body.appendChild(preview);
  }
  const rect = img.getBoundingClientRect();
  const left = rect.right + PREVIEW_GAP + PREVIEW_WIDTH <= window.innerWidth
    ? rect.right + PREVIEW_GAP
    : Math.max(rect.left - PREVIEW_WIDTH - PREVIEW_GAP, PREVIEW_GAP);
  const top = Math.min(Math.max(rect.top, PREVIEW_GAP), window.innerHeight - PREVIEW_HEIGHT - PREVIEW_GAP);
  preview.src = img.dataset.large;
  preview.style.top = `${top}px`;
  preview.style.left = `${left}px`;
  preview.hidden = false;
}

export function hideCoverPreview() {
  if (preview) preview.hidden = true;
}

export { BOOK_ICON };
