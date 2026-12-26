'use strict';
// Guards the Wrider family look: Obsidian palette, Wrider Red accent,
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

test('UI uses the Obsidian palette with Wrider Red, no blue-black or rose', () => {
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

test('version stays 1.0.1 and README says Apache 2.0', () => {
  assert.strictEqual(JSON.parse(read('manifest.json')).version, '1.0.1');
  const readme = read('README.md');
  assert.ok(/Apache 2\.0/.test(readme));
  assert.ok(!/\bMIT\b/.test(readme));
});

test('wordmark is the Clip Wrider white + Wrider Red bold sans-serif style', () => {
  const html = read('popup.html');
  assert.ok(html.includes('<div class="brand">Clip <span>Wrider</span></div>'), 'wordmark markup');
  const css = read('popup.css');
  assert.ok(css.includes('.brand{font-size:19px;font-weight:700;letter-spacing:.3px}.brand span{color:var(--accent);font-style:italic}'), 'wordmark type, italic Wrider');
  assert.ok(/font:14px\/1\.45 system-ui,sans-serif/.test(css), 'sans-serif family');
  assert.ok(css.includes('--text: #f5f5f5') && css.includes('--accent: #ff3131'));
});

test('primary and active mode buttons use Phone Wrider muted crimson with white text', () => {
  const css = read('popup.css');
  for (const v of ['--cta: #9e1b22', '--cta-hover: #c2353b', '--cta-pressed: #b8252d', '--cta-border: #87161c']) assert.ok(css.includes(v), v);
  const primary = css.match(/\.primary\{[^}]*\}/)[0];
  assert.ok(primary.includes('background:var(--cta)') && primary.includes('color:#f5f5f5'), primary);
  const active = css.match(/\.mode\.active\{[^}]*\}/)[0];
  assert.ok(active.includes('background:var(--cta)') && active.includes('color:#f5f5f5'), active);
  assert.ok(!/color:#121212/.test(css.slice(css.indexOf('.mode.active'))), 'no dark text on crimson');
});
