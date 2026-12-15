// EHO 16.12.: Ortsbezug (bundesweit als Inhouse-Schulung in Betrieben), Medizin-Hinweis auf Lernseiten, „Schule“ im Kita/Hort-Kontext. Lauf: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const R = new URL('..', import.meta.url).pathname;
const lies = (p) => readFileSync(R + p, 'utf8');
test('Fußzeile und Standorte nennen „bundesweit als Inhouse-Schulung in Betrieben“', () => {
  for (const p of ['index.html', 'inhouse/index.html', 'erste-hilfe-kurs/index.html']) {
    const h = lies(p);
    assert.match(h, /bundesweit als Inhouse-Schulung in Betrieben/, p);
    assert.doesNotMatch(h, /Inhouse-Kurse bei euch vor Ort, Orte nach Absprache/, p);
  }
});
test('Lernseiten mit Medizininhalt tragen den Medizin-Hinweis', () => {
  for (const d of readdirSync(R + 'lernen')) {
    for (const p of [`lernen/${d}/index.html`, `lernen/${d}/arbeitsblatt/index.html`]) {
      let h; try { h = lies(p); } catch { continue; }
      assert.match(h.slice(h.indexOf('<main'), h.indexOf('</main>')), /ersetzt keine ärztliche Beratung oder Behandlung|Ersatz für ärztlichen Rat/i, p);
    }
  }
});
test('„Schule“ nicht im Kita/Hort-Kontext (Kurs-/Ratgeber-/Branchenseiten)', () => {
  const bad = /Kita oder Schule|Kita und Schule(?![nsa-z])|Kita (&amp;|&) Schule(?![nsa-z])|Kita, Schule und Tagespflege|Kita, Schule, Tagespflege/;
  for (const d of ['kurse', 'ratgeber', 'branchen', 'inhouse', 'lernen']) {
    const walk = (dir) => { for (const e of readdirSync(R + dir, { withFileTypes: true })) { const p = dir + '/' + e.name; if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) assert.doesNotMatch(lies(p), bad, p); } };
    walk(d);
  }
});
