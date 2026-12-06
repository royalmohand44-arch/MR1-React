/* MR1 — اللوحة العائمة داخل الصفحة (Shadow DOM عشان تبقى معزولة عن ستايل الموقع) */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

const MODE_AR = {
  option: 'اختيار',
  'option-text': 'مطابقة نص',
  text: 'نص',
  code: 'كود',
  blanks: 'فراغات كود',
  none: '—',
};

MR1.PANEL_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: "Segoe UI", "Cairo", "Noto Kufi Arabic", system-ui, -apple-system, sans-serif; }
.panel {
  position: fixed; z-index: 2147483600; width: 380px; max-width: calc(100vw - 24px);
  max-height: calc(100vh - 40px); display: flex; flex-direction: column;
  background: linear-gradient(180deg, #14161f 0%, #0e1017 100%);
  color: #e9ecf5; border: 1px solid rgba(255,255,255,0.10); border-radius: 16px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.4);
  font-size: 13px; line-height: 1.55; direction: rtl; overflow: hidden;
  inset: auto 18px 18px auto;
}
.panel[data-min="1"] .body { display: none; }
header { display: flex; align-items: center; gap: 8px; padding: 10px 12px; cursor: grab;
  background: linear-gradient(90deg, rgba(99,102,241,0.22), rgba(16,185,129,0.10));
  border-bottom: 1px solid rgba(255,255,255,0.07); }
header:active { cursor: grabbing; }
.logo { font-weight: 800; letter-spacing: .5px; font-size: 13px; color: #fff;
  background: linear-gradient(135deg,#6366f1,#10b981); padding: 3px 8px; border-radius: 7px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #64748b; flex: 0 0 auto; }
.dot.ok { background: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,.18); }
.dot.busy { background: #f59e0b; box-shadow: 0 0 0 3px rgba(245,158,11,.18); }
.dot.err { background: #ef4444; box-shadow: 0 0 0 3px rgba(239,68,68,.18); }
#statusText { font-size: 12px; color: #c7cbe0; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.iconbtn { appearance: none; border: 0; background: rgba(255,255,255,0.06); color: #d7dbef;
  width: 26px; height: 26px; border-radius: 8px; cursor: pointer; font-size: 15px; line-height: 1; }
.iconbtn:hover { background: rgba(255,255,255,0.14); }
.body { padding: 10px 12px 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
.meta { display: flex; gap: 6px; align-items: center; font-size: 11px; color: #8b93ad; flex-wrap: wrap; }
.chip { background: rgba(99,102,241,0.16); color: #c3c8ff; padding: 1px 7px; border-radius: 20px; font-size: 11px; }
.chip.green { background: rgba(16,185,129,0.14); color: #7ee2bd; }
.label { display: flex; align-items: center; justify-content: space-between; font-size: 11px; color: #8b93ad; margin-bottom: 4px; }
.label .hint { font-size: 10px; color: #5f6a86; }
.question { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px; padding: 8px 10px; max-height: 132px; overflow-y: auto;
  white-space: pre-wrap; word-break: break-word; font-size: 12.5px; color: #dfe3f2; }
.question.empty { color: #7a8199; font-style: italic; }
.options { margin-top: 6px; display: flex; flex-direction: column; gap: 2px; }
.option { font-size: 11.5px; color: #a9b0c9; padding: 2px 6px; border-radius: 6px; }
.option b { color: #8b93ad; font-weight: 600; margin-inline-end: 4px; }
textarea { width: 100%; min-height: 74px; resize: vertical; background: #0a0c12; color: #e9ecf5;
  border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; padding: 8px 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; direction: ltr; text-align: left; }
textarea:focus { outline: 2px solid rgba(99,102,241,0.5); border-color: transparent; }
.row { display: flex; gap: 6px; margin-top: 6px; }
button.act { flex: 1; border: 0; border-radius: 9px; padding: 8px 6px; font-size: 12px; font-weight: 600;
  cursor: pointer; color: #fff; transition: filter .15s, transform .05s; }
button.act:active { transform: translateY(1px); }
button.act:disabled { opacity: .5; cursor: not-allowed; }
button.act.primary { background: linear-gradient(135deg,#6366f1,#4f46e5); }
button.act.green { background: linear-gradient(135deg,#10b981,#059669); }
button.act.ghost { background: rgba(255,255,255,0.08); color: #d7dbef; }
button.act:hover:not(:disabled) { filter: brightness(1.12); }
details.queue { border: 1px solid rgba(16,185,129,.28); border-radius: 10px; background: rgba(16,185,129,.06); padding: 6px 9px; }
details.queue summary { cursor: pointer; font-size: 12px; font-weight: 700; color: #7ee2bd; list-style: none; }
details.queue summary::-webkit-details-marker { display: none; }
details.queue summary::before { content: '▸ '; color: #10b981; }
details.queue[open] summary::before { content: '▾ '; }
.qbody { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.qbody textarea { min-height: 56px; }
.qstat { font-size: 11px; color: #a9b0c9; display: flex; justify-content: space-between; gap: 8px; }
.qstat b { color: #7ee2bd; }
.quick { display: flex; gap: 6px; margin-top: 6px; }
details.explain { border: 1px solid rgba(99,102,241,.3); border-radius: 10px; background: rgba(99,102,241,.07); padding: 6px 9px; }
details.explain summary { cursor: pointer; font-size: 12px; font-weight: 700; color: #c3c8ff; list-style: none; }
details.explain summary::-webkit-details-marker { display: none; }
details.explain summary::before { content: '▸ '; color: #6366f1; }
details.explain[open] summary::before { content: '▾ '; }
.explain-out { background: #080a10; border: 1px solid rgba(255,255,255,.08); border-radius: 8px; padding: 8px 10px;
  max-height: 170px; overflow-y: auto; font-size: 11.5px; line-height: 1.75; white-space: pre-wrap;
  color: #c7cbe0; min-height: 34px; }
.watchrow { display: flex; align-items: center; gap: 6px; justify-content: space-between; font-size: 11px; color: #a9b0c9; }
.watchrow label { display: flex; align-items: center; gap: 5px; cursor: pointer; }
.watchrow input[type="checkbox"] { accent-color: #10b981; width: 13px; height: 13px; }
.mini-input { background: #0a0c12; border: 1px solid rgba(255,255,255,.12); color: #e9ecf5; border-radius: 7px;
  padding: 5px 8px; font-size: 11px; flex: 1; direction: ltr; }
.quick button { flex: 1; font-size: 11px; padding: 6px 6px; }
button.act.warn { background: rgba(245,158,11,.16); color: #fcd38d; border: 1px solid rgba(245,158,11,.35); }
.toggles { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px; font-size: 11px; color: #a9b0c9; }
.toggles label { display: flex; align-items: center; gap: 5px; cursor: pointer; }
.toggles input[type="checkbox"] { accent-color: #6366f1; width: 13px; height: 13px; }
.delay { display: flex; align-items: center; gap: 4px; }
.delay input { width: 56px; background: #0a0c12; border: 1px solid rgba(255,255,255,0.12); color: #e9ecf5;
  border-radius: 6px; padding: 2px 5px; font-size: 11px; }
.logbox { background: #080a10; border: 1px solid rgba(255,255,255,0.06); border-radius: 8px;
  padding: 6px 8px; max-height: 88px; overflow-y: auto; font-size: 11px; color: #9aa3bd;
  font-family: ui-monospace, Menlo, monospace; direction: ltr; text-align: left; }
.logbox div { padding: 1px 0; }
.logbox .ok { color: #53d3a6; }
.logbox .err { color: #ff8b8b; }
.logbox .dim { color: #5f6a86; }
.foot { font-size: 10px; color: #5f6a86; text-align: center; }
kbd { background: rgba(255,255,255,0.08); border-radius: 4px; padding: 0 4px; font-size: 10px; }
.bubble { position: fixed; z-index: 2147483601; inset: auto 18px 84px auto; width: 50px; height: 50px;
  border-radius: 50%; border: 0; cursor: pointer; color: #fff; font-weight: 800; font-size: 12px;
  background: linear-gradient(135deg,#6366f1,#10b981); box-shadow: 0 10px 26px rgba(79,70,229,.45);
  display: grid; place-items: center; direction: ltr; }
.bubble:hover { filter: brightness(1.1); }
@media (max-width: 520px) { .panel { inset: auto 8px 8px 8px; width: auto; max-height: 78vh; } .bubble { inset: auto 12px 76px auto; } }
`;

MR1.panel = {
  host: null,
  root: null,
  bubble: null,
  opened: false,
  profile: null,
  settings: null,
  question: null,
  busy: false,
  logs: [],
  solved: [],
  queueItems: [],
  queueIndex: 0,
  queueRunning: false,

  el(id) {
    return this.root ? this.root.getElementById(id) : null;
  },

  ensureMounted() {
    if (this.host && this.host.isConnected) return;

    const host = document.createElement('div');
    host.id = 'mr1-root';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483600;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${MR1.PANEL_CSS}</style>
      <div class="panel" part="panel">
        <header id="hdr">
          <span class="logo">MR1</span>
          <span class="dot" id="dot"></span>
          <span id="statusText">جاهز</span>
          <button class="iconbtn" id="btnCopyAll" title="نسخ السؤال">⧉</button>
          <button class="iconbtn" id="btnMin" title="تصغير">–</button>
          <button class="iconbtn" id="btnClose" title="غلق">×</button>
        </header>
        <div class="body">
          <div class="meta">
            <span class="chip" id="site">—</span>
            <span class="chip green" id="profileName">—</span>
            <span id="srcLabel"></span>
          </div>
          <section>
            <div class="label"><span>السؤال المكتشف</span><span class="hint"><button class="iconbtn" id="btnRecapture" style="width:auto;padding:0 6px;height:20px;font-size:10px">إعادة قراءة</button></span></div>
            <div class="question empty" id="question">لسه مفيش سؤال — اضغط «إعادة قراءة».</div>
            <div class="options" id="options"></div>
          </section>
          <section>
            <div class="label"><span>الإجابة</span><span class="hint"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> تعبئة + التالي</span></div>
            <textarea id="answer" placeholder="الصق الإجابة هنا…&#10;مثال: B   أو   B,C   أو  كود كامل"></textarea>
            <div class="row">
              <button class="act primary" id="btnFill">تعبئة</button>
              <button class="act green" id="btnFillNext">تعبئة + التالي</button>
              <button class="act ghost" id="btnSubmit">إرسال</button>
            </div>
            <div class="quick">
              <button class="act warn" id="btnPick" title="تضغط على عناصر الصفحة والأداة تولّد الـ selectors وتحفظها">🎯 التقاط العناصر</button>
              <button class="act ghost" id="btnFast" title="الوضع السريع: تأخير 120ms + التالي تلقائي">⚡ وضع سريع</button>
            </div>
            <details class="queue" id="queueBox">
              <summary>طابور أوتوماتيك — يمشي لوحده</summary>
              <div class="qbody">
                <textarea id="queue" rows="3" placeholder="الصق إجاباتك: إجابة كل سؤال في سطر&#10;ولو الإجابة كود متعدد الأسطر، افصل بين إجابات الأسئلة بسطر: ---"></textarea>
                <div class="row">
                  <button class="act green" id="btnQueue">ابدأ الطابور</button>
                  <button class="act ghost" id="btnQueueStop">إيقاف</button>
                </div>
                <div class="watchrow">
                  <label><input type="checkbox" id="tClipWatch"> خُد الإجابات من الحافظة لوحدها</label>
                  <label><input type="checkbox" id="tAutoRun" title="أول ما تنسخ إجابة، يعبّيها ويضغط التالي فورًا"> + شغّل فورًا</label>
                  <button class="iconbtn" id="btnClipAppend" title="أضف اللي في الحافظة دلوقتي" style="width:auto;padding:0 8px;height:22px;font-size:10.5px">+ من الحافظة</button>
                </div>
                <div class="qstat"><span id="queueStatus">جاهز</span><span id="queueHint">سطر = إجابة</span></div>
              </div>
            </details>
            <details class="explain" id="explainBox">
              <summary>اشرحلي بعد كده (Gemini) + ملف JSON</summary>
              <div class="qbody">
                <div class="row" id="aiKeyRow">
                  <input class="mini-input" id="aiKey" type="password" placeholder="مفتاح Gemini API — بيتخزن على جهازك بس" />
                  <button class="act ghost" id="btnSaveKey" style="flex:0 0 auto">حفظ</button>
                </div>
                <div class="row">
                  <button class="act warn" id="btnHint">تلميح للسؤال الحالي</button>
                  <button class="act ghost" id="btnReview">راجع إجابتي</button>
                </div>
                <div class="row">
                  <button class="act primary" id="btnExplainLast">اشرح آخر سؤال</button>
                  <button class="act ghost" id="btnExplainAll">اشرح كل اللي عملته</button>
                </div>
                <div class="explain-out" id="explainOut">لسه مفيش شرح. حل سؤال، وبعدها اضغط «اشرح آخر سؤال».</div>
                <div class="row">
                  <button class="act ghost" id="btnCopyJson">انسخ JSON</button>
                  <button class="act ghost" id="btnDownloadJson">نزّل JSON</button>
                </div>
                <div class="qstat"><span id="solvedCount">0 سؤال</span><span id="explainHint">تلميح + مراجعة + شرح بعد الحل — مابيحلش مكانك</span></div>
              </div>
            </details>
          </section>
          <section class="toggles">
            <label><input type="checkbox" id="tAutoNext"> روح للي بعده تلقائي</label>
            <label><input type="checkbox" id="tConfirm"> أكّد قبل الإرسال</label>
            <label><input type="checkbox" id="tDry"> وضع تجريبي</label>
            <label class="delay">تأخير <input type="number" id="tDelay" min="0" step="50"> ms</label>
          </section>
          <section>
            <div class="label"><span>السجل</span></div>
            <div class="logbox" id="log"></div>
          </section>
          <div class="foot">MR1 v${MR1.VERSION} · اللوحة بتشتغل على الصفحة دي بس</div>
        </div>
      </div>`;

    const body = host.shadowRoot.querySelector('.panel');
    body.style.pointerEvents = 'auto';

    // منع أحداث اللوحة من التسريب للصفحة (سبيس، إنتر، إلخ)
    ['keydown', 'keyup', 'keypress', 'input', 'paste', 'copy'].forEach((evt) => {
      root.addEventListener(evt, (e) => e.stopPropagation());
    });
    root.addEventListener('mousedown', (e) => e.stopPropagation());
    root.addEventListener('click', (e) => e.stopPropagation());

    document.documentElement.appendChild(host);
    this.host = host;
    this.root = root;

    this.wire();
    this.renderSettings();
    this.renderMeta();
    this.renderLog();
  },

  wire() {
    const on = (id, evt, fn) => {
      const node = this.el(id);
      if (node) node.addEventListener(evt, fn);
    };

    on('btnClose', 'click', () => this.close());
    on('btnMin', 'click', () => {
      const panel = this.root.querySelector('.panel');
      const min = panel.getAttribute('data-min') === '1' ? '0' : '1';
      panel.setAttribute('data-min', min);
    });
    on('btnCopyAll', 'click', () => this.capture(true));
    on('btnRecapture', 'click', () => this.capture(true));

    on('btnFill', 'click', () => this.doFill(false));
    on('btnFillNext', 'click', () => this.doFill(true));
    on('btnSubmit', 'click', () => this.doSubmit());

    on('answer', 'keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.doFill(true);
      }
    });

    on('btnPick', 'click', () => this.startPicker());
    on('btnQueue', 'click', () => this.startQueue());
    on('btnClipAppend', 'click', () => this.readClipboardOnce());
    on('tClipWatch', 'change', (e) => this.toggleClipboardWatch(e.target.checked));
    on('tAutoRun', 'change', (e) => {
      this.saveSettings({ autoRunClipboard: !!e.target.checked });
      this.log(e.target.checked ? 'أول ما تنسخ إجابة هتتعبّى وتعدّي لوحدها' : 'التشغيل الفوري اتوقف', e.target.checked ? 'ok' : 'dim');
    });
    on('btnSaveKey', 'click', () => this.saveAiKey());
    on('btnHint', 'click', () => this.askHint());
    on('btnReview', 'click', () => this.reviewAnswer());
    on('btnExplainLast', 'click', () => this.explainLast());
    on('btnExplainAll', 'click', () => this.explainAll());
    on('btnCopyJson', 'click', () => this.copyJson());
    on('btnDownloadJson', 'click', () => this.downloadJson());
    on('btnQueueStop', 'click', () => this.stopQueue('اتوقف بطلبك'));
    const queueBox = this.el('queueBox');
    if (queueBox) {
      queueBox.addEventListener('toggle', () => {
        const hint = this.el('queueHint');
        if (hint) hint.textContent = queueBox.open ? 'سطر = إجابة · --- = فاصل' : 'سطر = إجابة';
      });
    }
    on('btnFast', 'click', () => this.fastMode());

    on('tAutoNext', 'change', (e) => this.saveSettings({ autoCaptureNext: e.target.checked }));
    on('tConfirm', 'change', (e) => this.saveSettings({ confirmSubmit: e.target.checked }));
    on('tDry', 'change', (e) => this.saveSettings({ dryRun: e.target.checked }));
    on('tDelay', 'change', (e) => this.saveSettings({ stepDelay: Math.max(0, Number(e.target.value) || 0) }));

    // سحب اللوحة
    const hdr = this.el('hdr');
    let drag = null;
    hdr.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const panel = this.root.querySelector('.panel');
      const rect = panel.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top, w: rect.width };
      hdr.setPointerCapture(e.pointerId);
    });
    hdr.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const panel = this.root.querySelector('.panel');
      const left = Math.min(Math.max(0, drag.left + (e.clientX - drag.x)), window.innerWidth - drag.w - 4);
      const top = Math.min(Math.max(0, drag.top + (e.clientY - drag.y)), window.innerHeight - 60);
      panel.style.inset = `${top}px auto auto ${left}px`;
    });
    hdr.addEventListener('pointerup', () => {
      if (!drag) return;
      const panel = this.root.querySelector('.panel');
      const rect = panel.getBoundingClientRect();
      drag = null;
      chrome.storage.local.set({ [MR1.KEYS.ui]: { pos: { left: rect.left, top: rect.top } } });
    });
  },

  renderMeta() {
    const site = this.el('site');
    const prof = this.el('profileName');
    if (site) site.textContent = location.hostname || 'صفحة محلية';
    if (prof) prof.textContent = this.profile ? this.profile.name : '—';
  },

  renderSettings() {
    const s = this.settings || MR1.DEFAULT_SETTINGS;
    const map = { tAutoNext: s.autoCaptureNext, tConfirm: s.confirmSubmit, tDry: s.dryRun };
    Object.keys(map).forEach((id) => {
      const input = this.el(id);
      if (input) input.checked = !!map[id];
    });
    const delay = this.el('tDelay');
    if (delay) delay.value = String(s.stepDelay);
    const watch = this.el('tClipWatch');
    if (watch) watch.checked = s.clipboardWatch !== false;
    const autoRun = this.el('tAutoRun');
    if (autoRun) autoRun.checked = !!s.autoRunClipboard;
  },

  async saveSettings(patch) {
    this.settings = await MR1.saveSettings(patch);
    this.renderSettings();
  },

  setStatus(text, kind) {
    const dot = this.el('dot');
    const label = this.el('statusText');
    if (dot) dot.className = 'dot ' + (kind || '');
    if (label) label.textContent = text;
  },

  log(message, kind) {
    this.logs.unshift({ message, kind: kind || '', ts: Date.now() });
    this.logs = this.logs.slice(0, 40);
    this.renderLog();
  },

  renderLog() {
    const box = this.el('log');
    if (!box) return;
    box.textContent = '';
    if (!this.logs.length) {
      const d = document.createElement('div');
      d.className = 'dim';
      d.textContent = 'جاهز… اقرأ السؤال الأول.';
      box.appendChild(d);
      return;
    }
    for (const item of this.logs) {
      const d = document.createElement('div');
      if (item.kind) d.className = item.kind;
      const time = new Date(item.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      d.textContent = `${time}  ${item.message}`;
      box.appendChild(d);
    }
  },

  /** عرض السؤال — بنستخدم textContent دايمًا لأن محتوى الصفحة غير موثوق */
  renderQuestion() {
    const q = this.el('question');
    const opts = this.el('options');
    const src = this.el('srcLabel');
    if (!q) return;

    const text = this.question && this.question.text ? this.question.text : '';
    q.textContent = text || 'مالقيتش سؤال في الصفحة. جرّب «إعادة قراءة» أو اضبط Selectors من لوحة التحكم.';
    q.classList.toggle('empty', !text);

    if (opts) {
      opts.textContent = '';
      const list = (this.question && this.question.options) || [];
      const letters = 'ABCDEFGHIJ';
      list.slice(0, 10).forEach((o, i) => {
        const row = document.createElement('div');
        row.className = 'option';
        const b = document.createElement('b');
        b.textContent = `${letters[i]})`;
        const span = document.createElement('span');
        span.textContent = MR1.truncate(o.text, 90);
        row.append(b, span);
        opts.appendChild(row);
      });
    }
    if (src) src.textContent = this.question && this.question.text ? (this.question.source === 'heuristic' ? 'استنتاج تلقائي' : 'من الـ selector') : '';
  },

  open() {
    this.ensureMounted();
    chrome.storage.local.get(MR1.KEYS.ui, (res) => {
      const pos = res && res[MR1.KEYS.ui] && res[MR1.KEYS.ui].pos;
      const panel = this.root.querySelector('.panel');
      if (pos && panel && Number.isFinite(pos.left)) panel.style.inset = `${pos.top}px auto auto ${pos.left}px`;
    });
    this.host.style.display = 'block';
    this.opened = true;
    if (this.bubble) this.bubble.style.display = 'none';
    this.renderMeta();
    this.renderSettings();
    this.renderExplainHint();
    if (this.settings && this.settings.clipboardWatch !== false) this.startClipboardWatch();
    if (!this.question) this.capture(false);
    const ta = this.el('answer');
    if (ta) ta.focus({ preventScroll: true });
  },

  close() {
    if (this.host) this.host.style.display = 'none';
    this.opened = false;
    if (this.bubble && this.settings && this.settings.showBubble !== false) this.bubble.style.display = 'grid';
  },

  toggle() {
    if (this.opened) this.close();
    else this.open();
  },

  async init({ profile, settings }) {
    this.profile = profile;
    this.settings = settings;
    this.ensureMounted();
    this.host.style.display = 'none';

    if (settings && settings.showBubble !== false) this.mountBubble();

    // افتح اللوحة تلقائي لو المستخدم طلبها قبل كده على نفس الموقع
    chrome.storage.local.get(MR1.KEYS.ui, (res) => {
      const ui = (res && res[MR1.KEYS.ui]) || {};
      const hosts = ui.openOn || [];
      if (hosts.includes(location.hostname)) this.open();
    });
  },

  mountBubble() {
    if (this.bubble && this.bubble.isConnected) return;
    const host = document.createElement('div');
    host.id = 'mr1-bubble';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483601;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${MR1.PANEL_CSS}</style><button class="bubble" title="MR1 — مساعد الحل (Alt+Shift+M)">MR1</button>`;
    const btn = root.querySelector('.bubble');
    btn.addEventListener('click', () => this.open());
    document.documentElement.appendChild(host);
    this.bubble = host;
  },

  /* ---------- الحافظة: الإجابة تدخل الطابور لوحدها ---------- */

  async readClipboardOnce(silent) {
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        if (!silent) this.log('الحافظة فاضية', 'dim');
        return '';
      }
      this.appendToQueue(text);
      return text.trim();
    } catch (err) {
      if (!silent) this.log('المتصفح منع قراءة الحافظة — دوس على الصفحة الأول', 'err');
      return '';
    }
  },

  appendToQueue(raw) {
    const ta = this.el('queue');
    const value = String(raw || '').trim();
    if (!ta || !value) return false;

    if (MR1.lastCopied && value === String(MR1.lastCopied).trim()) return false;

    let current = ta.value.trim();
    if (current && current.split('\n').some((line) => line.trim() === value)) return false;

    const multiline = value.includes('\n');
    const queueUsesSeparator = /\n\s*-{3,}\s*\n/.test(current);

    // لو جاية إجابة كود متعدد الأسطر والطابور لسه سطور مفردة، نوحّد الصيغة لفاصل ---
    if (multiline && current && !queueUsesSeparator) {
      current = current
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join('\n---\n');
    }

    const separator = !current ? '' : multiline || queueUsesSeparator ? '\n---\n' : '\n';
    ta.value = `${current}${separator}${value}`;

    // لو الطابور شغّال، الإجابة الجديدة تتضاف للدور الحالي
    if (this.queueRunning && !this.queueItems.includes(value)) {
      this.queueItems.push(value);
    }

    const count = this.parseQueue(ta.value).length;
    this.setQueueStatus(this.queueRunning ? `بعبّي ${this.queueIndex + 1} / ${this.queueItems.length}` : 'جاهز', `${count} إجابة في الطابور`);
    if (!this.queueRunning) this.log(`اتضافت إجابة من الحافظة (${count} في الطابور)`, 'dim');

    if (this.settings && this.settings.autoRunClipboard && !this.queueRunning) {
      setTimeout(() => {
        this.autoRunLast().catch(() => {});
      }, 320);
    }
    return true;
  },

  /** يعبّي آخر إجابة اتنسخت ويعدّي — بدون ما يلمس إجابات قديمة في الطابور */
  async autoRunLast() {
    if (this.queueRunning) return;
    const items = this.parseQueue(this.el('queue') ? this.el('queue').value : '');
    if (!items.length) return;
    if (!this.question || !this.question.text) await this.capture(false);

    this.queueItems = [items[items.length - 1]];
    this.queueIndex = 0;
    this.queueRunning = true;
    const btn = this.el('btnQueue');
    if (btn) btn.textContent = 'شغّال… (دوس إيقاف)';
    this.log('تشغيل فوري من الحافظة…', 'dim');
    await this.runQueue();
  },

  toggleClipboardWatch(enabled) {
    this.saveSettings({ clipboardWatch: !!enabled });
    if (enabled) this.startClipboardWatch();
    else this.stopClipboardWatch();
    this.log(enabled ? 'بقيت باخد الإجابات من الحافظة لوحدها — انسخها وبس' : 'وقف التقاط الحافظة', enabled ? 'ok' : 'dim');
  },

  startClipboardWatch() {
    if (this._clipTimer) return;
    this._clipTimer = setInterval(async () => {
      if (!this.settings || this.settings.clipboardWatch === false) return;
      if (this._clipBusy) return;
      this._clipBusy = true;
      try {
        const text = await navigator.clipboard.readText();
        const value = (text || '').trim();
        const own = String(MR1.lastCopied || '').trim();
        // لو الحافظة فيها السؤال اللي الأداة نسخته بنفسها، نتجاهله
        if (value && value !== this._lastClip && value !== own) {
          this._lastClip = value;
          this.appendToQueue(value);
        }
      } catch (err) {
        /* المحتوى مش في الفوكس أو الإذن مرفوض — بنحاول تاني بصمت */
      } finally {
        this._clipBusy = false;
      }
    }, 1300);
  },

  stopClipboardWatch() {
    if (this._clipTimer) {
      clearInterval(this._clipTimer);
      this._clipTimer = null;
    }
  },

  /* ---------- الشرح + JSON ---------- */

  recordSolved(question, answer, mode) {
    if (!answer) return;
    this.solved.unshift({
      q: MR1.truncate(MR1.clean(question || '(سؤال غير مقروء)'), 1200),
      a: MR1.clean(answer),
      mode: mode || 'none',
      ts: Date.now(),
      explanation: '',
    });
    this.solved = this.solved.slice(0, 60);
    const counter = this.el('solvedCount');
    if (counter) counter.textContent = `${this.solved.length} سؤال`;
  },

  saveAiKey() {
    const input = this.el('aiKey');
    const value = input ? input.value.trim() : '';
    if (!value) {
      this.log('الصق المفتاح الأول', 'err');
      return;
    }
    this.saveSettings({ ai: { ...(this.settings.ai || {}), apiKey: value, provider: 'gemini' } });
    if (input) input.value = '';
    this.log('المفتاح اتحفظ على جهازك ✔', 'ok');
    this.renderExplainHint();
  },

  renderExplainHint() {
    const hint = this.el('explainHint');
    const key = this.settings && this.settings.ai && this.settings.ai.apiKey;
    if (hint) hint.textContent = key ? 'المفتاح محفوظ — الشرح شغال' : 'محتاج مفتاح Gemini للشرح';
    const keyInput = this.el('aiKey');
    if (keyInput) keyInput.placeholder = key ? 'مفتاح محفوظ ✓ — الصق غيره لو عايز تبدله' : 'مفتاح Gemini API — بيتخزن على جهازك بس';
  },

  buildExplainPrompt(entries) {
    const body = entries
      .map((entry, index) => `— سؤال ${index + 1} —\nالسؤال:\n${entry.q}\n\nإجابتي اللي سلمتها:\n${entry.a}`)
      .join('\n\n');
    return `انت مدرّس برمجة صبور، بتشرح بالعربي المصري البسيط والمباشر. الطالب حل الأسئلة دي على منصة تعلم برمجة، وخلّص، وعايز يفهم بعد كده.

${body}

المطلوب منك لكل سؤال (باختصار وبعناوين صغيرة):
1) المفهوم أو الفكرة اللي السؤال بيقيسها.
2) شرح ليه الإجابة دي صح — ولو فيها خطأ، قول الخطأ بالظبط وليه.
3) نصيحة قصيرة تنفعه المرة الجاية.

قواعد: ماتكتبش إجابة جديدة ولا تحل أسئلة تانية، ولو الإجابة ناقصة اشرح الناقص من غير ما تدّي الحل كامل. خليك مختصر وواضح.`;
  },

  setExplain(text) {
    const out = this.el('explainOut');
    if (out) out.textContent = text;
    const box = this.el('explainBox');
    if (box) box.open = true;
  },

  /** يبعت برومبت للموديل ويعرض الناتج — بيستخدمه الشرح/التلميح/المراجعة */
  sendPrompt(prompt, label, thinkingText) {
    const key = (this.settings && this.settings.ai && this.settings.ai.apiKey) || '';
    if (!key) {
      this.setExplain('محتاج تحط مفتاح Gemini الأول في الخانة اللي فوق.');
      const input = this.el('aiKey');
      if (input) input.focus();
      return;
    }
    this.setExplain(thinkingText || 'بفكر…');
    chrome.runtime.sendMessage({ type: 'mr1:ai-explain', prompt }, (res) => {
      if (chrome.runtime.lastError) {
        this.setExplain('خطأ: ' + chrome.runtime.lastError.message);
        return;
      }
      if (!res || !res.ok) {
        const reason = (res && res.reason) || 'غير معروف';
        this.setExplain(reason === 'no-key' ? 'مفتاح Gemini مش متسجل — احفظه الأول.' : 'فشل الطلب: ' + reason);
        this.log('الطلب فشل: ' + reason, 'err');
        return;
      }
      this.setExplain(res.text);
      this.log('جاهز — ' + label, 'ok');
    });
  },

  /** تلميح تدريجي للسؤال الحالي — من غير إجابة نهائية */
  askHint() {
    const question = this.question && this.question.text;
    if (!question) {
      this.setExplain('مفيش سؤال مقروء — اضغط «إعادة قراءة» الأول.');
      return;
    }
    const options = (this.question.options || [])
      .map((option, index) => ('ABCDEFGHIJ'[index] || index + 1) + ') ' + option.text)
      .join('\n');

    const prompt = [
      'انت مدرّس برمجة صبور بتحاول تساعد طالب يفهم، مش تحل مكانه.',
      '',
      'السؤال اللي قدامه:',
      question,
      options ? '\nالاختيارات:\n' + options : '',
      '',
      'اعمله تلميح تدريجي بس، بالعربي المصري وباختصار:',
      '1) المطلوب في السؤال بكلماتك.',
      '2) المفهوم أو الدالة اللي محتاجها (اسمها ووظيفتها).',
      '3) أول خطوة عملية يمشي عليها.',
      '4) غلطة شائعة يخلي باله منها.',
      '',
      'قواعد صارمة: ممنوع تكتب الكود النهائي، ممنوع تختار الاختيار الصح، ممنوع تدّي الإجابة.',
      'لو محتاج توضّح الشكل، اكتب هيكل فيه فراغات ___ بدل الحل. سيب التفكير والكتابة للطالب.',
    ].join('\n');

    this.sendPrompt(prompt, 'تلميح', 'بجهّز تلميح… (مش هيديك الإجابة)');
  },

  /** مراجعة إجابة الطالب قبل التعبئة */
  reviewAnswer() {
    const answerInput = this.el('answer');
    const answer = answerInput ? answerInput.value.trim() : '';
    if (!answer) {
      this.setExplain('خانة الإجابة فاضية — اكتب إجابتك أو الكود وبعدها اطلب المراجعة.');
      if (answerInput) answerInput.focus();
      return;
    }
    const question = (this.question && this.question.text) || '(غير مقروء)';
    const prompt = [
      'انت مدرّس برمجة بتراجع إجابة طالب.',
      '',
      'السؤال:',
      question,
      '',
      'إجابة الطالب:',
      answer,
      '',
      'المطلوب بالعربي المصري وباختصار:',
      '1) الحكم: صح / قريب / غلط.',
      '2) لو فيها خطأ، حدّده بالسطر أو الجزء بالظبط وليه غلط.',
      '3) نصيحة صغيرة تصلّح الفكرة (من غير ما تكتب الإجابة الكاملة بداله).',
      '',
      'ماتكتبش كود كامل بديل، ولو الإجابة صح قول له كده ووضّح ليه صح في سطرين.',
    ].join('\n');

    this.sendPrompt(prompt, 'مراجعة', 'براجع إجابتك…');
  },

  async runExplain(entries, label) {
    const key = (this.settings && this.settings.ai && this.settings.ai.apiKey) || '';
    if (!key) {
      this.setExplain('محتاج تحط مفتاح Gemini الأول في الخانة اللي فوق.');
      const input = this.el('aiKey');
      if (input) input.focus();
      return;
    }
    this.setExplain('بفكر… (ببعت السؤال وإجابتك للموديل)');
    chrome.runtime.sendMessage({ type: 'mr1:ai-explain', prompt: this.buildExplainPrompt(entries) }, (res) => {
      if (chrome.runtime.lastError) {
        this.setExplain('خطأ: ' + chrome.runtime.lastError.message);
        return;
      }
      if (!res || !res.ok) {
        const reason = (res && res.reason) || 'غير معروف';
        this.setExplain(
          reason === 'no-key'
            ? 'مفتاح Gemini مش متسجل — احفظه الأول.'
            : `فشل الطلب: ${reason}`
        );
        this.log('الشرح فشل: ' + reason, 'err');
        return;
      }
      this.setExplain(res.text);
      entries.forEach((entry) => {
        entry.explanation = res.text;
      });
      this.log(`الشرح جاهز — ${label}`, 'ok');
    });
  },

  explainLast() {
    const entry = this.solved[0];
    if (!entry) {
      this.setExplain('لسه ماحلّتش سؤال في الجلسة دي — عبّي إجابة الأول.');
      return;
    }
    this.runExplain([entry], 'آخر سؤال');
  },

  explainAll() {
    if (!this.solved.length) {
      this.setExplain('لسه ماحلّتش أسئلة في الجلسة دي.');
      return;
    }
    this.runExplain(this.solved.slice(0, 12), `${Math.min(this.solved.length, 12)} سؤال`);
  },

  exportJson() {
    return JSON.stringify(
      {
        app: 'MR1',
        version: MR1.VERSION,
        exportedAt: new Date().toISOString(),
        site: location.hostname,
        url: location.href,
        total: this.solved.length,
        items: this.solved.map((entry) => ({
          question: entry.q,
          answer: entry.a,
          mode: entry.mode,
          solvedAt: new Date(entry.ts).toISOString(),
          explanation: entry.explanation || '',
        })),
      },
      null,
      2
    );
  },

  async copyJson() {
    if (!this.solved.length) {
      this.setExplain('مفيش حاجة أصدّرها لسه — حل سؤال الأول.');
      return;
    }
    const ok = await MR1.copyText(this.exportJson());
    this.log(ok ? 'JSON اتنسخ — الصقه في ملف أو في Note' : 'المتصفح منع النسخ', ok ? 'ok' : 'err');
  },

  downloadJson() {
    if (!this.solved.length) {
      this.setExplain('مفيش حاجة أصدّرها لسه — حل سؤال الأول.');
      return;
    }
    const blob = new Blob([this.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mr1-${location.hostname}-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },

  /** يحوّل نص الطابور لمصفوفة إجابات */
  parseQueue(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    if (/\n\s*-{3,}\s*\n/.test(raw) || /^\s*-{3,}\s*\n/.test(raw)) {
      return raw
        .split(/\n\s*-{3,}\s*\n/)
        .map((chunk) => chunk.trim())
        .filter(Boolean);
    }
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  },

  setQueueStatus(text, hint) {
    const status = this.el('queueStatus');
    const hintEl = this.el('queueHint');
    if (status) status.textContent = text;
    if (hint && hintEl) hintEl.textContent = hint;
  },

  async startQueue() {
    if (this.queueRunning) {
      this.stopQueue('اتوقف بطلبك');
      return;
    }
    const items = this.parseQueue(this.el('queue') ? this.el('queue').value : '');
    if (!items.length) {
      this.log('الطابور فاضي — الصق الإجابات الأول', 'err');
      this.setQueueStatus('الطابور فاضي');
      return;
    }

    this.queueItems = items;
    this.queueIndex = 0;
    this.queueRunning = true;
    const btn = this.el('btnQueue');
    if (btn) btn.textContent = 'شغّال… (دوس إيقاف)';
    this.log(`الطابور بدأ: ${items.length} إجابة`, 'ok');

    // لازم السؤال الحالي يكون مقروء
    if (!this.question || !this.question.text) await this.capture(false);

    await this.runQueue();
  },

  stopQueue(reason) {
    this.queueRunning = false;
    const btn = this.el('btnQueue');
    if (btn) btn.textContent = 'ابدأ الطابور';
    if (reason) this.log(reason, 'dim');
    this.setQueueStatus(`${this.queueIndex || 0} / ${(this.queueItems || []).length}`);
  },

  async runQueue() {
    const settings = { ...this.settings, autoCaptureNext: true };
    const total = this.queueItems.length;

    while (this.queueRunning && this.queueIndex < total) {
      const answer = this.queueItems[this.queueIndex];
      const position = this.queueIndex + 1;
      this.setQueueStatus(`بعبّي ${position} / ${total}`, 'سطر = إجابة · --- = فاصل');
      this.setStatus(`طابور ${position}/${total}`, 'busy');

      const before = (this.question && this.question.text) || '';
      const result = await MR1.runner.fillAndNext(this.profile, settings, answer, before);

      if (!result.ok) {
        this.log(`وقفت عند ${position}: ${result.detail && result.detail.reason ? result.detail.reason : 'فشل التعبئة'}`, 'err');
        this.setStatus('الطابور وقف', 'err');
        this.stopQueue(`الطابور وقف عند ${position} من ${total}`);
        return;
      }

      this.queueIndex = position;
      this.recordSolved(before, answer, result.detail && result.detail.mode ? result.detail.mode : 'none');
      if (result.after && result.after.question) {
        const nextText = result.after.question.text || '';
        this.question = result.after.question;
        this.renderQuestion();

        // لو الصفحة مابدلتش خالص بعد «التالي» → وقوف آمن
        if (nextText && before && MR1.normalize(nextText) === MR1.normalize(before)) {
          this.log('الصفحة مابدلتش بعد «التالي» — وقفت (يمكن خلصت أو الزرار مش شغال)', 'err');
          this.setStatus('الطابور وقف — الصفحة ثابتة', 'err');
          this.stopQueue(`الطابور وقف عند ${position} من ${total}`);
          return;
        }
      } else if (!result.next || !result.next.ok) {
        this.log(result.next ? result.next.reason || 'مالقيتش زرار التالي' : 'مالقيتش زرار التالي', 'err');
        this.stopQueue(`الطابور وقف عند ${position} من ${total} — مفيش «التالي»`);
        return;
      }

      this.setQueueStatus(`${this.queueIndex} / ${total}`);
      await MR1.sleep(Math.max(80, settings.stepDelay || 200));
    }

    if (this.queueRunning) {
      this.log(`خلص الطابور: ${this.queueIndex} / ${total}`, 'ok');
      this.setStatus('الطابور خلص ✔', 'ok');
      this.stopQueue(`خلص الطابور: ${this.queueIndex} / ${total}`);
    }
  },

  /** يفتح وضع الالتقاط ويحدّث الملف بعد كل عنصر */
  startPicker() {
    if (!MR1.picker) {
      this.log('ملف الالتقاط مش محمّل — أعد تحميل الصفحة', 'err');
      return;
    }
    this.host.style.display = 'none';
    this.log('وضع الالتقاط: اضغط على السؤال، الكود، الاختيارات، الأزرار', 'dim');
    MR1.picker.start((profile) => {
      this.profile = profile;
      this.renderMeta();
    });
  },

  /** وضع سريع: تأخير قليل + التقاط السؤال اللي بعده تلقائي */
  async fastMode() {
    const isFast = (this.settings.stepDelay || 0) <= 150;
    await this.saveSettings({ stepDelay: isFast ? 420 : 120, autoCaptureNext: true });
    this.log(isFast ? 'رجع للوضع العادي' : 'وضع سريع: 120ms + التالي تلقائي', 'ok');
  },

  async capture(announce) {
    if (this.busy) return;
    this.busy = true;
    this.setStatus('بقرأ السؤال…', 'busy');
    try {
      const res = await MR1.runner.capture(this.profile, this.settings);
      this.question = res.question;
      this.renderQuestion();
      if (announce) {
        if (!res.question.text) this.log('مالقيتش سؤال — اضبط الـ selectors', 'err');
        else if (res.copied) this.log('السؤال اتنسخ للحافظة ✔', 'ok');
        else this.log('السؤال مقروء (النسخ مش مسموح)', 'dim');
      }
      this.setStatus(res.question.text ? 'السؤال جاهز' : 'مالقيتش سؤال', res.question.text ? 'ok' : 'err');
      return res;
    } finally {
      this.busy = false;
    }
  },

  async doFill(advance) {
    if (this.busy || this.queueRunning) return;
    const ta = this.el('answer');
    const answer = ta ? ta.value : '';
    const questionText = this.question && this.question.text ? this.question.text : '';
    if (!answer.trim()) {
      this.setStatus('اكتب أو الصق الإجابة الأول', 'err');
      ta.focus();
      return;
    }

    this.busy = true;
    this.setButtons(false);
    this.setStatus('بعبي الإجابة…', 'busy');
    try {
      if (advance) {
        const res = await MR1.runner.fillAndNext(this.profile, this.settings, answer, questionText);
        if (!res.ok) {
          this.log(`فشل التعبئة: ${res.detail.reason || '؟'}`, 'err');
          this.setStatus('التعبئة فشلت', 'err');
          return;
        }
        this.recordSolved(questionText, answer, res.detail.mode);
        this.log(`اتعبّت (${MODE_AR[res.detail.mode] || res.detail.mode}${res.detail.matched ? ': ' + res.detail.matched.join(' / ') : ''})`, 'ok');
        if (res.next) {
          if (res.next.ok) this.log(res.next.dryRun ? `[تجريبي] زرار: ${res.next.label}` : `ضغطت: ${res.next.label}`, res.next.dryRun ? 'dim' : 'ok');
          else this.log(res.next.reason || 'مالقيتش زرار التالي', 'err');
        }
        if (res.after) {
          this.question = res.after.question;
          this.renderQuestion();
          if (ta) ta.value = '';
          this.log(res.after.copied ? 'السؤال الجديد اتنسخ ✔' : 'السؤال الجديد اتقرأ', 'ok');
          this.setStatus('السؤال الجديد جاهز', 'ok');
        } else {
          this.setStatus('اتعبّت — التالي يدوي', 'ok');
        }
      } else {
        const res = await MR1.runner.fill(this.profile, this.settings, answer, questionText);
        if (res.ok) {
          this.recordSolved(questionText, answer, res.mode);
          this.log(`اتعبّت (${MODE_AR[res.mode] || res.mode}${res.matched ? ': ' + res.matched.join(' / ') : ''})`, 'ok');
          this.setStatus('اتعبّت ✔', 'ok');
        } else {
          this.log(`التعبئة فشلت: ${res.reason}`, 'err');
          this.setStatus('التعبئة فشلت', 'err');
        }
      }
    } catch (err) {
      this.log('خطأ: ' + (err && err.message ? err.message : String(err)), 'err');
      this.setStatus('خطأ غير متوقع', 'err');
    } finally {
      this.busy = false;
      this.setButtons(true);
    }
  },

  async doSubmit() {
    if (this.busy || this.queueRunning) return;
    const s = this.settings || MR1.DEFAULT_SETTINGS;
    if (s.confirmSubmit) {
      const ok = window.confirm('متأكد إنك عايز تضغط زرار الإرسال/التسليم النهائي؟');
      if (!ok) {
        this.log('الإرسال اتلغى', 'dim');
        return;
      }
    }
    this.busy = true;
    this.setButtons(false);
    this.setStatus('بضغط الإرسال…', 'busy');
    try {
      const res = await MR1.runner.submit(this.profile, this.settings);
      if (res.ok) {
        this.log(res.dryRun ? `[تجريبي] زرار: ${res.label}` : `اتضغط: ${res.label}`, res.dryRun ? 'dim' : 'ok');
        this.setStatus('اترسل ✔', 'ok');
      } else {
        this.log(res.reason, 'err');
        this.setStatus('مالقيتش زرار الإرسال', 'err');
      }
    } finally {
      this.busy = false;
      this.setButtons(true);
    }
  },

  setButtons(enabled) {
    ['btnFill', 'btnFillNext', 'btnSubmit', 'btnRecapture'].forEach((id) => {
      const b = this.el(id);
      if (b) b.disabled = !enabled;
    });
    const pick = this.el('btnPick');
    if (pick) pick.disabled = !enabled;
  },
};

/* اختصار عام: Alt+Shift+M */
window.addEventListener(
  'keydown',
  (e) => {
    if (e.altKey && e.shiftKey && (e.key === 'M' || e.key === 'm' || e.code === 'KeyM')) {
      e.preventDefault();
      MR1.panel.toggle();
    }
  },
  true
);
