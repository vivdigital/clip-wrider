'use strict';
// Guards the Wrider family look: Obsidian palette, Wrider Scanner red accent,
// shared 9-LED .wrider-scanner badge, and no text-shadow anywhere in the UI.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('popup uses the shared 9-LED wrider-scanner badge', () => {
  const html = read('popup.html');
  const m = html.match(/<span class="wrider-scanner"[^>]*>(.*?)<\/span>/);
  assert.ok(m, 'popup.html has .wrider-scanner');
  assert.strictEqual((m[1].match(/<i><\/i>/g) || []).length, 9, 'nine LEDs');
  assert.ok(!/class="scanner"/.test(html), 'old sweep-bar scanner removed');
  const css = read('popup.css');
  for (const sel of ['.wrider-scanner {', '.wrider-scanner i {', '@keyframes wrider-scan']) assert.ok(css.includes(sel), sel);
  for (let n = 2; n <= 9; n++) assert.ok(css.includes('.wrider-scanner i:nth-child(' + n + ')'), 'delay ' + n);
});

test('UI uses the Obsidian palette with Wrider Scanner red, no blue-black or rose', () => {
  const css = read('popup.css');
  for (const c of ['#121212', '#1a1a1a', '#1f1f1f', '#242424', '#f5f5f5', '#ff3131']) assert.ok(css.toLowerCase().includes(c), c);
  for (const f of ['popup.css', 'popup.html', 'extract.js']) {
    assert.ok(!/#0b0d12|#e11d48|#ef4444|#141821|rgba\(225,\s*29,\s*72/i.test(read(f)), f + ' has old colors');
  }
});

test('no text-shadow in extension UI', () => {
  for (const f of ['popup.css', 'popup.html', 'extract.js', 'popup.js']) {
    assert.ok(!/text-shadow\s*:\s*(?!none)/i.test(read(f)), f);
  }
});

test('version stays 1.0.0 and README says Apache 2.0', () => {
  assert.strictEqual(JSON.parse(read('manifest.json')).version, '1.0.0');
  const readme = read('README.md');
  assert.ok(/Apache 2\.0/.test(readme));
  assert.ok(!/\bMIT\b/.test(readme));
});
