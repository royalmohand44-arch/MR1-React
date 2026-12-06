/* MR1 — المحتوى داخل الصفحة: يركّب اللوحة ويستقبل الأوامر من الـ popup/badge */
(() => {
  if (globalThis.__mr1Loaded) return;
  globalThis.__mr1Loaded = true;

  const isTopFrame = window.top === window;
  // بعض المنصات بتحط الدرس جوه iframe — بنشتغل فيه بس لو فيه محتوى فعلي
  const frameHasContent = () =>
    !!document.querySelector(
      'textarea, [contenteditable="true"], input[type="text"], input[type="radio"], input[type="checkbox"], .monaco-editor, .CodeMirror, .cm-content'
    );
  if (!isTopFrame && !frameHasContent()) return;

  const boot = async () => {
    let settings = await MR1.loadSettings();
    if (!settings.enabled) return;

    const { profile } = await MR1.profileFor(location.href);
    MR1.panel.profile = profile;
    await MR1.panel.init({ profile, settings });

    // لو الرابط اتغيّر (SPA) نغيّر الملف المناسب
    let lastUrl = location.href;
    setInterval(async () => {
      if (location.href === lastUrl) return;
      lastUrl = location.href;
      const picked = await MR1.profileFor(location.href);
      MR1.panel.profile = picked.profile;
      MR1.panel.renderMeta();
      if (MR1.panel.opened) MR1.panel.capture(false);
    }, 1200);
  };

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.type) return;
    switch (msg.type) {
      case 'mr1:toggle':
        MR1.panel.toggle();
        sendResponse({ ok: true, open: MR1.panel.opened });
        break;
      case 'mr1:open':
        MR1.panel.open();
        sendResponse({ ok: true });
        break;
      case 'mr1:close':
        MR1.panel.close();
        sendResponse({ ok: true });
        break;
      case 'mr1:capture':
        MR1.panel.capture(true).then((res) => sendResponse({ ok: true, question: res && res.question ? res.question.text : '' }));
        return true;
      case 'mr1:enabled':
        MR1.saveSettings({ enabled: !!msg.value }).then(() => {
          if (!msg.value) {
            if (MR1.panel.host) MR1.panel.host.style.display = 'none';
            if (MR1.panel.bubble) MR1.panel.bubble.style.display = 'none';
          } else {
            boot();
          }
          sendResponse({ ok: true });
        });
        return true;
      case 'mr1:status':
        sendResponse({
          ok: true,
          host: location.hostname,
          profile: MR1.panel.profile ? MR1.panel.profile.name : null,
          hasQuestion: !!(MR1.panel.question && MR1.panel.question.text),
          open: MR1.panel.opened,
        });
        break;
      default:
        break;
    }
  });

  // أمر من اختصارات الكيبورد في الـ manifest
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'mr1:command' && msg.command === 'toggle-panel') MR1.panel.toggle();
  });

  /* ---------- جسر المزامنة مع لوحة التحكم (نفس الصفحة) ---------- */
  window.addEventListener('message', async (event) => {
    if (!isTopFrame) return;
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== 'mr1-dashboard') return;

    const reply = (ok, extra) => {
      try {
        window.postMessage({ type: 'MR1_DASHBOARD_RESULT', token: data.token, ok, ...(extra || {}) }, event.origin || '*');
      } catch (err) {
        /* ignore */
      }
    };

    if (data.type === 'MR1_DASHBOARD_PING') {
      reply(true, { count: 0 });
      return;
    }

    if (data.type === 'MR1_DASHBOARD_PULL') {
      try {
        const stored = await chrome.storage.local.get(MR1.KEYS.history);
        const history = Array.isArray(stored[MR1.KEYS.history]) ? stored[MR1.KEYS.history] : [];
        reply(true, { count: history.length, history: history.slice(0, 300) });
      } catch (err) {
        reply(false, { reason: 'read-failed' });
      }
      return;
    }

    if (data.type !== 'MR1_DASHBOARD_SYNC') return;

    try {
      const stored = await chrome.storage.local.get('mr1_sync_origins');
      const origins = Array.isArray(stored.mr1_sync_origins) ? stored.mr1_sync_origins : [];
      let approved = origins.includes(event.origin);
      if (!approved) {
        approved = window.confirm(
          `لوحة تحكم MR1 عايزة تزامن ملفات المواقع والإعدادات مع الإضافة.\n\nالمصدر: ${event.origin}\n\nموافق؟ (هيتسأل مرة واحدة بس لكل موقع)`
        );
      }
      if (!approved) {
        reply(false, { reason: 'denied' });
        return;
      }
      if (!origins.includes(event.origin)) {
        await chrome.storage.local.set({ mr1_sync_origins: [...origins, event.origin] });
      }

      const payload = data.payload || {};
      const profiles = Array.isArray(payload.profiles) ? payload.profiles : [];
      const valid = profiles.filter(
        (p) => p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.questionSelectors)
      );
      await chrome.storage.local.set({ [MR1.KEYS.profiles]: valid });
      if (payload.settings) await MR1.saveSettings(payload.settings);

      MR1.panel.settings = await MR1.loadSettings();
      const picked = await MR1.profileFor(location.href);
      MR1.panel.profile = picked.profile;
      MR1.panel.renderMeta();
      MR1.panel.renderSettings();
      MR1.panel.log(`اتزامن ${valid.length} ملف موقع من لوحة التحكم`, 'ok');

      reply(true, { count: valid.length });
    } catch (err) {
      reply(false, { reason: String(err && err.message ? err.message : err) });
    }
  });

  boot().catch((err) => console.warn('[MR1] init failed', err));
})();
