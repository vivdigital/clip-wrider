// Clip Wrider popup
'use strict';
const S = window.ClipWriderShared;
const $ = (id) => document.getElementById(id);
let mode = 'article';
let lastClip = null; // {meta, body}

const DEFAULTS = { promptPreset: 'none', customPrompt: '', metadata: true, frontmatter: false, stripLinks: false, stripImages: false };

async function loadSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  const s = { ...DEFAULTS, ...(settings || {}) };
  $('promptPreset').value = s.promptPreset;
  $('customPrompt').value = s.customPrompt;
  $('customPrompt').hidden = s.promptPreset !== 'custom';
  $('optMetadata').checked = s.metadata;
  $('optFrontmatter').checked = s.frontmatter;
  $('optStripLinks').checked = s.stripLinks;
  $('optStripImages').checked = s.stripImages;
  return s;
}
function currentSettings() {
  return {
    promptPreset: $('promptPreset').value, customPrompt: $('customPrompt').value,
    metadata: $('optMetadata').checked, frontmatter: $('optFrontmatter').checked,
    stripLinks: $('optStripLinks').checked, stripImages: $('optStripImages').checked
  };
}
async function saveSettings() { await chrome.storage.local.set({ settings: currentSettings() }); }

function setStatus(text, cls) { const el = $('status'); el.textContent = text; el.className = 'status ' + (cls || ''); }

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}
function isRestricted(tab) {
  return !tab || (tab.url && !/^https?:/.test(tab.url)); // url may be hidden without tabs permission; injection failure is caught
}
async function inject(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['vendor/readability.js', 'vendor/turndown.js', 'vendor/turndown-plugin-gfm.js', 'shared.js', 'extract.js']
  });
}
async function runExtract(tab, m) {
  await inject(tab.id);
  if (m === 'picker') {
    // Start picker, then close popup so user can click the page.
    // Result goes to background via runtime message (copy + history there).
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.__clipWriderPick()
    }).catch(() => {});
    setStatus('Click an area on the page to clip it…');
    setTimeout(() => window.close(), 350);
    return null;
  }
  const settings = currentSettings();
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (mm, opts) => window.__clipWriderExtract(mm, opts),
    args: [m, { stripLinks: !!settings.stripLinks }]
  });
  return result;
}
async function markdownFor(tabId, clip, settings) {
  if (!settings.stripLinks || !clip.html) return clip.markdown;
  await inject(tabId);
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (html, opts) => window.__clipWriderToMarkdown(html, opts),
    args: [clip.html, { stripLinks: true }]
  });
  return result;
}
function buildOutput(clip, settings, forDownload, bodyOverride) {
  let body = bodyOverride != null ? bodyOverride : clip.markdown;
  if (settings.stripImages) body = S.stripImages(body);
  body = S.cleanMarkdown(body);
  return S.assemble(clip.meta, body, {
    promptPreset: settings.promptPreset, customPrompt: settings.customPrompt,
    metadata: settings.metadata && !forDownload,
    frontmatter: forDownload ? settings.frontmatter : false
  });
}
async function saveHistory(clip, output) {
  const { history = [] } = await chrome.storage.local.get('history');
  history.unshift({
    title: clip.meta.title, url: clip.meta.url, at: clip.meta.clippedAt,
    snippet: output.slice(0, 200), markdown: output
  });
  await chrome.storage.local.set({ history: history.slice(0, 10) });
}
async function doClip(downloadOnly) {
  const scanner = $('scanner');
  try {
    const tab = await activeTab();
    if (isRestricted(tab)) { setStatus("Can't clip this page (browser/internal page).", 'err'); return; }
    scanner.classList.add('busy');
    setStatus('Extracting…');
    const result = await runExtract(tab, mode);
    if (!result || !result.markdown) { if (mode !== 'picker') setStatus('Nothing readable found on this page.', 'err'); return; }
    const clip = {
      meta: { title: result.title, url: result.url, clippedAt: new Date().toISOString() },
      markdown: result.markdown,
      html: result.html || ''
    };
    lastClip = clip;
    const settings = currentSettings();
    const body = await markdownFor(tab.id, clip, settings);
    if (downloadOnly) { download(clip, buildOutput(clip, settings, true, body)); }
    else {
      const output = buildOutput(clip, settings, false, body);
      await navigator.clipboard.writeText(output);
      await saveHistory(clip, output);
      const st = S.stats(output);
      setStatus('Copied · ' + st.words.toLocaleString() + ' words · ~' + st.tokens.toLocaleString() + ' tokens', 'ok');
    }
  } catch (e) {
    setStatus('Clip failed: ' + (e && e.message ? e.message : e), 'err');
  } finally { scanner.classList.remove('busy'); }
}
function download(clip, text) {
  const blob = new Blob([text], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = S.slugify(clip.meta.title) + '.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  setStatus('Downloaded ' + a.download, 'ok');
}
async function renderHistory() {
  const { history = [] } = await chrome.storage.local.get('history');
  const ul = $('historyList');
  ul.innerHTML = '';
  if (!history.length) { ul.innerHTML = '<li class="m">No clips yet.</li>'; return; }
  history.forEach((h) => {
    const li = document.createElement('li');
    const t = document.createElement('div'); t.className = 't'; t.textContent = h.title || 'Untitled';
    const m = document.createElement('div'); m.className = 'm';
    m.textContent = new Date(h.at).toLocaleString() + ' · ' + h.url;
    const acts = document.createElement('div'); acts.className = 'acts';
    const copy = document.createElement('button'); copy.textContent = 'Re-copy';
    copy.onclick = async () => { await navigator.clipboard.writeText(h.markdown); setStatus('Re-copied · ' + S.formatStats(S.stats(h.markdown)), 'ok'); };
    const dl = document.createElement('button'); dl.textContent = 'Download';
    dl.onclick = () => download({ meta: { title: h.title } }, h.markdown);
    acts.append(copy, dl);
    li.append(t, m, acts);
    ul.appendChild(li);
  });
}

document.querySelectorAll('.mode').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.mode').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    mode = b.dataset.mode;
    lastClip = null;
    $('clipBtn').textContent = mode === 'picker' ? 'Pick area to clip' : 'Copy as Markdown';
  };
});
$('clipBtn').onclick = () => doClip(false);
$('downloadBtn').onclick = async () => {
  if (lastClip) {
    const settings = currentSettings();
    const tab = await activeTab();
    const body = tab ? await markdownFor(tab.id, lastClip, settings) : lastClip.markdown;
    download(lastClip, buildOutput(lastClip, settings, true, body));
  } else await doClip(true);
};
$('historyBtn').onclick = async () => {
  const h = $('history');
  h.hidden = !h.hidden;
  if (!h.hidden) await renderHistory();
};
$('clearHistory').onclick = async () => { await chrome.storage.local.set({ history: [] }); await renderHistory(); };
['promptPreset', 'customPrompt', 'optMetadata', 'optFrontmatter', 'optStripLinks', 'optStripImages'].forEach((id) => {
  $(id).addEventListener('change', async () => {
    $('customPrompt').hidden = $('promptPreset').value !== 'custom';
    await saveSettings();
  });
});
(async () => {
  await loadSettings();
  try {
    const tab = await activeTab();
    if (isRestricted(tab)) { setStatus("Can't clip this page (browser/internal page).", 'err'); return; }
    await inject(tab.id);
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, func: () => window.__clipWriderHasSelection()
    });
    if (result) {
      document.querySelector('[data-mode="selection"]').click();
      setStatus('Selection detected — ready to clip it.');
    }
  } catch (e) { /* restricted page; status set on clip attempt */ }
  // Gentle review invitation: counts this open as one genuine use and shows
  // the prompt only after 3+ days and 5+ uses (never again once dismissed or rated).
  if (typeof WriderReviewPrompt !== "undefined") {
    WriderReviewPrompt.maybeShow({ extensionName: "Clip Wrider", requireStoreInstall: true }).catch(() => {});
  }
})();
