/* MR1 — وضع الالتقاط: تضغط على عناصر الصفحة فبيتولّد ملف الموقع لوحده */
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.SLOTS = [
  { key: 'questionSelectors', label: 'السؤال', hint: 'الحاوية اللي فيها نص السؤال' },
  { key: 'answerInputSelectors', label: 'الكود / الإجابة', hint: 'محرر الكود أو خانة الكتابة أو الفراغ' },
  { key: 'optionSelectors', label: 'الاختيارات', hint: 'أي اختيار (radio / label)' },
  { key: 'nextButtonSelectors', label: 'التالي', hint: 'زرار الانتقال للسؤال اللي بعده' },
  { key: 'submitButtonSelectors', label: 'إرسال', hint: 'زرار التسليم / التحقق' },
];

MR1.PICKER_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: "Segoe UI", "Cairo", "Noto Kufi Arabic", system-ui, sans-serif; }
.bar {
  position: fixed; inset: 12px 12px auto 12px; z-index: 2147483640; pointer-events: auto;
  background: #0f121b; color: #e9ecf5; border: 1px solid rgba(99,102,241,.55); border-radius: 14px;
  box-shadow: 0 18px 44px rgba(0,0,0,.55); padding: 10px 12px; direction: rtl; font-size: 12.5px;
}
.head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.head b { font-size: 13px; }
.head .tip { color: #8b93ad; font-size: 11.5px; flex: 1; }
.slots { display: flex; flex-wrap: wrap; gap: 5px; }
.slot {
  border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.05); color: #d7dbef;
  border-radius: 8px; padding: 5px 9px; font-size: 11.5px; cursor: pointer; font-weight: 600;
}
.slot:hover { background: rgba(255,255,255,.12); }
.slot.on { background: linear-gradient(135deg,#6366f1,#4f46e5); border-color: transparent; color: #fff; }
.slot .n { opacity: .75; font-size: 10.5px; }
.status { margin-top: 8px; font-size: 11px; color: #7ee2bd; font-family: ui-monospace, Menlo, monospace;
  direction: ltr; text-align: left; min-height: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.close { border: 0; background: rgba(255,255,255,.09); color: #d7dbef; border-radius: 7px;
  padding: 4px 8px; font-size: 11px; cursor: pointer; }
.close:hover { background: rgba(255,255,255,.16); }
.hintline { margin-top: 4px; color: #6b748c; font-size: 10.5px; }
`;

MR1.picker = {
  active: false,
  slot: 'questionSelectors',
  host: null,
  root: null,
  profile: null,
  manual: false,
  hovered: null,
  lastSelector: '',
  onDone: null,

  async start(onDone) {
    if (this.active) return this.stop();
    this.onDone = onDone || null;

    const profiles = await MR1.loadProfiles();
    const activeProfile = MR1.pickProfile(profiles, location.href);
    this.profile = await this.ensureSiteProfile(activeProfile);

    this.manual = false;
    this.mount();
    this.active = true;
    this.attach();
    this.render();
  },

  stop() {
    this.active = false;
    if (this.hovered) this.hovered.style.outline = this.hoveredOutlineBackup || '';
    this.hovered = null;
    this.detach();
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.root = null;
    }
    if (this.onDone && this.profile) this.onDone(this.profile);
  },

  /** يرجّع الملف المخصّص للموقع، وبيعمل نسخة من المدمج لو لزم */
  async ensureSiteProfile(activeProfile) {
    const custom = await MR1.loadCustomProfiles();
    const host = location.hostname || 'site';

    const existing = custom.find(
      (p) => p && p.urlPattern && (p.urlPattern.startsWith(host) || host.startsWith(String(p.urlPattern).replace(/\/\*$/, '')))
    );
    if (existing) return existing;

    const isCustomActive = activeProfile && !MR1.DEFAULT_PROFILES.some((d) => d.id === activeProfile.id);
    if (isCustomActive) return activeProfile;

    const base = activeProfile || {};
    const fresh = {
      ...base,
      id: `site_${host.replace(/[^a-z0-9]/gi, '_')}`,
      name: `${host} (مُلتقط)`,
      urlPattern: `${host}/*`,
      questionSelectors: [...(base.questionSelectors || [])],
      answerInputSelectors: [...(base.answerInputSelectors || [])],
      optionSelectors: [...(base.optionSelectors || [])],
      nextButtonSelectors: [...(base.nextButtonSelectors || [])],
      submitButtonSelectors: [...(base.submitButtonSelectors || [])],
      nextTexts: [...(base.nextTexts || [])],
      submitTexts: [...(base.submitTexts || [])],
      optionLetters: base.optionLetters || 'ABCDEFGH',
      codeMode: base.codeMode || 'auto',
      updatedAt: Date.now(),
    };
    delete fresh.builtIn;
    await MR1.persistSiteProfile(fresh);
    return fresh;
  },

  mount() {
    if (this.host) return;
    const host = document.createElement('div');
    host.id = 'mr1-picker';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483640;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${MR1.PICKER_CSS}</style>
      <div class="bar" id="bar">
        <div class="head">
          <b>وضع الالتقاط</b>
          <span class="tip">اضغط على العنصر جوه الصفحة — الأول: السؤال</span>
          <button class="close" id="btnClose">إنهاء (Esc)</button>
        </div>
        <div class="slots" id="slots"></div>
        <div class="status" id="status"></div>
        <div class="hintline">كل اختيار بيتحفظ فورًا في ملف الموقع — مش محتاج تحفظ</div>
      </div>`;
    document.documentElement.appendChild(host);
    this.host = host;
    this.root = root;

    root.getElementById('btnClose').addEventListener('click', (e) => {
      e.stopPropagation();
      this.stop();
    });
    // أي تفاعل جوه الشريط مايوصلش للصفحة
    ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click'].forEach((evt) =>
      root.addEventListener(evt, (e) => e.stopPropagation())
    );
  },

  render() {
    if (!this.root) return;
    const slots = this.root.getElementById('slots');
    slots.textContent = '';

    const autoBtn = document.createElement('button');
    autoBtn.className = 'slot' + (this.manual ? '' : ' on');
    autoBtn.textContent = 'تلقائي';
    autoBtn.title = 'الأداة تختار الخانة حسب نوع العنصر اللي بتضغط عليه';
    autoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.manual = false;
      this.render();
      this.setStatus('تلقائي — كل عنصر بيروح لخانته الصح لوحده');
    });
    slots.appendChild(autoBtn);

    MR1.SLOTS.forEach((slot) => {
      const btn = document.createElement('button');
      btn.className = 'slot' + (this.manual && slot.key === this.slot ? ' on' : '');
      btn.title = slot.hint;
      const count = (this.profile && this.profile[slot.key] ? this.profile[slot.key].length : 0) || 0;
      btn.textContent = `${slot.label} `;
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = `(${count})`;
      btn.appendChild(n);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.manual = true;
        this.slot = slot.key;
        this.render();
        this.setStatus(`الخانة الحالية: ${slot.label} — اضغط العنصر`);
      });
      slots.appendChild(btn);
    });
  },

  setStatus(text) {
    const node = this.root && this.root.getElementById('status');
    if (node) node.textContent = text;
  },

  attach() {
    this.onMove = (event) => {
      if (!this.active) return;
      if (this.insideOwnUI(event)) return;
      const el = event.target;
      if (!el || el.nodeType !== 1) return;
      if (this.hovered && this.hovered !== el) {
        this.hovered.style.outline = this.hoveredOutlineBackup || '';
        this.hovered.style.outlineOffset = this.hoveredOffsetBackup || '';
      }
      this.hovered = el;
      this.hoveredOutlineBackup = el.style.outline;
      this.hoveredOffsetBackup = el.style.outlineOffset;
      el.style.outline = '2px dashed #10b981';
      el.style.outlineOffset = '-2px';
    };

    this.onClick = (event) => {
      if (!this.active) return;
      if (this.insideOwnUI(event)) return;
      event.preventDefault();
      event.stopPropagation();
      const el = event.target;
      if (!el || el.nodeType !== 1) return;
      this.capture(el);
    };

    this.onKey = (event) => {
      if (!this.active) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this.stop();
      }
    };

    document.addEventListener('mouseover', this.onMove, true);
    document.addEventListener('click', this.onClick, true);
    window.addEventListener('keydown', this.onKey, true);
  },

  detach() {
    if (this.onMove) document.removeEventListener('mouseover', this.onMove, true);
    if (this.onClick) document.removeEventListener('click', this.onClick, true);
    if (this.onKey) window.removeEventListener('keydown', this.onKey, true);
  },

  insideOwnUI(event) {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    return path.some((node) => node && (node.id === 'mr1-picker' || node.id === 'mr1-root' || node.id === 'mr1-bubble'));
  },

  async capture(el) {
    const selector = MR1.cssSelectorFor(el);
    if (!selector) return;

    const suggested = MR1.suggestSlot(el);
    const slot = this.manual ? this.slot : suggested;
    this.slot = slot;
    const list = Array.isArray(this.profile[slot]) ? this.profile[slot].slice() : [];
    if (!list.includes(selector)) list.unshift(selector);

    this.profile[slot] = list.slice(0, 10);
    this.profile.updatedAt = Date.now();
    await MR1.persistSiteProfile(this.profile);

    this.lastSelector = selector;
    const label = (MR1.SLOTS.find((s) => s.key === slot) || {}).label || slot;
    this.setStatus(`${selector}  →  ${label}`);
    this.render();
    if (typeof this.onDone === 'function') this.onDone(this.profile);
  },
};
