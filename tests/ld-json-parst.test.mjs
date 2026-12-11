// Jeder <script type="application/ld+json">-Block jeder HTML-Seite muss als JSON parsen und
// ein Objekt mit @context liefern; ein Service-Block verweist auf den Betreiber (#betreiber).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(process.env.EHO_SITE || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SKIP = existsSync(ROOT) ? false : `Site nicht gefunden (${ROOT}); Pfad per EHO_SITE=<ordner> angeben`;
function html(d) {
  return readdirSync(d).flatMap((n) => {
    if (['.git', 'node_modules', 'tests'].includes(n)) return [];
    const p = join(d, n); const s = statSync(p);
    return s.isDirectory() ? html(p) : n.endsWith('.html') ? [p] : [];
  });
}
export function fehler(quelle, datei = 'seite') {
  const bad = [];
  for (const m of quelle.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const o = JSON.parse(m[1]); if (!o || !o['@context']) bad.push(`${datei}: ohne @context`); }
    catch (e) { bad.push(`${datei}: ${e.message}`); }
  }
  return bad;
}
test('jeder ld+json-Block parst', { skip: SKIP }, () => {
  const bad = html(ROOT).flatMap((f) => fehler(readFileSync(f, 'utf8'), f.replace(ROOT, '')));
  assert.deepEqual(bad, []);
});
test('Rot-Kontrolle: kaputter Block wird erkannt', () => {
  assert.equal(fehler('<script type="application/ld+json">{"@context":"x",}</script>').length, 1);
  assert.equal(fehler('<script type="application/ld+json">{"@context":"x"}</script>').length, 0);
});
test('Inhouse: Service verweist auf Betreiber, keine Preise/Bewertungen', { skip: SKIP }, () => {
  const s = readFileSync(join(ROOT, 'inhouse/index.html'), 'utf8');
  const blocks = [...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const svc = blocks.find((b) => b['@type'] === 'Service');
  assert.ok(svc, 'Service-Block fehlt');
  assert.equal(svc.provider['@id'], 'https://www.erstehilfekurse.online/#betreiber');
  for (const k of ['offers', 'aggregateRating', 'review', 'priceRange']) assert.ok(!(k in svc), k);
});
