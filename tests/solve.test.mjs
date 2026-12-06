/**
 * اختبار: التقاط الإجابات من الحافظة تلقائيًا + الشرح بعد الحل + تصدير JSON
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lib = (name) => readFileSync(join(root, 'extension', 'lib', name), 'utf8');

const HTML = `<!doctype html><html lang="ja"><body>
  <main>
    <div class="question">質問: 次の出力は？</div>
    <label><input type="radio" name="a"> A) 1</label>
    <label><input type="radio" name="a"> B) 2</label>
    <button class="next">次へ</button>
  </main>
</body></html>`;

const dom = new JSDOM(HTML, { url: 'https://me-portal.qureo.education/lesson/9', pretendToBeVisual: true });
const { window } = dom;
let offset = 0;
window.Element.prototype.getBoundingClientRect = () => {
  offset += 5;
  return { x: 0, y: offset, top: offset, left: 0, width: 300, height: 24, right: 300, bottom: offset + 24, toJSON: () => ({}) };
};

// حافظة وهمية
let clipboard = '';
const clipboardMock = {
  readText: async () => clipboard,
  writeText: async (value) => {
    clipboard = String(value);
  },
};
Object.defineProperty(window.navigator, 'clipboard', { value: clipboardMock, configurable: true });

let advanceQuestion = false;
let nextClicks = 0;
window.document.querySelector('.next').addEventListener('click', () => {
  nextClicks += 1;
  if (!advanceQuestion) return;
  const node = window.document.querySelector('.question');
  node.textContent = node.textContent.replace(/ \|تحديث.*$/, '') + ' |تحديث ' + nextClicks;
});

const store = {};
const aiCalls = [];
const chromeMock = {
  storage: {
    local: {
      get: (keys, cb) => {
        const result = {};
        if (typeof keys === 'string') result[keys] = store[keys];
        else if (Array.isArray(keys)) keys.forEach((k) => { result[k] = store[k]; });
        if (typeof cb === 'function') cb(result);
        return Promise.resolve(result);
      },
      set: (obj, cb) => {
        Object.assign(store, obj);
        if (typeof cb === 'function') cb();
        return Promise.resolve();
      },
    },
    onChanged: { addListener: () => {} },
  },
  runtime: {
    lastError: null,
    getManifest: () => ({ version: '1.3.0' }),
    sendMessage: (msg, cb) => {
      if (msg && msg.type === 'mr1:ai-explain') {
        aiCalls.push(msg.prompt);
        if (typeof cb === 'function') cb({ ok: true, text: 'شرح تجريبي: typeof null بيرجّع object.' });
        return;
      }
      if (typeof cb === 'function') cb({ ok: true });
    },
  },
};

const context = vm.createContext({
  window,
  document: window.document,
  location: window.location,
  navigator: window.navigator,
  getComputedStyle: window.getComputedStyle.bind(window),
  Event: window.Event,
  InputEvent: window.InputEvent,
  MouseEvent: window.MouseEvent,
  KeyboardEvent: window.KeyboardEvent,
  PointerEvent: window.MouseEvent,
  HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement,
  HTMLTextAreaElement: window.HTMLTextAreaElement,
  Blob: window.Blob,
  URL: window.URL,
  Node: window.Node,
  CSS: window.CSS?.escape ? window.CSS : { escape: (v) => String(v).replace(/([^\w-])/g, '\\$1') },
  chrome: chromeMock,
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
});

for (const file of ['core.js', 'profiles.js', 'extract.js', 'fill.js', 'click.js', 'runner.js', 'picker.js', 'panel.js']) {
  vm.runInContext(lib(file), context, { filename: file });
}

const MR1 = vm.runInContext('globalThis.MR1', context);
const generic = MR1.DEFAULT_PROFILES.find((p) => p.id === 'generic');
const settle = (ms = 50) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
const failures = [];
const check = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg || 'assertion failed');
};

console.log('\nMR1 — الحافظة + الشرح + JSON\n');

await MR1.panel.init({
  profile: generic,
  settings: { ...MR1.DEFAULT_SETTINGS, stepDelay: 0, clipboardWatch: true, ai: { provider: 'gemini', apiKey: 'test-key', model: 'gemini-2.0-flash' } },
});
MR1.panel.open();
await settle(120);
const shadow = () => MR1.panel.host.shadowRoot;

await check('مراقب الحافظة بيشتغل مع فتح اللوحة', () => {
  assert(MR1.panel._clipTimer, 'المراقب مش شغال');
});

await check('إجابة منسوخة بتدخل الطابور لوحدها', async () => {
  clipboard = 'B';
  await settle(1500);
  const queue = shadow().getElementById('queue').value;
  assert(queue.includes('B'), `الطابور: ${queue}`);
});

await check('إجابة تانية بتتضاف كسطر جديد من غير تكرار', async () => {
  clipboard = 'A';
  await settle(1500);
  const queue = shadow().getElementById('queue').value;
  assert(queue.split('\n').filter(Boolean).length === 2, `الطابور: ${queue}`);
  clipboard = 'A';
  await settle(1400);
  const again = shadow().getElementById('queue').value;
  assert(again === queue, 'اتضافت نسخة مكررة');
});

await check('الإجابة المتعددة الأسطر بتتضاف بفاصل ---', () => {
  MR1.panel.appendToQueue('def f():\n    return 1');
  const queue = shadow().getElementById('queue').value;
  assert(queue.includes('\n---\n'), 'مفيش فاصل للكود');
  const items = MR1.panel.parseQueue(queue);
  assert(items.length === 3, `عدد الإجابات: ${items.length}`);
});

await check('كل سؤال بيتسجل بعد الحل', async () => {
  shadow().getElementById('answer').value = 'B';
  await MR1.panel.doFill(false);
  await settle(80);
  assert(MR1.panel.solved.length >= 1, 'مفيش تسجيل');
  assert(shadow().getElementById('solvedCount').textContent.includes('1'), 'العداد مش متحدّث');
});

await check('الشرح بيطلب من الموديل ويظهر في اللوحة', async () => {
  MR1.panel.explainLast();
  await settle(80);
  const out = shadow().getElementById('explainOut').textContent;
  assert(out.includes('شرح تجريبي'), `الناتج: ${out}`);
  assert(aiCalls.length === 1, 'الطلب مش اتبعت');
  assert(aiCalls[0].includes('السؤال'), 'البرومبت مش فيه السؤال');
});

await check('تنبيه لو مفيش مفتاح', async () => {
  MR1.panel.settings = { ...MR1.panel.settings, ai: { ...MR1.panel.settings.ai, apiKey: '' } };
  MR1.panel.explainLast();
  await settle(50);
  const out = shadow().getElementById('explainOut').textContent;
  assert(out.includes('مفتاح'), `الناتج: ${out}`);
});

await check('JSON بيحتوي السؤال والإجابة والشرح', () => {
  MR1.panel.solved[0].explanation = 'شرح تجريبي';
  const json = JSON.parse(MR1.panel.exportJson());
  assert(json.items.length >= 1, 'مفيش عناصر');
  assert(json.items[0].question.length > 0, 'السؤال ناقص');
  assert(json.items[0].answer.includes('B'), 'الإجابة ناقصة');
  assert(json.items[0].explanation.includes('شرح'), 'الشرح ناقص');
  assert(json.site.includes('qureo'), 'الموقع ناقص');
});

await check('نسخ JSON بيستخدم الحافظة', async () => {
  clipboard = '';
  await MR1.panel.copyJson();
  await settle(30);
  assert(clipboard.includes('"items"'), 'الـ JSON مش في الحافظة');
});

await check('زر «تلميح» بيبعت السؤال بقواعد صارمة — ومابيعبّيش حاجة', async () => {
  MR1.panel.settings = { ...MR1.panel.settings, ai: { ...MR1.panel.settings.ai, apiKey: 'test-key' } };
  window.document.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
  shadow().getElementById('answer').value = '';
  const before = aiCalls.length;
  shadow().getElementById('btnHint').click();
  await settle(90);
  assert(aiCalls.length === before + 1, 'الطلب مش اتبعت');
  const prompt = aiCalls[aiCalls.length - 1];
  assert(prompt.includes('次の出力'), 'السؤال مش جوه البرومبت');
  assert(prompt.includes('ممنوع تكتب الكود النهائي'), 'مفيش قواعد صارمة');
  assert(shadow().getElementById('answer').value === '', 'خانة الإجابة اتعبّت من التلميح!');
  assert(![...window.document.querySelectorAll('input[type="radio"]')].some((r) => r.checked), 'التلميح اختار اختيار!');
});

await check('زر «راجع إجابتي» بيرفض لو الخانة فاضية', async () => {
  const before = aiCalls.length;
  shadow().getElementById('btnReview').click();
  await settle(60);
  assert(aiCalls.length === before, 'اتبعت طلب من غير إجابة');
  assert(shadow().getElementById('explainOut').textContent.includes('فاضية'), 'مفيش تنبيه');
});

await check('زر «راجع إجابتي» بيبعت الإجابة للمراجعة', async () => {
  shadow().getElementById('answer').value = 'console.log(2)';
  const before = aiCalls.length;
  shadow().getElementById('btnReview').click();
  await settle(70);
  assert(aiCalls.length === before + 1, 'الطلب مش اتبعت');
  const prompt = aiCalls[aiCalls.length - 1];
  assert(prompt.includes('console.log(2)'), 'الإجابة مش جوه البرومبت');
  assert(prompt.includes('ماتكتبش كود كامل بديل'), 'مفيش قاعدة منع الحل الكامل');
});

await check('تشغيل فوري: أول ما تنسخ إجابة تتعبّى ويعدّي لوحده', async () => {
  shadow().getElementById('queue').value = '';
  MR1.panel.settings = { ...MR1.panel.settings, autoRunClipboard: true, stepDelay: 0 };
  window.document.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
  advanceQuestion = true;
  nextClicks = 0;
  const beforeQuestion = window.document.querySelector('.question').textContent;

  MR1.panel._lastClip = null; // كأنه نسخ جديد
  clipboard = 'B';
  await settle(3400);

  const radios = [...window.document.querySelectorAll('input[type="radio"]')];
  assert(radios[1].checked, 'الاختيار مش متعلّم بعد النسخ');
  assert(nextClicks >= 1, 'ماضغطش «التالي»');
  assert(window.document.querySelector('.question').textContent !== beforeQuestion, 'السؤال مابدلتش');
  assert(MR1.panel.queueRunning === false, 'الطابور لسه شغال');
  advanceQuestion = false;
});

await check('من غير الخيار ده: النسخ مابيشغّلش حاجة', async () => {
  MR1.panel.settings = { ...MR1.panel.settings, autoRunClipboard: false, stepDelay: 0 };
  await settle(600); // نسيب أي تشغيل سابق يخلص
  shadow().getElementById('queue').value = '';
  nextClicks = 0;
  MR1.panel._lastClip = null;
  clipboard = 'A';
  await settle(1500);
  assert(nextClicks === 0, 'اشتغل من غير ما الخيار يتفعّل');
  assert(shadow().getElementById('queue').value.includes('A'), 'الإجابة مش في الطابور');
});

MR1.panel.stopClipboardWatch();

console.log(`\n${passed} نجحت، ${failures.length} فشلت\n`);
process.exit(failures.length ? 1 : 0);
