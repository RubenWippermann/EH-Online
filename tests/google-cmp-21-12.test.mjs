// Google-Einwilligungsmeldung (Funding Choices) ist eingeschaltet (Ruben 20.12.): jede echte Seite lädt den
// Google-Tag vor styles.css und trägt html[data-cmp="google"]; der eigene Banner erscheint dann nicht zusätzlich;
// die Datenschutzerklärung beschreibt den Dienst samt Cookie FCCDCF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(process.env.EHO_SITE || join(dirname(fileURLToPath(import.meta.url)), '..'));
const TAG = 'https://fundingchoicesmessages.google.com/i/pub-9559534862346377?ers=1';
function seiten(d) {
  return readdirSync(d).flatMap((n) => {
    if (['.git', 'node_modules', 'tests'].includes(n)) return [];
    const p = join(d, n); const s = statSync(p);
    return s.isDirectory() ? seiten(p) : n.endsWith('.html') ? [p] : [];
  });
}

test('jede Seite mit styles.css lädt den Google-Tag vor styles.css und hat data-cmp="google"', () => {
  const bad = [];
  for (const f of seiten(ROOT)) {
    const s = readFileSync(f, 'utf8');
    const css = s.indexOf('<link rel="stylesheet" href="/assets/styles.css');
    if (css < 0) continue;
    const t = s.indexOf(TAG);
    if (!s.includes('<html lang="de" data-cmp="google">') || t < 0 || t > css || s.split(TAG).length !== 2) bad.push(f.replace(ROOT, ''));
  }
  assert.deepEqual(bad.slice(0, 5), []);
});

test('Datenschutzerklärung beschreibt den Einwilligungsdienst von Google ohne offene Marker', () => {
  const s = readFileSync(join(ROOT, 'datenschutz/index.html'), 'utf8');
  assert.match(s, /<h3>Einwilligungsdienst von Google<\/h3>/);
  assert.match(s, /<code>FCCDCF<\/code>/);
  assert.doesNotMatch(s, /\[(MESSEN|PRÜFEN)/);
  assert.doesNotMatch(s, /„Alle akzeptieren“/);
});

function lauf(mitTcf) {
  const banner = { hidden: true, querySelector: () => null, getBoundingClientRect: () => ({ top: 0 }) };
  const timers = [];
  const doc = {
    readyState: 'complete', cookie: '',
    documentElement: { attrs: { 'data-cmp': 'google' }, getAttribute(k) { return this.attrs[k] ?? null; }, setAttribute(k, v) { this.attrs[k] = v; } },
    body: { classList: { add() {}, remove() {} }, style: {} },
    querySelector: (q) => (q === '[data-cc-banner]' ? banner : null),
    querySelectorAll: () => [],
  };
  const win = { innerHeight: 800, addEventListener() {}, removeEventListener() {} };
  if (mitTcf) win.__tcfapi = (cmd, v, cb) => cb({ eventStatus: 'tcloaded', gdprApplies: true, purpose: { consents: {} }, vendor: { consents: {} } }, true);
  let jetzt = 0;
  const ctx = { window: win, document: doc, localStorage: { getItem: () => null, setItem() {} },
    setTimeout: (fn) => timers.push(fn), Date: { now: () => jetzt } };
  vm.runInNewContext(readFileSync(join(ROOT, 'assets/consent.js'), 'utf8'), ctx);
  for (let i = 0; i < 50 && timers.length; i++) { jetzt += 250; timers.shift()(); }
  return { banner, doc };
}

test('eigener Banner bleibt zu, wenn Googles Meldung lädt; Rückfall nur ohne __tcfapi', () => {
  const mit = lauf(true);
  assert.equal(mit.banner.hidden, true);
  assert.equal(mit.doc.documentElement.attrs['data-consent'], 'essential');
  assert.equal(lauf(false).banner.hidden, false);
});
