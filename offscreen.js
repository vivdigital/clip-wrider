// Offscreen clipboard writer. Extension pages are secure contexts, so this works
// even when the clipped page is plain http and has no navigator.clipboard.
'use strict';
function copyWithTextarea(text) {
  const ta = document.getElementById('clip');
  ta.value = text;
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  if (!document.execCommand('copy')) throw new Error('copy failed');
}
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'clip-offscreen-copy' || msg.target !== 'offscreen') return;
  (async () => {
    try {
      const text = String(msg.text || '');
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('no clipboard api');
        await navigator.clipboard.writeText(text);
      } catch (e) {
        copyWithTextarea(text);
      }
      sendResponse({ ok: true });
    } catch (e) {
      sendResponse({ ok: false, error: String(e && e.message ? e.message : e) });
    }
  })();
  return true;
});
