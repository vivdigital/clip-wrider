// Clip Wrider shared pure logic — used by popup, content injection, and Node tests.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ClipWriderShared = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TRACKING = /^(utm_|fbclid$|gclid$|dclid$|msclkid$|mc_cid$|mc_eid$|igshid$|ref_src$|_hsenc$|_hsmi$|vero_id$|oly_enc_id$|oly_anon_id$|rb_clickid$|s_cid$|yclid$|twclid$|li_fat_id$)/i;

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
    var s = String(title || 'clip').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80);
    return s || 'clip';
  }
  function yamlEscape(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' '); }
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
  function cleanMarkdown(md) {
    var lines = String(md || '').split('\n');
    var fence = null;
    var out = [];
    var blankRun = 0;
    function flushBlanks() {
      if (blankRun > 0) out.push('');
      blankRun = 0;
    }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var m = line.match(/^(\s{0,3})(`{3,}|~{3,})(.*)$/);
      if (fence) {
        out.push(line);
        if (m && m[2].charAt(0) === fence.ch && m[2].length >= fence.len && !m[3].trim()) fence = null;
        continue;
      }
      if (m && !(m[2].charAt(0) === '`' && m[3].indexOf('`') !== -1)) {
        flushBlanks();
        fence = { ch: m[2].charAt(0), len: m[2].length };
        out.push(line);
        continue;
      }
      if (/^#{1,6}[ \t]*$/.test(line)) continue;
      line = line.replace(/[ \t]+$/, '');
      if (line === '') { blankRun++; continue; }
      flushBlanks();
      out.push(line);
    }
    flushBlanks();
    return out.join('\n').trim();
  }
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
  // Whole share labels only, so article text that merely names a network is kept.
  var SHARE_RE = /^(?:share(?:\s+this)?(?:\s+(?:on|to|via)\s+[\w.+-]+)?|tweet(?:\s+this)?|pin(?:\s+it)?|print(?:\s+this(?:\s+(?:page|article))?)?|email(?:\s+this(?:\s+(?:page|article))?)?|facebook|twitter|linkedin|whatsapp|reddit|pinterest)$/i;
  function isShareText(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    return t.length > 0 && t.length < 40 && SHARE_RE.test(t);
  }
  function isShareChrome(el) {
    var names = [];
    if (el.classList) {
      for (var i = 0; i < el.classList.length; i++) names.push(el.classList[i]);
    }
    if (el.id) names.push(el.id);
    return names.some(function (name) {
      return /(?:^|[-_])(?:share|sharing)(?:$|[-_])/i.test(name) || /^(?:share|sharing)$/i.test(name);
    });
  }

  return {
    stripTrackingParams: stripTrackingParams, absolutize: absolutize, slugify: slugify,
    frontmatter: frontmatter, metadataHeader: metadataHeader, promptPrefix: promptPrefix,
    assemble: assemble, collapseBlankLines: collapseBlankLines, cleanMarkdown: cleanMarkdown,
    stats: stats, formatStats: formatStats, stripLinks: stripLinks, stripImages: stripImages,
    cleanInlineUrls: cleanInlineUrls, isShareText: isShareText, isShareChrome: isShareChrome, PROMPTS: PROMPTS
  };
});
