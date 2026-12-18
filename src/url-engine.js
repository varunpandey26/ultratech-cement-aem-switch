// src/url-engine.js — pure URL logic, no chrome.* calls (so it is unit-testable).
//
// Everything revolves around one model of "the page you're on":
//   { env, surface, mode, lang, pagePath, contentPath, search, hash }
//     env      'prod' | 'stage' | 'local'
//     surface  'author' | 'publish'
//     mode     'edit' | 'admin' | 'properties' | 'content' | 'dam' | 'packmgr'
//              | 'other' (author host, not a page) | 'publish'
//     lang     a LANGS entry, or null when the URL isn't a page
//     pagePath language-neutral page path: '' = home, '/corporate/career'
//
// Content-tree rule (the only non-obvious part). Every language, English included,
// serves its pages from under <root>/<code>/home — verified against the content
// paths in the rendered HTML of both the stage and prod publish sites:
//   home  /content/ultratechcement/in/<code>/home
//   page  /content/ultratechcement/in/<code>/home/corporate
// (English also has a few legacy sibling pages such as in/en/corporate. Those are
// read correctly from an author URL, but never generated.)
// Publish URLs: English has no prefix, others use the slug (/bengali/corporate).

import { ENVS, LANGS, CONTENT_ROOT, DAM_PATH, PACKMGR_PATH } from './config.js';

const LANG_BY_CODE = Object.fromEntries(LANGS.map((l) => [l.code, l]));
const LANG_BY_SLUG = Object.fromEntries(LANGS.filter((l) => l.slug).map((l) => [l.slug, l]));
const ENV_BY_ID    = Object.fromEntries(ENVS.map((e) => [e.id, e]));

const LOCAL_ORIGIN_PARAMS = 'wcmmode=disabled';

// ─── Helpers ──────────────────────────────────────────────────────────────

const normHost = (host) => host.toLowerCase().replace(/^127\.0\.0\.1/, 'localhost');

/** localhost is plain http; every cloud/IP host is https. */
export function originFor(host) {
  return `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`;
}

/** Drop a trailing .html and trailing slashes. */
const stripPath = (p) => p.replace(/\.html$/, '').replace(/\/+$/, '');

export const getLang = (code) => LANG_BY_CODE[code] ?? null;
export const getEnv  = (id)   => ENV_BY_ID[id] ?? null;

// ─── Content path <-> page path ───────────────────────────────────────────

/** @returns {string} the JCR path for a language + page path. */
export function buildContentPath(lang, pagePath) {
  return `${CONTENT_ROOT}/${lang.code}/home${pagePath}`;
}

/** @returns {{ lang: object, pagePath: string } | null} */
function parseContentPath(contentPath) {
  const m = contentPath.match(/^\/content\/ultratechcement\/in\/([a-z]{2})(\/.*)?$/);
  if (!m) return null;
  const lang = LANG_BY_CODE[m[1]];
  if (!lang) return null;

  let rest = (m[2] || '').replace(/\/+$/, '');
  if (rest === '/home') rest = '';
  else if (rest.startsWith('/home/')) rest = rest.slice('/home'.length);
  return { lang, pagePath: rest };
}

/** Publish-side path for a language + page path (no host, no extension). */
function publishPath(lang, pagePath) {
  if (!lang.slug) return pagePath || '/';
  return `/${lang.slug}${pagePath}`;
}

// ─── Analysis ─────────────────────────────────────────────────────────────

/**
 * Work out what the tab is showing.
 * @param {string} tabUrl
 * @returns {object | null} null when the host isn't one of ours
 */
export function analyze(tabUrl) {
  let u;
  try { u = new URL(tabUrl); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;

  const host = normHost(u.host);
  const authorEnv = ENVS.find((e) => e.author === host);
  if (authorEnv) return analyzeAuthor(u, authorEnv);

  const publishEnv = ENVS.find((e) => e.publish === host);
  if (publishEnv) return analyzePublish(u, publishEnv);

  return null;
}

function analyzeAuthor(u, env) {
  const { pathname } = u;
  let mode = 'other';
  let contentPath = null;

  if (pathname.startsWith('/editor.html')) {
    mode = 'edit';
    contentPath = stripPath(pathname.slice('/editor.html'.length));
  } else if (pathname.startsWith('/sites.html')) {
    mode = 'admin';
    contentPath = stripPath(pathname.slice('/sites.html'.length));
  } else if (pathname.includes('properties.html')) {
    mode = 'properties';
    contentPath = u.searchParams.get('item');
  } else if (pathname.startsWith('/assets.html') || pathname.startsWith('/content/dam/')) {
    mode = 'dam';
  } else if (pathname.startsWith('/crx/packmgr')) {
    mode = 'packmgr';
  } else if (pathname.startsWith('/content/')) {
    // Raw content render (e.g. a local wcmmode=disabled page).
    mode = 'content';
    contentPath = stripPath(pathname);
  }

  const parsed = contentPath ? parseContentPath(contentPath) : null;
  return {
    env: env.id,
    surface: 'author',
    mode,
    lang: parsed?.lang ?? null,
    pagePath: parsed ? parsed.pagePath : null,
    contentPath: parsed ? contentPath : null,
    search: u.search,
    hash: u.hash,
  };
}

function analyzePublish(u, env) {
  const p = stripPath(u.pathname);          // '' for the site root
  const first = p.split('/')[1] || '';
  const slugLang = LANG_BY_SLUG[first];

  const lang = slugLang ?? LANG_BY_CODE.en;
  const pagePath = slugLang ? p.slice(first.length + 1) : p;

  return {
    env: env.id,
    surface: 'publish',
    mode: 'publish',
    lang,
    pagePath,
    contentPath: buildContentPath(lang, pagePath),
    search: u.search,
    hash: u.hash,
  };
}

// ─── URL builders ─────────────────────────────────────────────────────────

/** Admin / Edit / Properties URLs for a JCR path on an environment's author. */
export function authorUrls(envId, contentPath) {
  const origin = originFor(ENV_BY_ID[envId].author);
  return {
    admin:      `${origin}/sites.html${contentPath}`,
    edit:       `${origin}/editor.html${contentPath}.html`,
    properties: `${origin}/mnt/overlay/wcm/core/content/sites/properties.html?item=${encodeURIComponent(contentPath)}`,
  };
}

/**
 * Public URL of a page. Prod/Stage are extensionless; local has no Sling
 * mapping, so it serves the full content path with the editor chrome off.
 */
export function publishUrl(envId, lang, pagePath, { search = '', hash = '' } = {}) {
  const env = ENV_BY_ID[envId];
  if (envId === 'local') {
    return `${originFor(env.author)}${buildContentPath(lang, pagePath)}.html?${LOCAL_ORIGIN_PARAMS}${hash}`;
  }
  return `${originFor(env.publish)}${publishPath(lang, pagePath)}${search}${hash}`;
}

export const damUrl     = (envId) => `${originFor(ENV_BY_ID[envId].author)}${DAM_PATH}`;
export const packmgrUrl = (envId) => `${originFor(ENV_BY_ID[envId].author)}${PACKMGR_PATH}`;

// ─── What the panel offers for a given tab ────────────────────────────────

/**
 * Button targets for the AEM actions row. Any entry may be null (disabled).
 * @param {object | null} ctx result of analyze()
 */
export function actionsFor(ctx) {
  const out = { admin: null, edit: null, properties: null, live: null, dam: null, packmgr: null, current: null };
  if (!ctx) return out;

  out.dam     = damUrl(ctx.env);
  out.packmgr = packmgrUrl(ctx.env);

  if (ctx.pagePath === null) return out;   // author host but not a page

  // Same-language author links: trust the real JCR path when we have one, so
  // pages outside the usual tree shape still open exactly.
  const urls = authorUrls(ctx.env, ctx.contentPath);
  out.admin      = urls.admin;
  out.edit       = urls.edit;
  out.properties = urls.properties;
  if (['edit', 'admin', 'properties'].includes(ctx.mode)) out.current = ctx.mode;

  // Live: only from an author console — a content render already is the live view.
  if (ctx.surface === 'author' && ctx.mode !== 'content') {
    out.live = publishUrl(ctx.env, ctx.lang, ctx.pagePath);
  }
  return out;
}

/**
 * Same page, other environment. Always lands on the public page (or, for
 * Local, the author render with the editor off). Query + hash only carry over
 * from a publish source — an author URL's query is console state, not page state.
 */
export function switchEnv(ctx, targetEnvId) {
  if (!ctx || ctx.pagePath === null) {
    return publishUrl(targetEnvId, LANG_BY_CODE.en, '');
  }
  const carry = ctx.surface === 'publish'
    ? { search: ctx.search, hash: ctx.hash }
    : { hash: ctx.hash };
  return publishUrl(targetEnvId, ctx.lang, ctx.pagePath, carry);
}

/**
 * Same page, other language, same environment and same kind of view.
 * @returns {string | null} null when the tab isn't a page
 */
export function switchLang(ctx, targetCode) {
  const lang = LANG_BY_CODE[targetCode];
  if (!ctx || !lang || ctx.pagePath === null) return null;

  if (ctx.surface === 'publish' || ctx.mode === 'content') {
    return publishUrl(ctx.env, lang, ctx.pagePath,
      ctx.surface === 'publish' ? { search: ctx.search, hash: ctx.hash } : { hash: ctx.hash });
  }

  const urls = authorUrls(ctx.env, buildContentPath(lang, ctx.pagePath));
  return urls[ctx.mode] ?? urls.edit;
}

/** Short human label for the status line, e.g. "Prod · Author Edit · Hindi · /corporate". */
export function describe(ctx) {
  if (!ctx) return null;
  const env = ENV_BY_ID[ctx.env].label;
  const modeLabel = {
    edit: 'Author · Edit', admin: 'Author · Sites', properties: 'Author · Properties',
    content: 'Render', dam: 'Author · DAM', packmgr: 'Author · Packages',
    other: 'Author', publish: 'Publish',
  }[ctx.mode];
  const parts = [env, modeLabel];
  if (ctx.lang) parts.push(ctx.lang.name);
  if (ctx.pagePath !== null) parts.push(ctx.pagePath || '/ (home)');
  return parts.join(' · ');
}
