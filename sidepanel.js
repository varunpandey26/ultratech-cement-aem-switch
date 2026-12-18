// sidepanel.js — renders the panel for whichever tab is active.

import { ENVS, LANGS, PINNED, BOOKMARKS_MAX, CREDIT } from './src/config.js';
import { analyze, actionsFor, switchEnv, switchLang, describe } from './src/url-engine.js';
import { getBookmarks, addBookmark, removeBookmark } from './src/bookmarks.js';

const app = document.getElementById('app');

let tabUrl = '';
let adding = false;          // bookmark form open
let formError = '';

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const faviconUrl = (pageUrl) =>
  chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`);

const open = (url) => { if (url) chrome.tabs.create({ url }); };

// ─── Sections ─────────────────────────────────────────────────────────────

function headerHTML() {
  return `
    <header class="panel-header">
      <div class="logo-mark">UT</div>
      <div class="logo-text">
        <span class="logo-title">UltraTech</span>
        <span class="logo-sub">AEM Switch</span>
      </div>
    </header>`;
}

function contextHTML(ctx) {
  const text = describe(ctx);
  return text
    ? `<div class="context" title="${esc(tabUrl)}">${esc(text)}</div>`
    : `<div class="context context-none">Not on an UltraTech page</div>`;
}

function envHTML(ctx) {
  return `
    <section class="section">
      <div class="section-label">Environment</div>
      <div class="pill-row">
        ${ENVS.map((e) => `
          <button class="pill${ctx?.env === e.id ? ' active' : ''}" data-env="${e.id}"
                  title="${esc(switchEnv(ctx, e.id))}">${e.label}</button>
        `).join('')}
      </div>
    </section>`;
}

function langHTML(ctx) {
  const canSwitch = ctx && ctx.pagePath !== null;
  return `
    <section class="section">
      <div class="section-label">Language</div>
      <div class="lang-grid">
        ${LANGS.map((l) => {
          const cls = ['chip'];
          if (ctx?.lang?.code === l.code) cls.push('active');
          return `<button class="${cls.join(' ')}" data-lang="${l.code}" title="${l.name}"
                    ${canSwitch ? '' : 'disabled'}>
                    <span class="chip-icon">${l.short}</span>
                    <span class="chip-name">${l.name}</span>
                  </button>`;
        }).join('')}
      </div>
    </section>`;
}

function actionsHTML(ctx) {
  const a = actionsFor(ctx);
  const btn = (key, label, extra = '') => {
    const url = a[key];
    const cls = ['action-btn', extra, a.current === key ? 'faded' : ''].filter(Boolean).join(' ');
    // The tooltip shows the exact address the button will open.
    return `<button class="${cls}" data-url="${esc(url || '')}" title="${esc(url || 'Not available on this page')}" ${url ? '' : 'disabled'}>${label}</button>`;
  };
  return `
    <section class="section">
      <div class="section-label">AEM</div>
      <div class="action-grid">
        ${btn('admin', 'Admin')}
        ${btn('edit', 'Edit')}
        ${btn('properties', 'Properties')}
        ${btn('dam', 'DAM')}
        ${btn('packmgr', 'Packmgr')}
        ${a.live ? btn('live', 'Live', 'live') : ''}
      </div>
      ${ctx ? '' : '<p class="hint">Open an UltraTech page to enable these.</p>'}
    </section>`;
}

function pinnedHTML() {
  return `
    <section class="section">
      <div class="section-label">Pinned</div>
      <div class="tile-row">
        ${PINNED.map((p) => `
          <div class="tile tile-pinned" data-url="${esc(p.url)}" title="${esc(p.title || p.name)}">
            <img class="tile-favicon" src="${esc(faviconUrl(p.url))}" alt="" />
            <span class="tile-name">${esc(p.name)}</span>
          </div>`).join('')}
      </div>
    </section>`;
}

const ENV_BADGE = { prod: 'P', stage: 'S', local: 'L' };

function bookmarksHTML(list) {
  const tiles = list.map((b) => {
    const env = analyze(b.url)?.env;
    return `
      <div class="tile" data-url="${esc(b.url)}" title="${esc(b.url)}">
        <span class="tile-name">${esc(b.name)}</span>
        ${env ? `<span class="badge badge-${env}">${ENV_BADGE[env]}</span>` : ''}
        <span class="tile-delete" data-delete="${esc(b.id)}" title="Remove">✕</span>
      </div>`;
  }).join('');

  const add = adding
    ? `<form class="bm-form" id="bm-form">
         <input id="bm-name" type="text" placeholder="Name" autocomplete="off" />
         <input id="bm-url" type="url" placeholder="https://…" autocomplete="off" value="${esc(tabUrl)}" />
         <div class="form-error">${esc(formError)}</div>
         <div class="form-actions">
           <button type="submit" class="btn-save">Save</button>
           <button type="button" class="btn-cancel" id="bm-cancel">Cancel</button>
         </div>
       </form>`
    : (list.length < BOOKMARKS_MAX ? '<div class="tile tile-add" id="bm-add">+</div>' : '');

  return `
    <section class="section">
      <div class="section-label">Bookmarks</div>
      <div class="tile-row">${tiles}${adding ? '' : add}</div>
      ${adding ? add : ''}
    </section>`;
}

function footerHTML() {
  return `
    <footer class="credit">
      <a href="${esc(CREDIT.url)}" data-url="${esc(CREDIT.url)}" title="${esc(CREDIT.url)}">${esc(CREDIT.text)}</a>
    </footer>`;
}

// ─── Render + wiring ──────────────────────────────────────────────────────

async function render() {
  const ctx = analyze(tabUrl);
  const bookmarks = await getBookmarks();

  app.innerHTML = [
    headerHTML(),
    contextHTML(ctx),
    envHTML(ctx),
    langHTML(ctx),
    actionsHTML(ctx),
    pinnedHTML(),
    bookmarksHTML(bookmarks),
    footerHTML(),
  ].join('');

  wire(ctx);
  if (adding) app.querySelector('#bm-name')?.focus();
}

function wire(ctx) {
  app.querySelectorAll('.pill[data-env]').forEach((el) =>
    el.addEventListener('click', () => open(switchEnv(ctx, el.dataset.env))));

  app.querySelectorAll('.chip[data-lang]:not([disabled])').forEach((el) =>
    el.addEventListener('click', () => open(switchLang(ctx, el.dataset.lang))));

  app.querySelectorAll('.action-btn:not([disabled])').forEach((el) =>
    el.addEventListener('click', () => open(el.dataset.url)));

  app.querySelectorAll('.tile[data-url]').forEach((el) =>
    el.addEventListener('click', (e) => {
      if (e.target.closest('.tile-delete')) return;
      open(el.dataset.url);
    }));

  app.querySelectorAll('.tile-delete').forEach((el) =>
    el.addEventListener('click', async (e) => {
      e.stopPropagation();
      await removeBookmark(el.dataset.delete);
      render();
    }));

  app.querySelector('.credit a')?.addEventListener('click', (e) => {
    e.preventDefault();
    open(e.currentTarget.dataset.url);
  });

  app.querySelector('#bm-add')?.addEventListener('click', () => {
    adding = true; formError = ''; render();
  });
  app.querySelector('#bm-cancel')?.addEventListener('click', () => {
    adding = false; formError = ''; render();
  });
  app.querySelector('#bm-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = await addBookmark(
      app.querySelector('#bm-name').value,
      app.querySelector('#bm-url').value,
    );
    if (err) { formError = err; render(); return; }
    adding = false; formError = ''; render();
  });
}

// ─── Follow the active tab ────────────────────────────────────────────────

async function refresh() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const next = tab?.url ?? '';
  if (next === tabUrl && app.childElementCount) return;
  tabUrl = next;
  // Don't wipe a half-filled bookmark form because the tab changed underneath it.
  if (adding) return;
  render();
}

chrome.tabs.onActivated.addListener(refresh);
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.url || info.status === 'complete') refresh();
});
chrome.windows.onFocusChanged.addListener(refresh);

refresh();
