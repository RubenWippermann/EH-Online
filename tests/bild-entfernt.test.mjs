// T-1675/T-1676: Herzdruckmassage-Schleife (Poster + Videos) und hero-kurs-Schleife (falsche Armhaltung) sind entfernt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const W = process.env.SITE || new URL('..', import.meta.url).pathname;
const ENTFERNT = /eho-herzdruckmassage-loop|hero-kurs-loop|hero-loop-kurs/;
const alle = (d) => readdirSync(d).flatMap((n) => { if (['.git', 'node_modules', 'tests'].includes(n)) return []; const p = join(d, n); return statSync(p).isDirectory() ? alle(p) : [p]; });
test('entfernte Schleifen kommen weder als Datei noch in einer Seite vor', () => {
  const treffer = [];
  for (const f of alle(W)) {
    if (ENTFERNT.test(f)) treffer.push('Datei ' + f);
    else if (/\.(html|js|css|xml|txt|json)$/.test(f) && ENTFERNT.test(readFileSync(f, 'utf8'))) treffer.push('Inhalt ' + f);
  }
  assert.deepEqual(treffer, []);
});
