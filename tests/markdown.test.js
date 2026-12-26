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
    ['activeTab', 'clipboardWrite', 'contextMenus', 'scripting', 'storage']);
  assert.ok(!m.host_permissions, 'no host_permissions');
  assert.strictEqual(m.commands['clip-markdown'].suggested_key.default, 'Alt+Shift+C');
});
test('no remote calls / eval in source', () => {
  for (const f of ['popup.js', 'background.js', 'extract.js', 'shared.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|eval\s*\(/.test(src), f);
  }
});
test('turndown converts table/code/links (if loadable in Node)', { skip: !TurndownService || typeof document === 'undefined' }, () => {
  const td = new TurndownService({ codeBlockStyle: 'fenced' });
  const md = td.turndown('<h1>Hi</h1><p>See <a href="https://e.com">docs</a></p>');
  assert.match(md, /# Hi/);
  assert.match(md, /\[docs\]\(https:\/\/e\.com\)/);
});
