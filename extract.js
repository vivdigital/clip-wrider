// Clip Wrider extractor — injected on demand via scripting API.
// Exposes window.__clipWriderExtract(mode) returning {title,url,markdown,mode}.
(function () {
  'use strict';
  var S = window.ClipWriderShared;

  function turndown(opts) {
    opts = opts || {};
    var td = new window.TurndownService({
      headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-',
      emDelimiter: '*', strongDelimiter: '**', linkStyle: 'inlined'
    });
    if (window.turndownPluginGfm) td.use(window.turndownPluginGfm.gfm);
    // Preserve code language from class="language-ts"
    td.addRule('fencedCodeLang', {
      filter: function (node) {
        return node.nodeName === 'PRE' && node.firstChild && node.firstChild.nodeName === 'CODE';
      },
      replacement: function (content, node) {
        var code = node.firstChild;
        var cls = code.getAttribute('class') || node.getAttribute('class') || '';
        var m = cls.match(/language-([\w-]+)/) || cls.match(/lang-([\w-]+)/);
        var lang = m ? m[1] : '';
        var text = code.textContent.replace(/\n$/, '');
        return '\n\n```' + lang + '\n' + text + '\n```\n\n';
      }
    });
    // Absolute URLs for links/images
    td.addRule('absLink', {
      filter: function (node) { return node.nodeName === 'A' && node.getAttribute('href'); },
      replacement: function (content, node) {
        var href = node.getAttribute('href');
        if (!content.trim()) return '';
        if (opts.stripLinks) return content;
        if (/^(javascript:|#)/.test(href)) return content;
        return '[' + content + '](' + S.absolutize(href, location.href) + ')';
      }
    });
    td.addRule('absImage', {
      filter: 'img',
      replacement: function (content, node) {
        var src = node.getAttribute('src') || node.getAttribute('data-src') || '';
        if (!src || src.indexOf('data:') === 0) return '';
        var alt = (node.getAttribute('alt') || '').replace(/[\[\]]/g, '');
        return '![' + alt + '](' + S.absolutize(src, location.href) + ')';
      }
    });
    return td;
  }

  function scrubClone(root) {
    var kill = 'script,style,noscript,iframe,form,button,input,select,textarea,svg,canvas,video,audio,' +
      'nav,footer,aside,header,[role="navigation"],[role="banner"],[role="contentinfo"],[role="complementary"],' +
      '[class*="cookie"],[id*="cookie"],[class*="newsletter"],[class*="popup"],[class*="modal"],' +
      '[class*="social"],[class*="advert"],[class*="promo"],[aria-hidden="true"]';
    root.querySelectorAll(kill).forEach(function (el) { el.remove(); });
    root.querySelectorAll('[class],[id]').forEach(function (el) {
      if (el.parentNode && S.isShareChrome(el)) el.remove();
    });
    root.querySelectorAll('a,div,span,li').forEach(function (el) {
      if (el.children.length === 0 && S.isShareText(el.textContent.trim())) el.remove();
    });
    root.querySelectorAll('*').forEach(function (el) {
      ['onclick', 'style'].forEach(function (a) { el.removeAttribute(a); });
    });
    return root;
  }

  function toMarkdown(html, opts) {
    var md = turndown(opts).turndown(html);
    return S.cleanMarkdown(S.cleanInlineUrls(md));
  }
  function readStripLinks() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        return chrome.storage.local.get('settings').then(function (data) {
          return !!(data.settings && data.settings.stripLinks);
        });
      }
    } catch (e) { /* tests may run without extension APIs */ }
    return Promise.resolve(false);
  }

  function extractArticle() {
    var clone = document.cloneNode(true);
    var article = null;
    try { article = new window.Readability(clone).parse(); } catch (e) { /* fall through */ }
    if (article && article.content) {
      return { title: article.title || document.title, html: article.content };
    }
    return extractFull();
  }
  function extractFull() {
    var main = document.querySelector('main,article,[role="main"]') || document.body;
    var clone = scrubClone(main.cloneNode(true));
    return { title: document.title, html: clone.innerHTML };
  }
  function extractSelection() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed) return null;
    var div = document.createElement('div');
    for (var i = 0; i < sel.rangeCount; i++) div.appendChild(sel.getRangeAt(i).cloneContents());
    div.querySelectorAll('script,style,noscript').forEach(function (el) { el.remove(); });
    return { title: document.title, html: div.innerHTML, text: sel.toString() };
  }

  window.__clipWriderExtract = function (mode, opts) {
    opts = opts || {};
    var result;
    if (mode === 'selection') result = extractSelection() || extractArticle();
    else if (mode === 'full') result = extractFull();
    else result = extractArticle();
    var markdown = result.html ? toMarkdown(result.html, opts) : S.cleanMarkdown(result.text || '');
    if (!markdown && result.text) markdown = S.cleanMarkdown(result.text);
    return {
      title: result.title || document.title,
      url: S.stripTrackingParams(location.href),
      markdown: markdown,
      html: result.html || '',
      mode: mode,
      hasSelection: !!(window.getSelection() && !window.getSelection().isCollapsed)
    };
  };
  window.__clipWriderToMarkdown = function (html, opts) {
    return toMarkdown(html || '', opts || {});
  };
  window.__clipWriderHasSelection = function () {
    var sel = window.getSelection();
    return !!(sel && !sel.isCollapsed && sel.toString().trim());
  };
  // Picker: hover highlight, click to clip that element. Resolves via callback message.
  window.__clipWriderPick = function () {
    return new Promise(function (resolve) {
      var last = null;
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #ff3131;' +
        'background:rgba(255,49,49,.10);border-radius:4px;transition:all .05s';
      var tip = document.createElement('div');
      tip.textContent = 'Click to clip this area · ↑ wider · ↓ narrower · Esc to cancel';
      tip.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
        'background:#1f1f1f;color:#f5f5f5;padding:8px 14px;border-radius:8px;font:14px system-ui;border:1px solid #ff3131';
      document.body.append(box, tip);
      var widen = 0;
      var hovered = null;
      function preferredTarget(el) {
        if (!el || el === box || el === tip) return el;
        if (el.closest) {
          var pre = el.closest('pre');
          if (pre) return pre;
          var table = el.closest('table');
          if (table) return table;
        }
        return el;
      }
      function paint(el) {
        if (!el) return;
        last = el;
        var r = el.getBoundingClientRect();
        box.style.left = r.left + 'px'; box.style.top = r.top + 'px';
        box.style.width = r.width + 'px'; box.style.height = r.height + 'px';
      }
      function currentTarget() {
        var el = preferredTarget(hovered);
        for (var i = 0; i < widen && el && el.parentElement && el.parentElement !== document.body; i++) {
          el = el.parentElement;
        }
        return el;
      }
      function move(e) {
        var el = document.elementFromPoint(e.clientX, e.clientY);
        if (!el || el === box || el === tip) return;
        if (el !== hovered) widen = 0;
        hovered = el;
        paint(currentTarget());
      }
      function done(result) {
        document.removeEventListener('mousemove', move, true);
        document.removeEventListener('click', click, true);
        document.removeEventListener('keydown', key, true);
        box.remove(); tip.remove();
        resolve(result);
      }
      function click(e) {
        e.preventDefault(); e.stopPropagation();
        if (!last) return done(null);
        var clone = scrubClone(last.cloneNode(true));
        var html = clone.outerHTML || clone.innerHTML;
        readStripLinks().then(function (stripLinks) {
          var result = {
            title: document.title,
            url: S.stripTrackingParams(location.href),
            markdown: toMarkdown(html, { stripLinks: stripLinks }),
            html: html,
            mode: 'picker', hasSelection: false
          };
          // Popup closes when the page is clicked; hand result to background.
          try { chrome.runtime.sendMessage({ type: 'clip-picked', result: result }); } catch (err) {}
          done(result);
        });
      }
      function key(e) {
        if (e.key === 'Escape') return done(null);
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          widen++;
          paint(currentTarget());
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (widen > 0) widen--;
          paint(currentTarget());
        }
      }
      document.addEventListener('mousemove', move, true);
      document.addEventListener('click', click, true);
      document.addEventListener('keydown', key, true);
    });
  };
})();
