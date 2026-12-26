// Clip Wrider shared pure logic — used by popup, content injection, and Node tests.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ClipWriderShared = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TRACKING = /^(utm_|fbclid$|gclid$|dclid$|msclkid$|mc_cid$|mc_eid$|igshid$|ref$|ref_src$|_hsenc$|_hsmi$|vero_id$|oly_enc_id$|oly_anon_id$|rb_clickid$|s_cid$|yclid$|twclid$|li_fat_id$)/i;

  function stripTrackingParams(url) {
    try {
      var u = new URL(url);
      var drop = [];
      u.searchParams.forEach(function (_, k) { if (TRACKING.test(k)) drop.push(k); });
      drop.forEach(function (k) { u.searchParams.delete(k); });
      return u.toString();
    } catch (e) { return url; }
  }
  function absolutize(url, base) {
    try { return stripTrackingParams(new URL(url, base).toString()); }
    catch (e) { return url; }
  }
  function slugify(title) {
    var s = String(title || 'clip').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
    return s || 'clip';
  }
  function yamlEscape(s) { return String(s || '').replace(/"/g, '\\"').replace(/\n/g, ' '); }
  function frontmatter(meta) {
    return '---\ntitle: "' + yamlEscape(meta.title) + '"\nsource: "' + yamlEscape(meta.url) +
      '"\nclipped_at: "' + meta.clippedAt + '"\n---\n\n';
  }
  function metadataHeader(meta) {
    return '# ' + (meta.title || 'Untitled') + '\n\nSource: ' + meta.url +
      '\nClipped: ' + String(meta.clippedAt || '').slice(0, 10) + '\n\n---\n\n';
  }
  var PROMPTS = {
    none: '',
    summarize: 'Summarize the key points of the following:\n\n',
    facts: 'Extract the facts and numbers from the following:\n\n'
  };
  function promptPrefix(preset, custom) {
    if (preset === 'custom') return custom ? custom.replace(/\s*$/, '') + '\n\n' : '';
    return PROMPTS[preset] || '';
  }
  function assemble(meta, body, opts) {
    opts = opts || {};
    var out = promptPrefix(opts.promptPreset, opts.customPrompt);
    if (opts.frontmatter) out += frontmatter(meta);
    else if (opts.metadata) out += metadataHeader(meta);
    out += String(body || '').trim() + '\n';
    return out;
  }
  function collapseBlankLines(md) {
    return String(md || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function removeEmptyHeadings(md) {
    return String(md || '').replace(/^#{1,6}[ \t]*$/gm, '');
  }
  function cleanMarkdown(md) { return collapseBlankLines(removeEmptyHeadings(md)); }
  function stats(text) {
    var t = String(text || '');
    var words = (t.match(/\S+/g) || []).length;
    return { words: words, chars: t.length, tokens: Math.ceil(t.length / 4) };
  }
  function formatStats(s) {
    return s.words.toLocaleString('en-US') + ' words · ' + s.chars.toLocaleString('en-US') +
      ' chars · ~' + s.tokens.toLocaleString('en-US') + ' tokens';
  }
  // Strip links/images in markdown (post-conversion toggles)
  function stripLinks(md) { return String(md).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'); }
  function stripImages(md) { return String(md).replace(/!\[[^\]]*\]\([^)]*\)/g, ''); }
  // Clean inline link URLs in markdown: strip tracking params
  function cleanInlineUrls(md) {
    return String(md).replace(/\]\((https?:[^)\s]+)\)/g, function (m, url) {
      return '](' + stripTrackingParams(url) + ')';
    });
  }
  var SHARE_RE = /share on|share this|tweet|pin it|print this|email this|facebook|twitter|linkedin|whatsapp|reddit/i;
  function isShareText(text) { return SHARE_RE.test(String(text || '')) && String(text).length < 60; }

  return {
    stripTrackingParams: stripTrackingParams, absolutize: absolutize, slugify: slugify,
    frontmatter: frontmatter, metadataHeader: metadataHeader, promptPrefix: promptPrefix,
    assemble: assemble, collapseBlankLines: collapseBlankLines, cleanMarkdown: cleanMarkdown,
    stats: stats, formatStats: formatStats, stripLinks: stripLinks, stripImages: stripImages,
    cleanInlineUrls: cleanInlineUrls, isShareText: isShareText, PROMPTS: PROMPTS
  };
});
