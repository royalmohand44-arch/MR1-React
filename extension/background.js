/* MR1 — service worker: تهيئة التخزين، سجل العمليات، واختصار الكيبورد */
const KEYS = { settings: 'mr1_settings', profiles: 'mr1_profiles', history: 'mr1_history' };

const DEFAULT_SETTINGS = {
  enabled: true,
  showBubble: true,
  stepDelay: 420,
  confirmSubmit: true,
  autoCaptureNext: true,
  copyQuestion: true,
  dryRun: false,
  dashboardUrl: '',
  ai: { provider: 'gemini', apiKey: '', model: 'gemini-2.0-flash' },
};

const HISTORY_LIMIT = 300;

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get([KEYS.settings, KEYS.profiles, KEYS.history]);
  const patch = {};
  if (!cur[KEYS.settings]) patch[KEYS.settings] = DEFAULT_SETTINGS;
  if (!Array.isArray(cur[KEYS.profiles])) patch[KEYS.profiles] = [];
  if (!Array.isArray(cur[KEYS.history])) patch[KEYS.history] = [];
  if (Object.keys(patch).length) await chrome.storage.local.set(patch);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'mr1:history-add' && msg.entry) {
    (async () => {
      const { [KEYS.history]: history = [] } = await chrome.storage.local.get(KEYS.history);
      const next = [msg.entry, ...history].slice(0, HISTORY_LIMIT);
      await chrome.storage.local.set({ [KEYS.history]: next });
      sendResponse({ ok: true, count: next.length });
    })();
    return true;
  }

  if (msg.type === 'mr1:get-history') {
    (async () => {
      const { [KEYS.history]: history = [] } = await chrome.storage.local.get(KEYS.history);
      sendResponse({ ok: true, history });
    })();
    return true;
  }

  if (msg.type === 'mr1:clear-history') {
    chrome.storage.local.set({ [KEYS.history]: [] }).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'mr1:import-profiles' && Array.isArray(msg.profiles)) {
    chrome.storage.local.set({ [KEYS.profiles]: msg.profiles }).then(() => sendResponse({ ok: true, count: msg.profiles.length }));
    return true;
  }

  return undefined;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-panel') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'mr1:command', command });
  } catch (err) {
    // التبويب مش عليه content script (صفحة داخلية مثلاً) — نجرب نحقن
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['lib/core.js', 'lib/profiles.js', 'lib/extract.js', 'lib/fill.js', 'lib/click.js', 'lib/runner.js', 'lib/panel.js', 'content.js'],
      });
    } catch (e) {
      /* مش مسموح على الصفحات الداخلية */
    }
  }
});
