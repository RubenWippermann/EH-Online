// 18.12. weisse Reste: Herzdruckmassage-Schleife auf der Startseite ohne weissen Grund. webm (VP9-Alpha) vorhanden und per
// data-src-webm verlinkt, Standbild mit Alpha (Ecke transparent), Kasten ohne festen hellen Hintergrund. Lauf: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const W = process.env.SITE || new URL("..", import.meta.url).pathname;
test("Startseiten-Schleife freigestellt", () => {
  const h = readFileSync(W + "/index.html", "utf8");
  assert.ok(h.includes('data-src-webm="/assets/video/eho-herzdruckmassage-loop.webm"'));
  assert.ok(existsSync(W + "/assets/video/eho-herzdruckmassage-loop.webm"));
  assert.match(readFileSync(W + "/assets/loop-video.js", "utf8"), /data-src-webm/);
  assert.doesNotMatch(readFileSync(W + "/assets/styles.css", "utf8"), /\.loop-video\{[^}]*background:#f6f6f4/);
  const a = execFileSync("python3", ["-c", `from PIL import Image;im=Image.open("${W}/assets/img/eho-herzdruckmassage-loop-poster.webp");print(im.mode,im.getpixel((2,2))[3] if im.mode=="RGBA" else 255)`]).toString().trim();
  assert.equal(a, "RGBA 0");
});
