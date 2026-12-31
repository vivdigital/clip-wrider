'use strict';
// Markdown conversion tests using vendored Turndown + GFM (Node, no DOM lib:
// turndown accepts HTML strings via its bundled parser in browser build;
// in Node we test through a minimal DOM shim if available, else skip gracefully).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

let TurndownService = null;
try { TurndownService = require('../vendor/turndown.js'); } catch (e) { /* browser UMD may need window */ }

test('vendor files present with licenses', () => {
  for (const f of ['readability.js', 'turndown.js', 'turndown-plugin-gfm.js',
    'readability-LICENSE.md', 'turndown-LICENSE', 'turndown-plugin-gfm-LICENSE']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'vendor', f)), f);
  }
});
test('manifest minimal permissions, no host permissions', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
  assert.strictEqual(m.manifest_version, 3);
  assert.deepStrictEqual([...m.permissions].sort(),
    ['activeTab', 'clipboardWrite', 'contextMenus', 'offscreen', 'scripting', 'storage']);
  assert.ok(!m.host_permissions, 'no host_permissions');
  assert.strictEqual(m.commands['clip-markdown'].suggested_key.default, 'Alt+Shift+C');
});
test('no remote calls / eval in source', () => {
  for (const f of ['popup.js', 'background.js', 'extract.js', 'shared.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|eval\s*\(/.test(src), f);
  }
});
// Turndown's browser build needs a DOM, which Node does not provide, so the
// conversion runs inside headless Chrome/Chromium against the vendored scripts.
const { spawnSync } = require('node:child_process');
const os = require('node:os');

function findChrome() {
  const candidates = [process.env.CHROME_BIN, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const c of candidates) {
    const res = spawnSync(c, ['--version'], { encoding: 'utf8' });
    if (!res.error && res.status === 0) return c;
  }
  return null;
}

const chrome = findChrome();

test('turndown converts headings, links, code and GFM tables (headless Chrome)', {
  skip: !chrome && !process.env.CW_REQUIRE_BROWSER && 'no Chrome/Chromium found',
}, () => {
  assert.ok(chrome, 'CW_REQUIRE_BROWSER is set but no Chrome/Chromium was found');
  const vendor = path.join(__dirname, '..', 'vendor');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-wrider-test-'));
  const html = '<h1>Hi</h1><p>See <a href="https://e.com">docs</a></p>'
    + '<pre><code class="language-js">let a = 1;</code></pre>'
    + '<table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
  const page = path.join(dir, 'test.html');
  fs.writeFileSync(page, '<html><body>'
    + '<script src="file://' + path.join(vendor, 'turndown.js') + '"></script>'
    + '<script src="file://' + path.join(vendor, 'turndown-plugin-gfm.js') + '"></script>'
    + '<script>const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });'
    + 'td.use(turndownPluginGfm.gfm);'
    + 'document.body.setAttribute("data-out", encodeURIComponent(td.turndown(' + JSON.stringify(html) + ')));'
    + '</script></body></html>');
  const res = spawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files',
    '--dump-dom', 'file://' + page], { encoding: 'utf8', timeout: 60000 });
  fs.rmSync(dir, { recursive: true, force: true });
  const m = /data-out="([^"]*)"/.exec(res.stdout || '');
  assert.ok(m, 'Chrome did not return converted Markdown: ' + (res.stderr || '').slice(-500));
  const md = decodeURIComponent(m[1]);
  assert.match(md, /^# Hi/m);
  assert.match(md, /\[docs\]\(https:\/\/e\.com\)/);
  assert.match(md, /```js\nlet a = 1;\n```/);
  assert.match(md, /\| a \| b \|\n\| --- \| --- \|\n\| 1 \| 2 \|/);
});
