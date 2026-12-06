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

/* ---------- شرح بالذكاء الاصطناعي (Gemini) بمفتاح المستخدم ---------- */
const DEFAULT_MODEL = 'gemini-2.0-flash';

async function explainWithGemini(prompt) {
  const { [KEYS.settings]: settings = {} } = await chrome.storage.local.get(KEYS.settings);
  const ai = settings.ai || {};
  const key = String(ai.apiKey || '').trim();
  if (!key) return { ok: false, reason: 'no-key' };
  const model = String(ai.model || DEFAULT_MODEL).trim();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, reason: (data && data.error && data.error.message) || `HTTP ${res.status}` };
  }
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const text = parts.map((p) => p.text || '').join('').trim();
  return text ? { ok: true, text } : { ok: false, reason: 'رد فاضي من الموديل' };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'mr1:ai-explain') return undefined;
  explainWithGemini(String(msg.prompt || ''))
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, reason: String((err && err.message) || err) }));
  return true;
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
