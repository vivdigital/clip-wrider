'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../shared.js');

test('tracking params stripped, real params kept', () => {
  assert.strictEqual(
    S.stripTrackingParams('https://example.com/a?utm_source=x&id=5&fbclid=zz&gclid=q'),
    'https://example.com/a?id=5');
  assert.strictEqual(S.stripTrackingParams('https://example.com/a'), 'https://example.com/a');
});
test('relative links absolutized + tracking stripped', () => {
  assert.strictEqual(S.absolutize('/docs/page?utm_medium=m', 'https://example.com/blog/post'),
    'https://example.com/docs/page');
  assert.strictEqual(S.absolutize('img.png', 'https://example.com/a/b'), 'https://example.com/a/img.png');
});
test('inline markdown urls cleaned', () => {
  assert.strictEqual(S.cleanInlineUrls('[x](https://e.com/p?utm_campaign=c&k=1)'),
    '[x](https://e.com/p?k=1)');
});
test('frontmatter format', () => {
  const fm = S.frontmatter({ title: 'Hello "World"', url: 'https://e.com', clippedAt: '2026-12-25T00:00:00Z' });
  assert.match(fm, /^---\ntitle: "Hello \\"World\\""\nsource: "https:\/\/e\.com"\nclipped_at: "2026-12-25T00:00:00Z"\n---\n\n$/);
});
test('assemble: prompt + metadata + body', () => {
  const out = S.assemble(
    { title: 'T', url: 'https://e.com', clippedAt: '2026-12-25T10:00:00Z' },
    'Body text', { promptPreset: 'summarize', metadata: true });
  assert.match(out, /^Summarize the key points/);
  assert.match(out, /# T\n\nSource: https:\/\/e\.com\nClipped: 2026-12-25/);
  assert.ok(out.trimEnd().endsWith('Body text'));
});
test('assemble: custom prompt, no metadata', () => {
  const out = S.assemble({ title: 'T', url: 'u', clippedAt: '2026-01-01' }, 'B',
    { promptPreset: 'custom', customPrompt: 'Explain simply:' });
  assert.strictEqual(out, 'Explain simply:\n\nB\n');
});
test('blank lines collapsed, empty headings removed', () => {
  assert.strictEqual(S.cleanMarkdown('# A\n\n\n\n##\n\ntext  \n\n\nmore'), '# A\n\ntext\n\nmore');
});
test('stats: words/chars/tokens', () => {
  const s = S.stats('one two three');
  assert.strictEqual(s.words, 3);
  assert.strictEqual(s.chars, 13);
  assert.strictEqual(s.tokens, 4); // ceil(13/4)
});
test('strip links/images toggles', () => {
  assert.strictEqual(S.stripLinks('see [docs](https://e.com) now'), 'see docs now');
  assert.strictEqual(S.stripImages('a ![alt](https://e.com/i.png) b'), 'a  b');
});
test('slugify', () => {
  assert.strictEqual(S.slugify('Hello, World! 2026'), 'hello-world-2026');
  assert.strictEqual(S.slugify(''), 'clip');
});
test('share text detection', () => {
  assert.ok(S.isShareText('Share on Facebook'));
  assert.ok(!S.isShareText('This article discusses sharing economies at length in modern cities today'));
});
