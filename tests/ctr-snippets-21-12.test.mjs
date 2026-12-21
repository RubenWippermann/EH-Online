// Nr. 30 Sichtbarkeit (21.12.): geschärfte Titel/Beschreibungen der EHO-Seiten mit niedriger CTR.
// title <= 60, description <= 155 Zeichen; og:/twitter: identisch; Startseite ohne Ortsbezug Worbis (bundesweite Site).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.env.EHO_SITE || join(dirname(fileURLToPath(import.meta.url)), '..'));
const ent = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const SEITEN = {
  'index.html': 'Erste-Hilfe-Kurs finden: Führerschein, Betrieb, Auffrischung',
  'kosten/index.html': 'Erste-Hilfe-Kurs Kosten: Zahlt die Berufsgenossenschaft?',
  'kurse/erste-hilfe-bildungseinrichtungen/index.html': 'Erste Hilfe Kita, Schule, Hort: Kurs mit 9 UE, 50 € p. P.',
  'inhouse/index.html': 'Inhouse-Erste-Hilfe-Kurs für Firmen, Kitas, Vereine anfragen',
};
const meta = (h, attr, name) => {
  const m = h.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`));
  return m ? ent(m[1]) : null;
};
for (const [f, titel] of Object.entries(SEITEN)) {
  test(`Snippet ${f}`, () => {
    const h = readFileSync(join(ROOT, f), 'utf8');
    const t = ent(h.match(/<title>([^<]*)<\/title>/)[1]);
    const d = meta(h, 'name', 'description');
    assert.equal(t, titel);
    assert.ok([...t].length <= 60, `title ${[...t].length}`);
    assert.ok([...d].length <= 155, `description ${[...d].length}`);
    assert.equal(meta(h, 'property', 'og:title'), t);
    assert.equal(meta(h, 'name', 'twitter:title'), t);
    assert.equal(meta(h, 'property', 'og:description'), d);
    assert.equal(meta(h, 'name', 'twitter:description'), d);
    assert.doesNotMatch(t + d, /\bihr\b|\beuer|\bIhr\b|\bSie\b/);
    if (f === 'index.html') assert.doesNotMatch(t + d, /Worbis/);
  });
}
