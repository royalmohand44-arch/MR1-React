/* MR1 — core: التخزين، الإعدادات، وأدوات مساعدة تُستخدم في كل الملفات.
   كل الملفات بتشترك في نفس الـ isolated world فبتستخدم globalThis.MR1. */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.VERSION = '1.5.0';

MR1.KEYS = {
  settings: 'mr1_settings',
  profiles: 'mr1_profiles',
  history: 'mr1_history',
  ui: 'mr1_ui',
};

MR1.DEFAULT_SETTINGS = {
  enabled: true,
  showBubble: true,
  stepDelay: 420,
  confirmSubmit: true,
  autoCaptureNext: true,
  copyQuestion: true,
  clipboardWatch: true,
  autoRunClipboard: false,
  dryRun: false,
  dashboardUrl: '',
  ai: { provider: 'gemini', apiKey: '', model: 'gemini-2.0-flash' },
};

MR1.DEFAULT_PROFILES = [
  {
    id: 'generic',
    name: 'عام — أي موقع',
    urlPattern: '*',
    builtIn: true,
    questionSelectors: [
      '[data-question]',
      '[class*="question"]',
      '[class*="Question"]',
      '[class*="prompt"]',
      '[class*="quiz"] h1, [class*="quiz"] h2, [class*="quiz"] h3, [class*="quiz"] p',
      'main h1, main h2, main h3',
      'article p, main p',
    ],
    answerInputSelectors: [
      'textarea',
      '[contenteditable="true"]',
      'input[type="text"]',
      '[class*="editor"] textarea',
      '.monaco-editor',
      '.CodeMirror',
    ],
    optionSelectors: [
      'input[type="radio"]',
      'input[type="checkbox"]',
      '[role="radio"]',
      '[role="checkbox"]',
    ],
    nextButtonSelectors: [],
    submitButtonSelectors: [],
    nextTexts: ['التالي', 'التالى', 'متابعة', 'استمرار', 'next', 'continue', 'skip', 'تخطي', 'تخطى', '次へ', 'つぎへ', 'すすむ'],
    submitTexts: ['إرسال', 'ارسال', 'تسليم', 'إنهاء', 'انهاء', 'تأكيد', 'submit', 'finish', 'done', 'check', 'تحقق', 'تسليم الإجابات', '送信', '提出', '回答する'],
    codeMode: 'auto',
    optionLetters: 'ABCDEFGH',
  },
  {
    id: 'google-forms',
    name: 'Google Forms',
    urlPattern: 'docs.google.com/forms/*',
    questionSelectors: ['[role="heading"]', '.M7eMe', '.exportItemTitle', 'div[jsname="r4nke"]'],
    answerInputSelectors: ['input[type="text"]', 'textarea'],
    optionSelectors: ['div[role="radio"]', 'div[role="checkbox"]', 'label'],
    nextButtonSelectors: ['div[role="button"][jsname="OC0Iqe"]', 'div[role="button"][jsname="M2UYVd"]'],
    submitButtonSelectors: ['div[role="button"][jsname="M2UYVd"]'],
    nextTexts: ['التالي', 'next', 'متابعة'],
    submitTexts: ['إرسال', 'submit'],
    codeMode: 'text',
    optionLetters: 'ABCDEFGH',
  },
  {
    id: 'microsoft-forms',
    name: 'Microsoft Forms',
    urlPattern: 'forms.office.com/*',
    questionSelectors: ['[data-automation-id="questionTitle"]', '.question-title-box', '[class*="questionTitle"]'],
    answerInputSelectors: ['input[type="text"]', 'textarea'],
    optionSelectors: ['[role="radio"]', '[role="checkbox"]', 'label'],
    nextButtonSelectors: ['button[data-automation-id="nextButton"]'],
    submitButtonSelectors: ['button[data-automation-id="submitButton"]'],
    nextTexts: ['التالي', 'next'],
    submitTexts: ['إرسال', 'submit'],
    codeMode: 'text',
    optionLetters: 'ABCDEFGH',
  },
  {
    id: 'qureo',
    name: 'QUREO — me-portal',
    urlPattern: 'me-portal.qureo.education/*',
    questionSelectors: [
      '[class*="question"]',
      '[class*="Question"]',
      '[class*="problem"]',
      '[class*="Problem"]',
      '[class*="statement"]',
      '[class*="mission"]',
      '[class*="task"]',
      '[class*="lesson"] h1, [class*="lesson"] h2, [class*="lesson"] h3, [class*="lesson"] p',
      'main h1, main h2, main h3, main p',
    ],
    answerInputSelectors: [
      '.monaco-editor',
      '.CodeMirror',
      '.cm-content[contenteditable="true"]',
      'textarea',
      '[class*="blank"] input',
      '[class*="code"] input[type="text"]',
      'input[type="text"]',
      '[contenteditable="true"]',
    ],
    optionSelectors: ['input[type="radio"]', 'input[type="checkbox"]', '[role="radio"]', '[role="checkbox"]', 'label'],
    nextButtonSelectors: ['button[class*="next"]', '[class*="next"] button', '[class*="Next"]'],
    submitButtonSelectors: ['button[type="submit"]', 'button[class*="submit"]', '[class*="submit"] button', '[class*="answer"] button'],
    nextTexts: ['次へ', 'つぎへ', 'つぎの問題', '次の問題', 'すすむ', 'もどる', 'Next', 'Continue', 'التالي', 'next', 'متابعة'],
    submitTexts: ['送信', '提出', '回答する', '回答', '決定', 'かくてい', 'こたえあわせ', '答え合わせ', 'Check', 'Submit', 'Send', 'إرسال', 'تسليم', 'تحقق', 'تأكيد'],
    codeMode: 'auto',
    optionLetters: 'ABCDEFGH',
  },
  {
    id: 'sololearn',
    name: 'Sololearn',
    urlPattern: 'sololearn.com/*',
    questionSelectors: ['[class*="quizQuestion"]', '[class*="question"]', '.challenge-question', 'h1'],
    answerInputSelectors: ['textarea', '[contenteditable="true"]', 'input[type="text"]', '.CodeMirror'],
    optionSelectors: ['[class*="answer"]', '[class*="option"]', 'label'],
    nextButtonSelectors: ['button[class*="next"]', 'button[class*="continue"]'],
    submitButtonSelectors: ['button[class*="submit"]', 'button[class*="check"]'],
    nextTexts: ['التالي', 'next', 'continue'],
    submitTexts: ['submit', 'check', 'تسليم'],
    codeMode: 'auto',
    optionLetters: 'ABCDEFGH',
  },
];

MR1.get = (keys) => new Promise((resolve) => chrome.storage.local.get(keys, resolve));
MR1.set = (obj) => new Promise((resolve) => chrome.storage.local.set(obj, resolve));

MR1.loadSettings = async () => {
  const raw = (await MR1.get(MR1.KEYS.settings))[MR1.KEYS.settings] || {};
  return {
    ...MR1.DEFAULT_SETTINGS,
    ...raw,
    ai: { ...MR1.DEFAULT_SETTINGS.ai, ...(raw.ai || {}) },
  };
};

MR1.saveSettings = async (patch) => {
  const cur = await MR1.loadSettings();
  const next = {
    ...cur,
    ...patch,
    ai: { ...cur.ai, ...(patch && patch.ai ? patch.ai : {}) },
  };
  await MR1.set({ [MR1.KEYS.settings]: next });
  return next;
};

MR1.loadProfiles = async () => {
  const stored = (await MR1.get(MR1.KEYS.profiles))[MR1.KEYS.profiles];
  const custom = Array.isArray(stored) ? stored : [];
  // الملفات المدمجة بتتحدّث مع كل إصدار، والمخصّصة بتفضل زي ما هي.
  // المخصّصة الأول: لو عدّلت ملف موقع، تعديلك يكسب على المدمج
  return [...custom.filter((p) => p && p.id && !MR1.DEFAULT_PROFILES.some((d) => d.id === p.id)), ...MR1.DEFAULT_PROFILES];
};

MR1.loadCustomProfiles = async () => {
  const stored = (await MR1.get(MR1.KEYS.profiles))[MR1.KEYS.profiles];
  return Array.isArray(stored) ? stored.filter((p) => p && p.id) : [];
};

MR1.saveCustomProfiles = (list) => MR1.set({ [MR1.KEYS.profiles]: list });

/** يحفظ ملف موقع (إضافة أو تحديث) ويرجّعه */
MR1.persistSiteProfile = async (profile) => {
  const custom = await MR1.loadCustomProfiles();
  const next = custom.some((p) => p.id === profile.id)
    ? custom.map((p) => (p.id === profile.id ? profile : p))
    : [...custom, profile];
  await MR1.saveCustomProfiles(next);
  return profile;
};

/** يبني selector وحيد للعنصر (نسخة مصغّرة من اللي في اللوحة) */
MR1.cssSelectorFor = (el) => {
  if (!el || el.nodeType !== 1) return '';
  const doc = el.ownerDocument;
  const escape = (v) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(v) : String(v).replace(/([^\w-])/g, '\\$1'));
  const unique = (selector) => {
    try {
      return doc.querySelectorAll(selector).length === 1;
    } catch (err) {
      return false;
    }
  };
  const tag = el.tagName.toLowerCase();

  if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
    const sel = '#' + escape(el.id);
    if (unique(sel)) return sel;
  }

  for (const attr of ['data-testid', 'data-test', 'data-qa', 'data-automation-id', 'name', 'aria-label']) {
    const value = el.getAttribute(attr);
    if (!value || value.length > 80) continue;
    const sel = `${tag}[${attr}="${String(value).replace(/["\\]/g, '\\$&')}"]`;
    if (unique(sel)) return sel;
    const short = `[${attr}="${String(value).replace(/["\\]/g, '\\$&')}"]`;
    if (unique(short)) return short;
  }

  const stable = (cls) => cls.length > 1 && cls.length < 40 && /^[A-Za-z_-][\w-]*$/.test(cls) && !/\d{4,}/.test(cls);
  const classes = Array.from(el.classList || []).filter(stable).slice(0, 2);
  if (classes.length) {
    const sel = `${tag}.${classes.map(escape).join('.')}`;
    if (unique(sel)) return sel;
  }

  const parts = [];
  let node = el;
  let depth = 0;
  while (node && node.nodeType === 1 && depth < 6) {
    let part = node.tagName.toLowerCase();
    const parent = node.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
    }
    parts.unshift(part);
    const candidate = parts.join(' > ');
    if (unique(candidate)) return candidate;
    node = parent;
    depth += 1;
  }
  return parts.join(' > ') || tag;
};

/** يقترح خانة الالتقاط حسب نوع العنصر */
MR1.suggestSlot = (el) => {
  if (!el) return 'questionSelectors';
  const tag = el.tagName.toLowerCase();
  const type = (el.getAttribute('type') || '').toLowerCase();
  const role = (el.getAttribute('role') || '').toLowerCase();
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (tag === 'textarea' || el.isContentEditable) return 'answerInputSelectors';
  if (tag === 'input' && (type === 'radio' || type === 'checkbox')) return 'optionSelectors';
  if (role === 'radio' || role === 'checkbox') return 'optionSelectors';
  if (el.classList && (el.classList.contains('monaco-editor') || el.classList.contains('CodeMirror') || el.classList.contains('cm-content'))) return 'answerInputSelectors';
  if (tag === 'input' || tag === 'select') return 'answerInputSelectors';
  if (/(送信|提出|回答|決定|submit|send|check|إرسال|تسليم|تحقق)/i.test(text) && text.length < 24) return 'submitButtonSelectors';
  if (/(次へ|つぎ|すすむ|next|continue|التالي|متابعة)/i.test(text) && text.length < 24) return 'nextButtonSelectors';
  if (tag === 'button' || role === 'button') return 'nextButtonSelectors';
  return 'questionSelectors';
};

MR1.clearProfilesCache = () => {
  MR1._profiles = null;
};

/* ---------- أدوات نصية ---------- */

MR1.normalize = (value) =>
  String(value == null ? '' : value)
    .replace(/[\u064B-\u0652\u0640\u06D6-\u06ED]/g, '') // تشكيل وتطويل
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

MR1.clean = (value) =>
  String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

MR1.truncate = (s, n = 120) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);

MR1.sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms | 0)));

/* ---------- DOM ---------- */

MR1.visible = (el) => {
  if (!el || !el.isConnected) return false;
  if (el.hidden) return false;
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  return true;
};

MR1.isTextInput = (el) =>
  !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|url|email|tel|number|password)$/i.test(el.type || 'text')));

MR1.queryAll = (selectors, root) => {
  const out = [];
  const scope = root || document;
  for (const sel of selectors || []) {
    if (!sel || typeof sel !== 'string') continue;
    try {
      scope.querySelectorAll(sel.split(',')).forEach((el) => {
        if (!out.includes(el)) out.push(el);
      });
    } catch (err) {
      // selector غلط — مش بنكسر التشغيل بسببه
    }
  }
  return out;
};

MR1.labelOf = (el) => {
  if (!el) return '';
  if (el.id) {
    const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (lab) return MR1.clean(lab.innerText || lab.textContent);
  }
  const wrap = el.closest('label');
  if (wrap) return MR1.clean(wrap.innerText || wrap.textContent);
  const row = el.closest('[role="radio"], [role="checkbox"], li, .option, [class*="option"], [class*="answer"]');
  if (row) return MR1.clean(row.innerText || row.textContent);
  const parent = el.parentElement;
  return parent ? MR1.clean(parent.innerText || parent.textContent) : '';
};
