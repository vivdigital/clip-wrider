'use strict';
// Flow-level regressions for Clip Wrider 1.1.0.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const S = require('../shared.js');
const ROOT = path.join(__dirname, '..');

test('ref query stays, other tracking params still drop', () => {
  assert.strictEqual(
    S.stripTrackingParams('https://github.com/org/repo?ref=dev&utm_source=x'),
    'https://github.com/org/repo?ref=dev'
  );
});

test('YAML escapes a trailing backslash in the title', () => {
  const fm = S.frontmatter({ title: 'Ends with \\', url: 'https://e.com', clippedAt: '2026-12-31' });
  assert.ok(fm.includes('title: "Ends with \\\\"'), fm);
});

test('filenames keep non-Latin letters', () => {
  assert.strictEqual(S.slugify('日本語のタイトル'), '日本語のタイトル');
  assert.strictEqual(S.slugify('Hello, World! 2026'), 'hello-world-2026');
});

test('share labels match whole phrases, not article text that names a network', () => {
  assert.ok(S.isShareText('Share on X'));
  assert.ok(S.isShareText('Share on Facebook'));
  assert.ok(!S.isShareText('Reddit has 100M daily users'));
  assert.ok(!S.isShareText('the Twitter API docs'));
  assert.ok(!S.isShareText('twitterClient'));
});

test('code fences keep lone # lines and repeated blank lines', () => {
  const md = 'before\n\n```\n#\nx = 1\n\n\ny = 2\n#\n```\n\nafter\n\n##\n';
  const out = S.cleanMarkdown(md);
  assert.match(out, /```\n#\nx = 1\n\n\ny = 2\n#\n```/);
  assert.strictEqual(S.cleanMarkdown('# A\n\n\n\n##\n\ntext  \n\n\nmore'), '# A\n\ntext\n\nmore');
});

test('mode change clears the previous clip before Download', () => {
  const src = fs.readFileSync(path.join(ROOT, 'popup.js'), 'utf8');
  const handler = src.slice(src.indexOf("document.querySelectorAll('.mode')"));
  assert.match(handler, /mode = b\.dataset\.mode;\s*lastClip = null;/);
});

test('background copies through an offscreen document and sets a badge', () => {
  const bg = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
  assert.match(bg, /chrome\.offscreen\.createDocument/);
  assert.match(bg, /copyViaOffscreen/);
  assert.match(bg, /setBadgeText/);
  assert.doesNotMatch(bg, /navigator\.clipboard\.writeText/);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.ok(manifest.permissions.includes('offscreen'));
});

function findChrome() {
  const candidates = [process.env.CHROME_BIN, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const c of candidates) {
    const res = spawnSync(c, ['--version'], { encoding: 'utf8' });
    if (!res.error && res.status === 0) return c;
  }
  return null;
}
const chrome = findChrome();

test('selection, full page, strip links, code and table picker flows', {
  skip: !chrome && !process.env.CW_REQUIRE_BROWSER && 'no Chrome/Chromium found',
}, () => {
  assert.ok(chrome, 'CW_REQUIRE_BROWSER is set but no Chrome/Chromium was found');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-wrider-flow-'));
  const page = path.join(dir, 'test.html');
  const scripts = ['vendor/readability.js', 'vendor/turndown.js', 'vendor/turndown-plugin-gfm.js', 'shared.js', 'extract.js']
    .map((f) => '<script src="file://' + path.join(ROOT, f) + '"></script>').join('\n');
  fs.writeFileSync(page, '<!doctype html><html><head><title>Story</title></head><body>'
    + '<article><h1>Story</h1>'
    + '<p>Intro paragraph with enough text to be readable content for the article extractor. It talks about communities and tools in some detail so readability keeps it.</p>'
    + '<ul id="list"><li>Reddit has 100M daily users</li><li>See <a href="https://example.com/twitter-api">the Twitter API docs</a> for details</li><li>Normal item stays</li></ul>'
    + '<p>Token <span>twitterClient</span> should remain.</p>'
    + '<div class="shared-memory">Shared memory block stays in the clip.</div>'
    + '<div class="share-buttons"><a href="#">Share on X</a></div>'
    + '<p>More article text so the page looks like an article. Another sentence follows here for length and context about the topic.</p>'
    + '<p>Photo: <img src="https://example.com/photo.png" alt="Photo"> end.</p>'
    + '<p>Wiki <a href="https://en.wikipedia.org/wiki/Foo_(bar)">Foo (bar)</a> link.</p>'
    + '<pre><code>#\nx = 1\n\n\ny = 2\n#</code></pre>'
    + '<table id="t"><tr><th>Name</th><th>Qty</th></tr><tr><td id="cell">Apples</td><td>3</td></tr></table>'
    + '</article>' + scripts
    + '<script>\n'
    + 'const ul = document.querySelector("#list");\n'
    + 'const range = document.createRange(); range.selectNodeContents(ul);\n'
    + 'const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);\n'
    + 'const selection = window.__clipWriderExtract("selection");\n'
    + 'const full = window.__clipWriderExtract("full");\n'
    + 'const stripped = window.__clipWriderExtract("full", { stripLinks: true });\n'
    + 'window.__clipWriderPick().then(function (picked) {\n'
    + '  document.body.setAttribute("data-out", encodeURIComponent(JSON.stringify({ selection: selection.markdown, full: full.markdown, stripped: stripped.markdown, picked: picked })));\n'
    + '});\n'
    + 'const cell = document.querySelector("#cell");\n'
    + 'cell.scrollIntoView();\n'
    + 'const box = cell.getBoundingClientRect();\n'
    + 'const ev = { bubbles: true, clientX: box.left + 4, clientY: box.top + 4 };\n'
    + 'document.dispatchEvent(new MouseEvent("mousemove", ev));\n'
    + 'document.dispatchEvent(new MouseEvent("click", ev));\n'
    + '</script></body></html>');
  const res = spawnSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=4000', '--dump-dom', 'file://' + page], { encoding: 'utf8', timeout: 60000 });
  fs.rmSync(dir, { recursive: true, force: true });
  const m = /data-out="([^"]*)"/.exec(res.stdout || '');
  assert.ok(m, 'Chrome did not return a result: ' + (res.stderr || '').slice(-400));
  const out = JSON.parse(decodeURIComponent(m[1]));
  assert.match(out.selection, /Reddit has 100M daily users/);
  assert.match(out.selection, /the Twitter API docs/);
  assert.match(out.full, /twitterClient/);
  assert.match(out.full, /Shared memory block stays in the clip/);
  assert.doesNotMatch(out.full, /Share on X/);
  assert.match(out.full, /```\n#\nx = 1\n\n\ny = 2\n#\n```/);
  assert.match(out.stripped, /!\[Photo\]\(https:\/\/example\.com\/photo\.png\)/);
  assert.match(out.stripped, /Wiki Foo \(bar\) link/);
  assert.doesNotMatch(out.stripped, /!Photo/);
  assert.match(out.picked.markdown, /\| Name \| Qty \|/);
  assert.match(out.picked.markdown, /Apples/);
});
