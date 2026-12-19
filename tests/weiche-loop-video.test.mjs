// T-1699 Safari-Weiche in assets/loop-video.js: .mov nur Apple+hvc1, sonst VP9-webm, sonst mp4; Ladefehler -> naechste Stufe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const JS = readFileSync(new URL('../assets/loop-video.js', import.meta.url), 'utf8');
function lauf({ vendor = 'Google Inc.', hvc1 = '', vp9 = 'probably' } = {}) {
  const at = { 'data-src': '/v/a.mp4', 'data-src-webm': '/v/a.webm' }, ev = {}; let io;
  const v = { _s: '', sets: 0, get src() { return this._s; }, set src(x) { this._s = x; this.sets++; }, paused: true, getAttribute: (k) => (k === 'src' ? (v.src || null) : at[k] ?? null), addEventListener: (t, f) => { ev[t] = f; },
    canPlayType: (t) => (/hvc1/.test(t) ? hvc1 : /vp9/.test(t) ? vp9 : ''), play() { return Promise.resolve(); }, pause() {}, classList: { add() {} } };
  const btn = { hidden: true, addEventListener() {}, setAttribute() {} };
  const box = { querySelector: (s) => (s === 'video' ? v : btn) };
  const ctx = { navigator: { vendor }, matchMedia: () => ({ matches: false }), IntersectionObserver: class { constructor(f) { io = f; } observe() {} },
    document: { querySelectorAll: () => [box] } };
  ctx.window = ctx; vm.runInNewContext(JS, ctx); io([{ isIntersecting: true }]);
  return { v, ev };
}
test('Apple + hvc1: .mov', () => assert.equal(lauf({ vendor: 'Apple Computer, Inc.', hvc1: 'probably' }).v.src, '/v/a.mov'));
test('Google: webm, auch wenn hvc1 gemeldet wird', () => assert.equal(lauf({ hvc1: 'probably' }).v.src, '/v/a.webm'));
test('Apple ohne hvc1: webm', () => assert.equal(lauf({ vendor: 'Apple Computer, Inc.', hvc1: '' }).v.src, '/v/a.webm'));
test('kein VP9: mp4', () => assert.equal(lauf({ vp9: '' }).v.src, '/v/a.mp4'));
test('Ladefehler .mov -> webm, danach mp4', () => {
  const { v, ev } = lauf({ vendor: 'Apple Computer, Inc.', hvc1: 'maybe' });
  ev.error(); assert.equal(v.src, '/v/a.webm'); ev.error(); assert.equal(v.src, '/v/a.mp4'); ev.error(); ev.error(); assert.equal(v.src, '/v/a.mp4'); assert.equal(v.sets, 3, 'src darf nach der mp4 nicht erneut gesetzt werden');
});
