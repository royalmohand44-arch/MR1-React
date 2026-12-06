/* MR1 — popup */
const DEFAULT_SETTINGS = {
  enabled: true,
  showBubble: true,
  stepDelay: 420,
  confirmSubmit: true,
  autoCaptureNext: true,
  copyQuestion: true,
  dryRun: false,
  dashboardUrl: '',
};

const KEYS = { settings: 'mr1_settings', profiles: 'mr1_profiles', history: 'mr1_history' };

// نسخة مختصرة من الملفات المدمجة — للعرض في الـ popup بس
const BUILTIN = [
  { id: 'google-forms', name: 'Google Forms', urlPattern: 'docs.google.com/forms/*' },
  { id: 'microsoft-forms', name: 'Microsoft Forms', urlPattern: 'forms.office.com/*' },
  { id: 'sololearn', name: 'Sololearn', urlPattern: 'sololearn.com/*' },
  { id: 'generic', name: 'عام — أي موقع', urlPattern: '*' },
];

const el = (id) => document.getElementById(id);

const globToRegex = (pattern) => {
  const p = String(pattern || '').trim();
  if (!p || p === '*') return /.*/i;
  const escaped = p.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  // النجمة = أي حاجة (بما فيها /) — نمط زي example.com/quiz* لازم يطابق /quiz/3
  const body = escaped.replace(/\*+/g, '.*');
  return new RegExp(`^${body}$`, 'i');
};

const urlMatches = (pattern, url) => {
  const p = String(pattern || '').trim();
  if (!p || p === '*') return true;
  const re = globToRegex(p.replace(/^https?:\/\//i, '').replace(/\/$/, ''));
  const full = String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  return re.test(full) || re.test(full.replace(/\/.*$/, ''));
};

const pickProfile = (profiles, url) =>
  profiles.find((p) => p && p.urlPattern && p.urlPattern !== '*' && urlMatches(p.urlPattern, url)) ||
  profiles.find((p) => p.id === 'generic') ||
  { name: 'عام', id: 'generic' };

const renderStats = (history) => {
  const box = el('stats');
  if (!history.length) {
    box.textContent = 'مفيش عمليات لسه — افتح اللوحة وابدأ.';
    return;
  }
  const today = new Date().toDateString();
  const todayCount = history.filter((h) => new Date(h.ts).toDateString() === today).length;
  const okCount = history.filter((h) => h.status === 'filled').length;
  const last = history[0];
  const when = new Date(last.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  box.innerHTML = '';
  [['إجمالي التعبئات', String(okCount)], ['النهاردة', String(todayCount)], ['آخر عملية', `${when} · ${last.site || ''}`]].forEach(
    ([k, v]) => {
      const row = document.createElement('div');
      row.textContent = `${k}: ${v}`;
      box.appendChild(row);
    }
  );
};

(async () => {
  const [{ [KEYS.settings]: rawSettings = {} }, { [KEYS.profiles]: storedProfiles = [] }, { [KEYS.history]: history = [] }, tabs] =
    await Promise.all([
      chrome.storage.local.get(KEYS.settings),
      chrome.storage.local.get(KEYS.profiles),
      chrome.storage.local.get(KEYS.history),
      chrome.tabs.query({ active: true, currentWindow: true }),
    ]);

  const settings = { ...DEFAULT_SETTINGS, ...rawSettings };
  const tab = tabs && tabs[0];
  const url = (tab && tab.url) || '';
  const profiles = Array.isArray(storedProfiles) ? storedProfiles : [];

  el('version').textContent = `v${chrome.runtime.getManifest().version}`;
  el('host').textContent = (() => {
    try {
      return new URL(url).hostname || 'صفحة داخلية';
    } catch (err) {
      return 'صفحة داخلية';
    }
  })();
  el('profile').textContent = pickProfile([...profiles, ...BUILTIN], url).name;
  el('enabled').checked = !!settings.enabled;
  el('bubble').checked = !!settings.showBubble;

  const { mr1_ui: ui = {} } = await chrome.storage.local.get('mr1_ui');
  const hostname = (() => {
    try {
      return new URL(url).hostname;
    } catch (err) {
      return '';
    }
  })();
  el('autoOpen').checked = Array.isArray(ui.openOn) && ui.openOn.includes(hostname);
  el('dot').className = 'dot ' + (settings.enabled ? 'ok' : '');
  renderStats(history);

  // زر اللوحة
  el('openPanel').addEventListener('click', async () => {
    if (!tab || !tab.id) return;
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'mr1:toggle' });
    } catch (err) {
      el('openPanel').textContent = 'الصفحة دي مش مدعومة (صفحة داخلية)';
    }
    window.close();
  });

  // لوحة التحكم
  el('dashboard').addEventListener('click', () => {
    const target = settings.dashboardUrl;
    if (target) {
      chrome.tabs.create({ url: target });
      window.close();
    } else {
      el('dashSetup').classList.remove('hidden');
      el('dashUrl').focus();
    }
  });

  el('saveDash').addEventListener('click', async () => {
    const value = el('dashUrl').value.trim();
    if (!/^https?:\/\//i.test(value)) {
      el('dashUrl').style.borderColor = '#ef4444';
      return;
    }
    await chrome.storage.local.set({ [KEYS.settings]: { ...settings, dashboardUrl: value } });
    chrome.tabs.create({ url: value });
    window.close();
  });

  el('enabled').addEventListener('change', async (e) => {
    const value = e.target.checked;
    await chrome.storage.local.set({ [KEYS.settings]: { ...settings, enabled: value } });
    el('dot').className = 'dot ' + (value ? 'ok' : '');
    if (tab && tab.id) {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'mr1:enabled', value });
      } catch (err) {
        /* ignore */
      }
    }
  });

  // استيراد/تصدير ملفات المواقع
  el('importProfiles').addEventListener('click', () => el('profileFile').click());

  el('profileFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.profiles) ? parsed.profiles : [];
      const valid = list.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string');
      if (!valid.length) {
        el('importProfiles').textContent = 'الملف فاضي!';
        return;
      }
      await chrome.storage.local.set({ [KEYS.profiles]: valid });
      el('importProfiles').textContent = `اتضاف ${valid.length} ✔`;
      setTimeout(() => (el('importProfiles').textContent = 'استيراد JSON'), 2500);
      if (tab && tab.id) chrome.tabs.reload(tab.id);
    } catch (err) {
      el('importProfiles').textContent = 'ملف غير صالح';
    }
  });

  el('exportProfiles').addEventListener('click', async () => {
    const { [KEYS.profiles]: list = [] } = await chrome.storage.local.get(KEYS.profiles);
    const blob = new Blob([JSON.stringify({ app: 'MR1', version: 1, profiles: list }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'mr1-profiles.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  });

  el('autoOpen').addEventListener('change', async (e) => {
    if (!hostname) return;
    const { mr1_ui: current = {} } = await chrome.storage.local.get('mr1_ui');
    const list = new Set(Array.isArray(current.openOn) ? current.openOn : []);
    if (e.target.checked) list.add(hostname);
    else list.delete(hostname);
    await chrome.storage.local.set({ mr1_ui: { ...current, openOn: [...list] } });
    if (tab && tab.id) chrome.tabs.reload(tab.id);
  });

  el('bubble').addEventListener('change', async (e) => {
    const value = e.target.checked;
    await chrome.storage.local.set({ [KEYS.settings]: { ...settings, showBubble: value } });
    if (tab && tab.id) {
      chrome.tabs.reload(tab.id);
    }
  });
})();
