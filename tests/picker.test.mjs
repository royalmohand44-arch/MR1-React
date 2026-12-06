/**
 * اختبار وضع الالتقاط الحي: ضغطة على عنصر → selector → ملف موقع محفوظ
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
    <div class="question-box">空欄を埋めてコードを完成させよう</div>
    <div class="code-block"><pre>let total = <input type="text">;</pre></div>
    <label class="opt"><input type="radio" name="a"> A) 10</label>
    <label class="opt"><input type="radio" name="a"> B) 0</label>
    <button class="next">次へ</button>
    <button class="submit">送信</button>
  </main>
</body></html>`;

const dom = new JSDOM(HTML, { url: 'https://me-portal.qureo.education/lesson/7', pretendToBeVisual: true });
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
  runtime: { sendMessage: (_m, cb) => cb && cb(), lastError: null, getManifest: () => ({ version: '1.0.0' }) },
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

for (const file of ['core.js', 'profiles.js', 'extract.js', 'fill.js', 'click.js', 'picker.js']) {
  vm.runInContext(lib(file), context, { filename: file });
}

const MR1 = vm.runInContext('globalThis.MR1', context);
const settle = (ms = 30) => new Promise((r) => setTimeout(r, ms));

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

const clickOn = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));

console.log('\nMR1 — وضع الالتقاط الحي\n');

await check('البدء بيفتح شريط الالتقاط ويجهّز ملف موقع', async () => {
  await MR1.picker.start();
  assert(MR1.picker.active, 'الوضع مش نشط');
  const host = window.document.getElementById('mr1-picker');
  assert(host && host.shadowRoot, 'شريط الالتقاط مش موجود');
  const profiles = store.mr1_profiles || [];
  assert(profiles.length === 1, `عدد الملفات: ${profiles.length}`);
  assert(profiles[0].urlPattern.includes('me-portal.qureo.education'), 'نمط الرابط غلط');
});

await check('الضغط على السؤال بيحفظ selector صحيح', async () => {
  const question = window.document.querySelector('.question-box');
  clickOn(question);
  await settle();

  const profile = MR1.picker.profile;
  assert(profile.questionSelectors.length >= 1, 'مفيش selector للسؤال');
  const selector = profile.questionSelectors[0];
  assert(
    window.document.querySelector(selector) === question,
    `الـ selector ${selector} مش بيرجّع نفس العنصر`
  );
  const saved = (store.mr1_profiles || [])[0];
  assert(saved.questionSelectors.includes(selector), 'الملف ماحفظش الـ selector');
});

await check('الضغط على محرر الكود بيسجّل خانة الإجابة', async () => {
  const editor = window.document.querySelector('input[type="text"]');
  clickOn(editor);
  await settle();
  const selectors = MR1.picker.profile.answerInputSelectors;
  assert(selectors.length >= 1, 'مفيش selector للإجابة');
  assert(window.document.querySelector(selectors[0]) === editor, 'selector الإجابة غلط');
});

await check('الضغط على «次へ» بيسجّله كزرار تالي', async () => {
  const nextBtn = window.document.querySelector('.next');
  MR1.picker.slot = 'nextButtonSelectors';
  clickOn(nextBtn);
  await settle();
  const selectors = MR1.picker.profile.nextButtonSelectors;
  assert(selectors.length >= 1, 'مفيش selector للتالي');
  assert(window.document.querySelector(selectors[0]) === nextBtn, 'selector التالي غلط');
});

await check('الملف المحفوظ بيكسب على المدمج في اختيار الملف', async () => {
  const profiles = await MR1.loadProfiles();
  const picked = MR1.pickProfile(profiles, 'https://me-portal.qureo.education/lesson/9');
  assert(picked.id.startsWith('site_'), `الملف المختار: ${picked.id}`);
});

await check('الإنهاء بيشيل الشريط ويرجّع العنصر لحالته', async () => {
  MR1.picker.stop();
  assert(!MR1.picker.active, 'الوضع لسه نشط');
  assert(!window.document.getElementById('mr1-picker'), 'الشريط لسه موجود');
});

console.log(`\n${passed} نجحت، ${failures.length} فشلت\n`);
process.exit(failures.length ? 1 : 0);
