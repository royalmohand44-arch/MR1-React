/**
 * Smoke test للوحة MR1 جوه jsdom: تحميل، التقاط السؤال، تعبئة، وسجل.
 * الهدف إننا نمسك أي خطأ runtime في panel.js قبل ما يظهر في المتصفح.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lib = (name) => readFileSync(join(root, 'extension', 'lib', name), 'utf8');

const HTML = `<!doctype html><html lang="ar" dir="rtl"><body>
  <main><div class="quiz-card">
    <div class="question">إيه ناتج typeof null في JavaScript؟</div>
    <label class="option"><input type="radio" name="q"> A) null</label>
    <label class="option"><input type="radio" name="q"> B) object</label>
    <label class="option"><input type="radio" name="q"> C) undefined</label>
  </div>
  <button class="next-btn">التالي</button></main>
</body></html>`;

const dom = new JSDOM(HTML, { url: 'https://quiz.example.com/q/3', pretendToBeVisual: true, virtualConsole: new (await import('jsdom')).VirtualConsole() });
const { window } = dom;

let offset = 0;
window.Element.prototype.getBoundingClientRect = function () {
  offset += 5;
  return { x: 0, y: offset, top: offset, left: 0, width: 300, height: 24, right: 300, bottom: offset + 24, toJSON: () => ({}) };
};
window.confirm = () => true;

const store = {};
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
  runtime: { sendMessage: (_msg, cb) => cb && cb(), lastError: null, getManifest: () => ({ version: '1.0.0' }) },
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
const settle = (ms = 25) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
const failures = [];
const check = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, message: err.message });
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg || 'assertion failed');
};

console.log('\nMR1 — اللوحة داخل الصفحة\n');

const settings = { ...MR1.DEFAULT_SETTINGS, copyQuestion: true };

await check('اللوحة بتركب في الصفحة (Shadow DOM + زرار عائم)', async () => {
  await MR1.panel.init({ profile: generic, settings });
  assert(MR1.panel.host && MR1.panel.host.isConnected, 'اللوحة مش مركّبة');
  assert(MR1.panel.host.shadowRoot, 'مفيش shadow root');
  assert(MR1.panel.bubble && MR1.panel.bubble.isConnected, 'الزرار العائم مش موجود');
});

await check('الفتح بيقرأ السؤال ويحطه في اللوحة', async () => {
  MR1.panel.open();
  await settle(60);
  const text = MR1.panel.host.shadowRoot.getElementById('question').textContent;
  assert(text.includes('typeof null'), `نص غير متوقع: ${text}`);
  const options = MR1.panel.host.shadowRoot.getElementById('options').textContent;
  assert(options.includes('object'), 'الاختيارات مش معروضة');
});

await check('التعبئة من خانة الإجابة بتعلّم الاختيار الصح', async () => {
  const shadow = MR1.panel.host.shadowRoot;
  shadow.getElementById('answer').value = 'B';
  await MR1.panel.doFill(false);
  await settle();
  const radios = window.document.querySelectorAll('input[type="radio"]');
  assert(radios[1].checked, 'الاختيار B مش متعلّم');
  const log = shadow.getElementById('log').textContent;
  assert(log.includes('اتعبّت'), `السجل: ${log}`);
});

await check('التعبئة + التالي بتضغط زرار «التالي»', async () => {
  const shadow = MR1.panel.host.shadowRoot;
  let clicks = 0;
  window.document.querySelector('.next-btn').addEventListener('click', () => { clicks += 1; });
  shadow.getElementById('answer').value = 'C';
  MR1.panel.settings = { ...settings, autoCaptureNext: true, stepDelay: 0 };
  await MR1.panel.doFill(true);
  await settle(80);
  assert(clicks === 1, `عدد الضغطات: ${clicks}`);
  void shadow;
});

await check('وضع تجريبي مابيضغطش زرار التالي', async () => {
  let clicks = 0;
  const btn = window.document.querySelector('.next-btn');
  btn.addEventListener('click', () => { clicks += 1; });
  const res = MR1.pressButton('next', generic, { dryRun: true });
  assert(res.ok && res.dryRun, 'مفروض يرجع dryRun');
  assert(clicks === 0, 'ضغط فعلًا في الوضع التجريبي');
});

await check('إدخال فاضي مابيسببش ضغط ولا كسر', async () => {
  MR1.panel.host.shadowRoot.getElementById('answer').value = '';
  await MR1.panel.doFill(false);
  const status = MR1.panel.host.shadowRoot.getElementById('statusText').textContent;
  assert(status.includes('الصق') || status.includes('اكتب'), `الحالة: ${status}`);
});

await check('زرار ⚡ الوضع السريع بيقلل التأخير', async () => {
  const btn = MR1.panel.host.shadowRoot.getElementById('btnFast');
  MR1.panel.settings = { ...MR1.panel.settings, stepDelay: 420 }; // اختبار سابق غيّر القيمة
  btn.click();
  await settle(60);
  const saved = (store.mr1_settings || {});
  assert(Number(saved.stepDelay) === 120, `التأخير: ${saved.stepDelay}`);
});

await check('زرار 🎯 بيفتح وضع الالتقاط ويخفي اللوحة', async () => {
  MR1.panel.host.shadowRoot.getElementById('btnPick').click();
  await settle(60);
  assert(MR1.picker.active, 'وضع الالتقاط مش نشط');
  assert(MR1.panel.host.style.display === 'none', 'اللوحة لسه ظاهرة');
  MR1.picker.stop();
});

await check('الإغلاق والفتح تاني بيفضل شغال', async () => {
  MR1.panel.close();
  assert(MR1.panel.host.style.display === 'none', 'اللوحة مش اتخفت');
  MR1.panel.open();
  await settle(30);
  assert(MR1.panel.opened, 'اللوحة مش اتفتحت');
});

MR1.panel.stopClipboardWatch?.();

console.log(`\n${passed} نجحت، ${failures.length} فشلت\n`);
process.exit(failures.length ? 1 : 0);
