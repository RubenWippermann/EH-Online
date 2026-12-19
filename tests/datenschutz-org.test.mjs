// Jeder Link auf die Datenschutzerklärung der Kursverwaltung muss den ?org= der Firma tragen, der diese Site gehört
// (Impressum): sonst sieht der Besucher die Plattform-Fassung ohne Video-Absatz. Regel BL 19.12.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ORG = 'personal-paramedic';
const ROOT = resolve(process.env.EHO_SITE || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SKIP = existsSync(ROOT) ? false : `Site nicht gefunden (${ROOT}); Pfad per EHO_SITE=<ordner> angeben`;
function dateien(d) {
  return readdirSync(d).flatMap((n) => {
    if (['.git', 'node_modules', 'tests'].includes(n)) return [];
    const p = join(d, n); const s = statSync(p);
    return s.isDirectory() ? dateien(p) : /\.(html|js|txt|json)$/.test(n) ? [p] : [];
  });
}
test(`alle Links auf software-wippermann.de/datenschutz tragen ?org=${ORG}`, { skip: SKIP }, () => {
  const bad = [];
  for (const f of dateien(ROOT)) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/https:\/\/software-wippermann\.de\/datenschutz[^"'\\<\s)]*/g)) {
      const u = new URL(m[0]);
      if (u.searchParams.get('org') !== ORG) bad.push(`${f.replace(ROOT, '')}: ${m[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});
