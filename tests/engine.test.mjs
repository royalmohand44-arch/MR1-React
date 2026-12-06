/**
 * اختبارات محرّك MR1 (بدون متصفح) — بتشغّل ملفات الإضافة نفسها جوه jsdom
 * التشغيل: npm test
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lib = (name) => readFileSync(join(root, 'extension', 'lib', name), 'utf8');

const QUIZ_HTML = `<!doctype html><html lang="ar" dir="rtl"><body>
  <nav><a href="/">الرئيسية</a><a href="/help">مساعدة</a></nav>
  <main>
    <div class="quiz-card">
      <div class="meta">سؤال 3 من 10</div>
      <div class="question">إيه ناتج التعبير التالي في JavaScript؟ typeof null</div>
      <div class="options">
        <label class="option"><input type="radio" name="q" value="a"> A) "null"</label>
        <label class="option"><input type="radio" name="q" value="b"> B) "object"</label>
        <label class="option"><input type="radio" name="q" value="c"> C) "undefined"</label>
        <label class="option"><input type="radio" name="q" value="d"> D) ReferenceError</label>
      </div>
      <div class="footer"><button class="btn-next">التالي</button><button class="btn-submit">إرسال</button></div>
    </div>
  </main>
</body></html>`;

const CODE_HTML = `<!doctype html><html><body>
  <h1>اكتب دالة بتجمع رقمين</h1>
  <textarea id="code"></textarea>
  <button>Check</button>
</body></html>`;

function makeWorld(html, url = 'https://example.com/quiz') {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;

  // jsdom مابيحسبش layout — بنعمل مستطيلات وهمية عشان MR1.visible تشتغل
  let offset = 0;
  window.Element.prototype.getBoundingClientRect = function () {
    offset += 7;
    return {
      x: 0, y: offset, top: offset, left: 0, width: 320, height: 24,
      right: 320, bottom: offset + 24, toJSON() { return {}; },
    };
  };

  const sandboxGlobals = {
    window,
    document: window.document,
    location: window.location,
    navigator: window.navigator,
    getComputedStyle: window.getComputedStyle.bind(window),
    Event: window.Event,
    InputEvent: window.InputEvent,
    MouseEvent: window.MouseEvent,
    KeyboardEvent: window.KeyboardEvent,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement,
    Node: window.Node,
    chrome: { storage: { local: { get: (_k, cb) => cb({}), set: () => {} } }, runtime: { sendMessage: () => {} } },
    CSS: window.CSS?.escape ? window.CSS : { escape: (v) => String(v).replace(/([^\w-])/g, '\\$1') },
    console,
    setTimeout,
    clearTimeout,
  };

  const context = vm.createContext(sandboxGlobals);
  for (const file of ['core.js', 'profiles.js', 'extract.js', 'fill.js', 'click.js']) {
    vm.runInContext(lib(file), context, { filename: file });
  }
  // MR1 بقت على الـ context
  const MR1 = vm.runInContext('globalThis.MR1', context);
  return { window, document: window.document, MR1, context };
}

let passed = 0;
const failures = [];
const check = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push({ name, message: err.message });
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
};
const assert = (cond, message) => {
  if (!cond) throw new Error(message || 'assertion failed');
};
const eq = (actual, expected, message) => {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${message || 'different'} — expected ${b}, got ${a}`);
};

console.log('\nMR1 — محرّك الاستخراج والتعبئة\n');

/* ---------- استخراج ---------- */
{
  const { MR1 } = makeWorld(QUIZ_HTML);
  const generic = MR1.DEFAULT_PROFILES.find((p) => p.id === 'generic');
  const result = MR1.extractQuestion(generic);

  check('يقرأ نص السؤال من الـ selectors', () => {
    assert(result.text.includes('typeof null'), `نص غير متوقع: ${result.text}`);
    assert(result.text.includes('سؤال 3 من 10') || result.text.includes('ناتج'), 'السؤال مش مكتمل');
  });

  check('يقرأ 4 اختيارات بنصوصها', () => {
    eq(result.options.length, 4, 'عدد الاختيارات');
    assert(result.options[1].text.includes('object'), `نص الاختيار التاني: ${result.options[1].text}`);
  });

  check('يناوب للاستنتاج التلقائي لو الـ selectors فاضية', () => {
    const empty = { ...generic, questionSelectors: [] };
    const res = MR1.extractQuestion(empty);
    assert(res.source === 'heuristic', 'لازم يستخدم heuristic');
    assert(res.text.includes('typeof null'), `نص غير متوقع: ${res.text}`);
  });

  check('buildPrompt بيرقّم الاختيارات', () => {
    const prompt = MR1.buildPrompt(result, true);
    assert(prompt.includes('B)'), 'لازم يرقّم بـ B');
    assert(prompt.includes('typeof null'), 'لازم يحتوي السؤال');
  });
}

/* ---------- تحليل الإجابة ---------- */
{
  const { MR1 } = makeWorld(QUIZ_HTML);

  check('parseAnswer: حرف واحد', () => {
    const res = MR1.parseAnswer('B');
    eq(res.kind, 'letters');
    eq(res.letters, ['B']);
  });

  check('parseAnswer: متعدد B,C', () => {
    const res = MR1.parseAnswer('B,C');
    eq(res.kind, 'letters');
    eq(res.letters, ['B', 'C']);
  });

  check('parseAnswer: صيغة "B) object"', () => {
    const res = MR1.parseAnswer('B) "object"');
    eq(res.kind, 'letters');
    eq(res.letters, ['B']);
  });

  check('parseAnswer: حرف عربي "ب"', () => {
    const res = MR1.parseAnswer('ب');
    eq(res.kind, 'letters');
    eq(res.letters, ['B']);
  });

  check('parseAnswer: كود متعدد الأسطر', () => {
    const res = MR1.parseAnswer('def add(a, b):\n    return a + b\n');
    eq(res.kind, 'code');
    assert(res.text.includes('return a + b'), 'الكود مش محفوظ صح');
  });

  check('parseAnswer: نص عادي', () => {
    const res = MR1.parseAnswer('الاجابة هي object');
    eq(res.kind, 'text');
  });

  check('parseAnswer: نص حر بيبدأ بحرف مش اختيار', () => {
    eq(MR1.parseAnswer('A lot of things').kind, 'text');
    eq(MR1.parseAnswer('Because it is immutable').kind, 'text');
  });

  check('parseAnswer: "الإجابة: ب"', () => {
    const res = MR1.parseAnswer('الإجابة: ب');
    eq(res.kind, 'letters');
    eq(res.letters, ['B']);
  });
}

/* ---------- تعبئة الاختيارات ---------- */
{
  const { MR1, document } = makeWorld(QUIZ_HTML);
  const generic = MR1.DEFAULT_PROFILES.find((p) => p.id === 'generic');

  check('fillAnswer("B") بيعلّم الاختيار الصح', () => {
    const res = MR1.fillAnswer('B', generic);
    eq(res.mode, 'option');
    const radios = document.querySelectorAll('input[type="radio"]');
    assert(radios[1].checked, 'الاختيار التاني مش متعلّم');
    assert(!radios[0].checked && !radios[2].checked, 'اختار أكتر من واحد');
  });

  check('fillAnswer بنص الاختيار بيطابقه', () => {
    document.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
    const res = MR1.fillAnswer('"undefined"', generic);
    assert(res.mode === 'option-text' || res.mode === 'option', `mode: ${res.mode}`);
    assert(document.querySelectorAll('input[type="radio"]')[2].checked, 'اختيار C مش متعلّم');
  });

  check('fillAnswer("B object") بيطابق الاختيار B', () => {
    document.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
    const res = MR1.fillAnswer('B object', generic);
    eq(res.mode, 'option-text', 'mode');
    assert(document.querySelectorAll('input[type="radio"]')[1].checked, 'اختيار B مش متعلَم');
  });

  check('fillAnswer("4") بيختار الاختيار الرابع', () => {
    document.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
    MR1.fillAnswer('4', generic);
    assert(document.querySelectorAll('input[type="radio"]')[3].checked, 'اختيار D مش متعلّم');
  });
}

/* ---------- تعبئة الكود والنص ---------- */
{
  const { MR1, document } = makeWorld(CODE_HTML, 'https://example.com/code');
  const generic = MR1.DEFAULT_PROFILES.find((p) => p.id === 'generic');
  const code = 'def add(a, b):\n    return a + b';

  check('fillAnswer بيكتب الكود في textarea ويطلق input event', () => {
    const textarea = document.getElementById('code');
    let fired = false;
    textarea.addEventListener('input', () => { fired = true; });
    const res = MR1.fillAnswer(code, generic);
    eq(res.mode, 'code');
    assert(textarea.value.includes('return a + b'), 'الكود مش مكتوب');
    assert(fired, 'input event مش اتنفّذ — الـ frameworks مش هتشوف القيمة');
  });
}

/* ---------- الأزرار ---------- */
{
  const { MR1, document } = makeWorld(QUIZ_HTML);
  const generic = MR1.DEFAULT_PROFILES.find((p) => p.id === 'generic');

  check('بيلاقي زرار «التالي»', () => {
    const found = MR1.findButton('next', generic);
    assert(found, 'مالقاش الزرار');
    assert(found.el.textContent.includes('التالي'), 'اختار زرار غلط');
  });

  check('بيلاقي زرار «إرسال» مش «التالي»', () => {
    const found = MR1.findButton('submit', generic);
    assert(found && found.el.textContent.includes('إرسال'), `اختار: ${found && found.el.textContent}`);
  });

  check('الوضع التجريبي مابيضغطش', () => {
    let clicked = false;
    document.querySelector('.btn-next').addEventListener('click', () => { clicked = true; });
    const res = MR1.pressButton('next', generic, { dryRun: true });
    assert(res.ok && res.dryRun, 'لازم يرجع dryRun');
    assert(!clicked, 'ضغط الزرار في الوضع التجريبي!');
  });

  check('الضغط الفعلي بيوصل للزرار', () => {
    let clicked = 0;
    document.querySelector('.btn-next').addEventListener('click', () => { clicked += 1; });
    const res = MR1.pressButton('next', generic, { dryRun: false });
    assert(res.ok, 'فشل');
    eq(clicked, 1, 'عدد الضغطات');
  });
}

/* ---------- مطابقة الروابط ---------- */
{
  const { MR1 } = makeWorld(QUIZ_HTML);

  check('urlMatches: نمط بصفحة محددة', () => {
    assert(MR1.urlMatches('example.com/quiz*', 'https://example.com/quiz/3'), 'لازم يطابق');
    assert(!MR1.urlMatches('example.com/quiz*', 'https://other.com/quiz'), 'مكانش لازم يطابق');
  });

  check('pickProfile بيرجع الملف المخصص للموقع', () => {
    const profiles = MR1.DEFAULT_PROFILES;
    const picked = MR1.pickProfile(profiles, 'https://docs.google.com/forms/d/e/1/viewform');
    eq(picked.id, 'google-forms');
    const fallback = MR1.pickProfile(profiles, 'https://unknown.site/x');
    eq(fallback.id, 'generic');
  });
}

console.log(`\n${passed} نجحت، ${failures.length} فشلت\n`);
if (failures.length) process.exit(1);
