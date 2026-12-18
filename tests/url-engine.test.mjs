// Run: node tests/url-engine.test.mjs
import assert from 'node:assert/strict';
import { analyze, actionsFor, switchEnv, switchLang, buildContentPath, getLang, describe } from '../src/url-engine.js';
import { ENVS } from '../src/config.js';

// Hosts come from the (private) config, so these tests run against real values
// locally and against the placeholders from config.example.js on a fresh checkout.
const host = (id, side) => ENVS.find((e) => e.id === id)[side];
const AUTH_PROD  = `https://${host('prod', 'author')}`;
const AUTH_STAGE = `https://${host('stage', 'author')}`;
const PUB_PROD   = `https://${host('prod', 'publish')}`;
const PUB_STAGE  = `https://${host('stage', 'publish')}`;
const LOCAL      = `http://${host('local', 'author')}`;

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('content path: every language, English included, lives under home', () => {
  assert.equal(buildContentPath(getLang('en'), '/corporate'), '/content/ultratechcement/in/en/home/corporate');
  assert.equal(buildContentPath(getLang('en'), ''),           '/content/ultratechcement/in/en/home');
  assert.equal(buildContentPath(getLang('bn'), '/corporate'), '/content/ultratechcement/in/bn/home/corporate');
  assert.equal(buildContentPath(getLang('bn'), ''),           '/content/ultratechcement/in/bn/home');
});

t('analyze publish: English page and home', () => {
  const c = analyze(`${PUB_PROD}/about-us/our-values`);
  assert.deepEqual([c.env, c.surface, c.lang.code, c.pagePath], ['prod', 'publish', 'en', '/about-us/our-values']);
  assert.equal(c.contentPath, '/content/ultratechcement/in/en/home/about-us/our-values');
  const h = analyze(`${PUB_PROD}/`);
  assert.deepEqual([h.lang.code, h.pagePath], ['en', '']);
});

t('analyze publish: language prefixes', () => {
  const c = analyze(`${PUB_PROD}/bengali/about-us/our-story`);
  assert.deepEqual([c.lang.code, c.pagePath], ['bn', '/about-us/our-story']);
  assert.equal(c.contentPath, '/content/ultratechcement/in/bn/home/about-us/our-story');
  assert.deepEqual([analyze(`${PUB_PROD}/hi`).lang.code, analyze(`${PUB_PROD}/hi`).pagePath], ['hi', '']);
  assert.equal(analyze(`${PUB_PROD}/gujarati`).lang.code, 'gu');
  assert.equal(analyze(`${PUB_PROD}/oriya`).lang.code, 'od');
});

t('analyze publish: .html and trailing slash ignored; stage publish host', () => {
  assert.equal(analyze(`${PUB_PROD}/corporate.html`).pagePath, '/corporate');
  assert.equal(analyze(`${PUB_PROD}/corporate/`).pagePath, '/corporate');
  const s = analyze(`${PUB_STAGE}/tamil/corporate`);
  assert.deepEqual([s.env, s.lang.code, s.pagePath], ['stage', 'ta', '/corporate']);
});

t('analyze author: sites / editor / properties', () => {
  const a = analyze(`${AUTH_STAGE}/sites.html/content/ultratechcement/in/en/corporate`);
  assert.deepEqual([a.env, a.mode, a.lang.code, a.pagePath], ['stage', 'admin', 'en', '/corporate']);
  const e = analyze(`${AUTH_PROD}/editor.html/content/ultratechcement/in/bn/home/corporate.html`);
  assert.deepEqual([e.env, e.mode, e.lang.code, e.pagePath], ['prod', 'edit', 'bn', '/corporate']);
  const p = analyze(`${AUTH_PROD}/mnt/overlay/wcm/core/content/sites/properties.html?item=%2Fcontent%2Fultratechcement%2Fin%2Fhi%2Fhome%2Fabout-us`);
  assert.deepEqual([p.mode, p.lang.code, p.pagePath], ['properties', 'hi', '/about-us']);
  const home = analyze(`${AUTH_STAGE}/sites.html/content/ultratechcement/in/en/home`);
  assert.equal(home.pagePath, '');
});

t('REGRESSION: deep English page + query -> real content path (was an author error loop)', () => {
  const url = `${PUB_PROD}/for-homebuilders/homebuilding-explained/how-to-videos/making-budget?videoId=uE2z5XqZ2TA`;
  const real = '/content/ultratechcement/in/en/home/for-homebuilders/homebuilding-explained/how-to-videos/making-budget';
  const c = analyze(url);
  assert.equal(c.contentPath, real);
  const a = actionsFor(c);
  assert.equal(a.admin, `${AUTH_PROD}/sites.html${real}`);
  assert.equal(a.edit,  `${AUTH_PROD}/editor.html${real}.html`);
});

t('analyze author: English page under home and legacy sibling page both read', () => {
  const under = analyze(`${AUTH_PROD}/sites.html/content/ultratechcement/in/en/home/corporate`);
  assert.deepEqual([under.lang.code, under.pagePath], ['en', '/corporate']);
  // Legacy sibling page: still understood, and Admin keeps its exact path.
  const sib = analyze(`${AUTH_PROD}/sites.html/content/ultratechcement/in/en/corporate`);
  assert.equal(sib.pagePath, '/corporate');
  assert.equal(actionsFor(sib).admin, `${AUTH_PROD}/sites.html/content/ultratechcement/in/en/corporate`);
});

t('analyze author: non-page consoles and unknown hosts', () => {
  const d = analyze(`${AUTH_PROD}/assets.html/content/dam/ultratechcement`);
  assert.deepEqual([d.mode, d.pagePath], ['dam', null]);
  assert.equal(analyze(`${AUTH_PROD}/crx/packmgr/index.jsp`).mode, 'packmgr');
  assert.equal(analyze('https://example.com/'), null);
  assert.equal(analyze('chrome://extensions'), null);
  assert.equal(analyze('not a url'), null);
});

t('analyze local: raw content render + 127.0.0.1 alias', () => {
  const l = analyze(`${LOCAL}/content/ultratechcement/in/bn/home/corporate.html?wcmmode=disabled`);
  assert.deepEqual([l.env, l.mode, l.lang.code, l.pagePath], ['local', 'content', 'bn', '/corporate']);
  assert.equal(analyze('http://127.0.0.1:4502/editor.html/content/ultratechcement/in/en/corporate.html').env, 'local');
});

t('actions: publish page -> author buttons, no Live', () => {
  const a = actionsFor(analyze(`${PUB_PROD}/bengali/corporate`));
  assert.equal(a.edit, `${AUTH_PROD}/editor.html/content/ultratechcement/in/bn/home/corporate.html`);
  assert.equal(a.admin, `${AUTH_PROD}/sites.html/content/ultratechcement/in/bn/home/corporate`);
  assert.equal(a.properties, `${AUTH_PROD}/mnt/overlay/wcm/core/content/sites/properties.html?item=${encodeURIComponent('/content/ultratechcement/in/bn/home/corporate')}`);
  assert.equal(a.live, null);
  assert.equal(a.dam, `${AUTH_PROD}/assets.html/content/dam/ultratechcement`);
  assert.equal(a.packmgr, `${AUTH_PROD}/crx/packmgr/index.jsp`);
});

t('actions: author page -> Live + current mode', () => {
  const a = actionsFor(analyze(`${AUTH_STAGE}/editor.html/content/ultratechcement/in/en/corporate.html`));
  assert.equal(a.current, 'edit');
  assert.equal(a.live, `${PUB_STAGE}/corporate`);
  const b = actionsFor(analyze(`${AUTH_PROD}/sites.html/content/ultratechcement/in/hi/home`));
  assert.equal(b.live, `${PUB_PROD}/hi`);
});

t('actions: unrecognised tab -> everything disabled; non-page author -> only DAM/Packmgr', () => {
  const none = actionsFor(analyze('https://example.com'));
  assert.ok(Object.values(none).every((v) => v === null));
  const d = actionsFor(analyze(`${AUTH_PROD}/crx/packmgr/index.jsp`));
  assert.equal(d.edit, null);
  assert.ok(d.dam && d.packmgr);
});

t('switchEnv: carries language, path, query, hash from publish', () => {
  const ctx = analyze(`${PUB_PROD}/bengali/corporate?x=1#top`);
  assert.equal(switchEnv(ctx, 'stage'), `${PUB_STAGE}/bengali/corporate?x=1#top`);
  assert.equal(switchEnv(ctx, 'local'),
    `${LOCAL}/content/ultratechcement/in/bn/home/corporate.html?wcmmode=disabled#top`);
});

t('switchEnv: from author and from local; unknown tab -> English home', () => {
  const ed = analyze(`${AUTH_STAGE}/editor.html/content/ultratechcement/in/en/corporate.html?foo=1`);
  assert.equal(switchEnv(ed, 'prod'), `${PUB_PROD}/corporate`);
  const loc = analyze(`${LOCAL}/content/ultratechcement/in/hi/home.html?wcmmode=disabled`);
  assert.equal(switchEnv(loc, 'prod'), `${PUB_PROD}/hi`);
  assert.equal(switchEnv(null, 'prod'), `${PUB_PROD}/`);
  assert.equal(switchEnv(analyze(`${AUTH_PROD}/crx/packmgr/index.jsp`), 'stage'), `${PUB_STAGE}/`);
});

t('switchLang: publish keeps path, swaps prefix', () => {
  const ctx = analyze(`${PUB_PROD}/corporate`);
  assert.equal(switchLang(ctx, 'bn'), `${PUB_PROD}/bengali/corporate`);
  assert.equal(switchLang(analyze(`${PUB_PROD}/bengali/corporate`), 'en'), `${PUB_PROD}/corporate`);
  assert.equal(switchLang(analyze(`${PUB_PROD}/`), 'hi'), `${PUB_PROD}/hi`);
  assert.equal(switchLang(analyze(`${PUB_PROD}/hi`), 'en'), `${PUB_PROD}/`);
});

t('switchLang: author keeps the same console (edit/admin/properties)', () => {
  const ed = analyze(`${AUTH_STAGE}/editor.html/content/ultratechcement/in/en/corporate.html`);
  assert.equal(switchLang(ed, 'bn'), `${AUTH_STAGE}/editor.html/content/ultratechcement/in/bn/home/corporate.html`);
  const adm = analyze(`${AUTH_PROD}/sites.html/content/ultratechcement/in/bn/home/corporate`);
  assert.equal(switchLang(adm, 'en'), `${AUTH_PROD}/sites.html/content/ultratechcement/in/en/home/corporate`);
  const loc = analyze(`${LOCAL}/content/ultratechcement/in/en/corporate.html`);
  assert.equal(switchLang(loc, 'ta'), `${LOCAL}/content/ultratechcement/in/ta/home/corporate.html?wcmmode=disabled`);
});

t('switchLang: nothing to switch for non-pages / unknown language', () => {
  assert.equal(switchLang(null, 'bn'), null);
  assert.equal(switchLang(analyze(`${AUTH_PROD}/crx/packmgr/index.jsp`), 'bn'), null);
  assert.equal(switchLang(analyze(`${PUB_PROD}/corporate`), 'xx'), null);
});

t('describe', () => {
  assert.equal(describe(analyze(`${PUB_PROD}/bengali/corporate`)), 'Prod · Publish · Bengali · /corporate');
  assert.equal(describe(analyze(`${PUB_PROD}/`)), 'Prod · Publish · English · / (home)');
  assert.equal(describe(null), null);
});

console.log(`\n${n} tests passed`);
