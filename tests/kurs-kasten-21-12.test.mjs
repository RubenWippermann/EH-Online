// Kasten „Kurs in deiner Nähe“ am Ende jedes Ratgeberartikels (kurs-kasten-20-12.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const W = process.env.SITE || new URL('..', import.meta.url).pathname;
const artikel = readdirSync(W + 'ratgeber', { withFileTypes: true }).filter((d) => d.isDirectory())
  .map((d) => W + 'ratgeber/' + d.name + '/index.html').filter((f) => existsSync(f))
  .map((f) => [f, readFileSync(f, 'utf8')]).filter(([, h]) => h.includes('class="wrap article"'));
const TEXT = 'Lesen reicht nicht immer: Im Kurs übst du die Handgriffe selbst. Such dir einen Termin in deiner Nähe aus.';
test('jeder Ratgeberartikel hat genau einen Kasten mit festem Wortlaut, Knopf und PePa-Telefon', () => {
  assert.ok(artikel.length >= 50, 'zu wenige Artikel: ' + artikel.length);
  for (const [f, h] of artikel) {
    const k = h.match(/<aside class="ratgeber-cta kurs-naehe[\s\S]*?<\/aside>/g) || [];
    assert.equal(k.length, 1, f);
    assert.ok(k[0].includes(TEXT), f);
    assert.ok(k[0].includes('<a class="btn primary" href="/kurse/erste-hilfe-ausbildung/#termine">Termine ansehen</a>'), f);
    assert.ok(k[0].includes('Fragen? <a href="tel:+4955277488495">05527 7488495</a>'), f);
    assert.doesNotMatch(k[0], /7487518|multiplikatorenstelle|personal-paramedic\.de|https?:/, f);
  }
});
test('Telefonlink im Kasten hat mindestens 44 px Tippfläche', () => {
  const css = readFileSync(W + 'assets/styles.css', 'utf8');
  const m = css.match(/\.kurs-naehe-tel a\{([^}]*)\}/);
  assert.ok(m, 'Regel fehlt');
  assert.match(m[1], /inline-block/);
  const p = +m[1].match(/padding-block:(\d+)px/)[1];
  assert.ok(p * 2 + 18 >= 44);
  assert.doesNotMatch(m[1], /#[0-9a-f]{3,6}/i, 'nur Tokens');
});
