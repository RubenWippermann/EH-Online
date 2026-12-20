// Layout 20.12. (eho-dud): Tippflaechen >= 44 px, Kartenrand im Hellmodus, einheitliche Kurskarten-Daten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = process.env.SITE || new URL('..', import.meta.url).pathname;
const css = readFileSync(W + 'assets/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const html = readFileSync(W + 'index.html', 'utf8');
const letzte = (sel) => { const t = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => m[1].split(',').map((s) => s.trim()).includes(sel)); return t.map((m) => m[2]).join(';'); };
test('Text- und Chip-Links haben mit Polsterung mindestens 44 px Hoehe', () => {
  for (const sel of ['.prose a', '.mehr a', '.medizin-hinweis a', '.muted a', '.faq-body a', '.cc-text a']) {
    const d = letzte(sel);
    const pads = [...d.matchAll(/padding-block:(\d+)px/g)].map((m) => +m[1]);
    assert.ok(pads.length && pads.at(-1) * 2 + 18 >= 44, sel + ' zu klein: ' + d);
    assert.match(d, /inline-block/, sel);
  }
});
test('Kurskarte hat einen Rand, auch im Hellmodus', () => {
  assert.match(letzte('.card.kurs-card'), /border:1px solid var\(--line\)/);
});
test('Kurskarten nennen den Zahler einheitlich "Betrieb", nie "Arbeitgeber"', () => {
  assert.doesNotMatch(html, /Wer zahlt<\/dt><dd>Arbeitgeber/);
});
