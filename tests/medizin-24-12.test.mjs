// T-1796: Bewusstlos mit normaler Atmung (Wirbelsäule), Zwei-Daumen-Technik beim Säugling, Seitenlage statt Bauchlage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lies = (p) => readFileSync(new URL(`../${p}/index.html`, import.meta.url), 'utf8');

test('Wirbelsäulenverletzung: bewusstlos mit normaler Atmung, DGUV und abweichende ERC-Aussage mit Quelle', () => {
  const t = lies('wissen/wirbelsaeulenverletzung');
  assert.match(t, /<h2>Bewusstlos, aber normale Atmung<\/h2>/);
  assert.match(t, /Leitlinien 2025 raten nach einem Unfall von der Seitenlage ab/);
  assert.match(t, /DGUV Information 204-008/);
  assert.match(t, /10\.1016\/j\.resuscitation\.2025\.110752/);
});

test('Fremdkörper beim Säugling: beide Daumen statt Fingerspitzen, mit GRC-Quelle', () => {
  const t = lies('wissen/fremdkoerper-in-den-atemwegen');
  assert.match(t, /drücke mit beiden Daumen bis zu fünfmal/);
  assert.doesNotMatch(t, /fünf kleine Stöße mit den Fingerspitzen/);
  assert.match(t, /grc-org\.de\/files\/ArticleFiles/);
});

test('Bewusstloses, atmendes Kind: Seitenlage, keine Bauchlage-Empfehlung', () => {
  for (const p of ['wissen/bewusstlosigkeit', 'lernen/erste-hilfe-baby-kind']) {
    const t = lies(p);
    assert.doesNotMatch(t, /Bauchlage mit zur Seite gedrehtem Kopf/, p);
    assert.match(t, /kommt es in die Seitenlage, auch als Säugling/, p);
  }
});
