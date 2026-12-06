/**
 * اختبار «الطابور الأوتوماتيك»: يعبّي → يضغط التالي → يقرأ السؤال الجديد → يكرّر
 * وبيقف بأمان لو الصفحة مابدلتش.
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
    <div class="question" id="q">質問 1: 次の出力は？</div>
    <label><input type="radio" name="a"> A) 1</label>
    <label><input type="radio" name="a"> B) 2</label>
    <label><input type="radio" name="a"> C) 3</label>
    <button class="next">次へ</button>
    <button class="submit">送信</button>
  </main>
</body></html>`;

const dom = new JSDOM(HTML, { url: 'https://me-portal.qureo.education/lesson/1', pretendToBeVisual: true });
const { window } = dom;
let offset = 0;
window.Element.prototype.getBoundingClientRect = () => {
  offset += 5;
  return { x: 0, y: offset, top: offset, left: 0, width: 300, height: 24, right: 300, bottom: offset + 24, toJSON: () => ({}) };
};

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
  runtime: { sendMessage: (_m, cb) => cb && cb(), lastError: null, getManifest: () => ({ version: '1.2.0' }) },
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
const qureo = MR1.DEFAULT_PROFILES.find((p) => p.id === 'qureo');
const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));

// صفحة بتتغير لما تضغط «次の問題へ»
let step = 1;
let advance = true;
let nextClicks = 0;
const q = window.document.getElementById('q');
window.document.querySelector('.next').addEventListener('click', () => {
  nextClicks += 1;
  if (!advance) return;
  step += 1;
  q.textContent = `質問 ${step}: 次の出力は？`;
  window.document.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
});

let checkedCount = 0;
window.document.querySelectorAll('input[type="radio"]').forEach((r) =>
  r.addEventListener('click', () => { checkedCount += 1; })
);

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

console.log('\nMR1 — الطابور الأوتوماتيك\n');

await MR1.panel.init({ profile: qureo, settings: { ...MR1.DEFAULT_SETTINGS, stepDelay: 0 } });
MR1.panel.open();
await settle(80);

const shadow = () => MR1.panel.host.shadowRoot;

await check('الطابور بيمشي لوحده على 3 أسئلة', async () => {
  shadow().getElementById('queue').value = 'A\nB\nC';
  await MR1.panel.startQueue();
  await settle(60);
  assert(MR1.panel.queueIndex === 3, `عدد اللي اتعمل: ${MR1.panel.queueIndex}`);
  assert(nextClicks === 3, `عدد ضغطات التالي: ${nextClicks}`);
  assert(step === 4, `السؤال الحالي: ${step}`);
  const log = shadow().getElementById('log').textContent;
  assert(log.includes('خلص الطابور'), `السجل: ${log}`);
});

await check('الاختيار الصح بيتعلّم في كل سؤال', () => {
  assert(checkedCount >= 3, `عدد مرات تعليم الاختيار: ${checkedCount}`);
});

await check('الطابور بيقف بأمان لو الصفحة مابدلتش', async () => {
  advance = false;
  q.textContent = '質問 ثابتة: ما الذي يتكرر؟';
  MR1.panel.question = null;
  shadow().getElementById('queue').value = 'B\nC';
  await MR1.panel.startQueue();
  await settle(80);
  assert(MR1.panel.queueRunning === false, 'الطابور لسه شغال');
  assert(MR1.panel.queueIndex === 1, `الوقوف عند: ${MR1.panel.queueIndex}`);
  const log = shadow().getElementById('log').textContent;
  assert(log.includes('مابدلتش'), `السجل: ${log.slice(0, 120)}`);
});

await check('الإيقاف اليدوي بيوقف فورًا', async () => {
  advance = true;
  MR1.panel.queueRunning = true;
  MR1.panel.stopQueue('اتوقف بطلبك');
  assert(MR1.panel.queueRunning === false, 'لسه شغال بعد الإيقاف');
  const btn = shadow().getElementById('btnQueue');
  assert(btn.textContent.includes('ابدأ'), `نص الزرار: ${btn.textContent}`);
});

await check('تحليل الطابور بيفصل الأكواد بـ ---', () => {
  const items = MR1.panel.parseQueue('a = 1\nprint(a)\n---\nb = 2\nprint(b)');
  assert(items.length === 2, `عدد العناصر: ${items.length}`);
  assert(items[0].includes('print(a)') && items[1].includes('print(b)'), 'الفصل غلط');
  assert(MR1.panel.parseQueue('A\nB\nC').length === 3, 'السطور مش بتتفصل');
  assert(MR1.panel.parseQueue('   ').length === 0, 'النص الفاضي لازم يرجّع مصفوفة فاضية');
});

MR1.panel.stopClipboardWatch?.();

console.log(`\n${passed} نجحت، ${failures.length} فشلت\n`);
process.exit(failures.length ? 1 : 0);
