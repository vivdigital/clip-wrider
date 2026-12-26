// Clip Wrider background — context menus + shortcut. No network, no tabs permission.
'use strict';
importScripts('shared.js');
const S = self.ClipWriderShared;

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
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (m) => window.__clipWriderExtract(m),
    args: [mode]
  });
  if (!result || !result.markdown) return;
  const { settings = {}, history = [] } = await chrome.storage.local.get(['settings', 'history']);
  let body = result.markdown;
  if (settings.stripImages) body = S.stripImages(body);
  if (settings.stripLinks) body = S.stripLinks(body);
  const meta = { title: result.title, url: result.url, clippedAt: new Date().toISOString() };
  const output = S.assemble(meta, S.cleanMarkdown(body), {
    promptPreset: settings.promptPreset, customPrompt: settings.customPrompt,
    metadata: settings.metadata !== false, frontmatter: false
  });
  // Clipboard write inside the page (service worker has no clipboard).
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (text) => navigator.clipboard.writeText(text),
    args: [output]
  });
  history.unshift({ title: meta.title, url: meta.url, at: meta.clippedAt, snippet: output.slice(0, 200), markdown: output });
  await chrome.storage.local.set({ history: history.slice(0, 10) });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'clip-picked' && sender.tab) {
    (async () => {
      const result = msg.result;
      const { settings = {}, history = [] } = await chrome.storage.local.get(['settings', 'history']);
      let body = result.markdown;
      if (settings.stripImages) body = S.stripImages(body);
      if (settings.stripLinks) body = S.stripLinks(body);
      const meta = { title: result.title, url: result.url, clippedAt: new Date().toISOString() };
      const output = S.assemble(meta, S.cleanMarkdown(body), {
        promptPreset: settings.promptPreset, customPrompt: settings.customPrompt,
        metadata: settings.metadata !== false, frontmatter: false
      });
      await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id },
        func: (text) => navigator.clipboard.writeText(text),
        args: [output]
      });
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
