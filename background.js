// Clip Wrider background — context menus + shortcut. No network, no tabs permission.
'use strict';
importScripts('shared.js');
const S = self.ClipWriderShared;

let copyChain = Promise.resolve();
async function copyViaOffscreen(text) {
  const run = copyChain.then(() => copyViaOffscreenNow(text), () => copyViaOffscreenNow(text));
  copyChain = run.catch(() => {});
  return run;
}
async function copyViaOffscreenNow(text) {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['CLIPBOARD'],
      justification: 'Copy clipped Markdown when the page cannot write to the clipboard.'
    });
  }
  try {
    const res = await chrome.runtime.sendMessage({ type: 'clip-offscreen-copy', target: 'offscreen', text: text });
    if (!res || !res.ok) throw new Error((res && res.error) || 'copy failed');
  } finally {
    try { await chrome.offscreen.closeDocument(); } catch (e) { /* already closed */ }
  }
}
async function showCopyBadge(ok) {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: ok ? '#9e1b22' : '#87161c' });
    await chrome.action.setBadgeText({ text: ok ? 'OK' : '!' });
    setTimeout(() => { chrome.action.setBadgeText({ text: '' }).catch(() => {}); }, 4000);
  } catch (e) { /* badge is best-effort */ }
}
async function renderBody(tabId, result, settings) {
  let body = result.markdown;
  if (settings.stripLinks && result.html && tabId != null) {
    try {
      const [{ result: rendered }] = await chrome.scripting.executeScript({
        target: { tabId },
        func: (html, opts) => window.__clipWriderToMarkdown(html, opts),
        args: [result.html, { stripLinks: true }]
      });
      if (typeof rendered === 'string') body = rendered;
    } catch (e) { /* keep extracted markdown */ }
  }
  if (settings.stripImages) body = S.stripImages(body);
  return body;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'clip-page', title: 'Clip page as Markdown', contexts: ['page'] });
  chrome.contextMenus.create({ id: 'clip-selection', title: 'Clip selection as Markdown', contexts: ['selection'] });
});

async function clipTab(tab, mode) {
  if (!tab || (tab.url && !/^https?:/.test(tab.url))) return;
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['vendor/readability.js', 'vendor/turndown.js', 'vendor/turndown-plugin-gfm.js', 'shared.js', 'extract.js']
  });
  const { settings = {}, history = [] } = await chrome.storage.local.get(['settings', 'history']);
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (m, opts) => window.__clipWriderExtract(m, opts),
    args: [mode, { stripLinks: !!settings.stripLinks }]
  });
  if (!result || !result.markdown) return;
  const body = await renderBody(tab.id, result, settings);
  const meta = { title: result.title, url: result.url, clippedAt: new Date().toISOString() };
  const output = S.assemble(meta, S.cleanMarkdown(body), {
    promptPreset: settings.promptPreset, customPrompt: settings.customPrompt,
    metadata: settings.metadata !== false, frontmatter: false
  });
  let copied = false;
  try {
    await copyViaOffscreen(output);
    copied = true;
  } catch (e) {
    copied = false;
  }
  await showCopyBadge(copied);
  history.unshift({ title: meta.title, url: meta.url, at: meta.clippedAt, snippet: output.slice(0, 200), markdown: output });
  await chrome.storage.local.set({ history: history.slice(0, 10) });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'clip-picked' && sender.tab) {
    (async () => {
      const result = msg.result;
      const { settings = {}, history = [] } = await chrome.storage.local.get(['settings', 'history']);
      const body = await renderBody(sender.tab.id, result, settings);
      const meta = { title: result.title, url: result.url, clippedAt: new Date().toISOString() };
      const output = S.assemble(meta, S.cleanMarkdown(body), {
        promptPreset: settings.promptPreset, customPrompt: settings.customPrompt,
        metadata: settings.metadata !== false, frontmatter: false
      });
      let copied = false;
      try {
        await copyViaOffscreen(output);
        copied = true;
      } catch (e) {
        copied = false;
      }
      await showCopyBadge(copied);
      history.unshift({ title: meta.title, url: meta.url, at: meta.clippedAt, snippet: output.slice(0, 200), markdown: output });
      await chrome.storage.local.set({ history: history.slice(0, 10) });
    })().catch(() => {});
  }
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  clipTab(tab, info.menuItemId === 'clip-selection' ? 'selection' : 'article').catch(() => {});
});
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'clip-markdown') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  clipTab(tab, 'article').catch(() => {});
});
