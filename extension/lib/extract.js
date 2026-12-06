/* MR1 — استخراج نص السؤال والاختيارات من الصفحة */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.NOISE_SELECTORS = [
  'nav',
  'header',
  'footer',
  'aside',
  'script',
  'style',
  'noscript',
  'button',
  'input',
  'textarea',
  'select',
  '[role="navigation"]',
  '[role="banner"]',
  '[aria-hidden="true"]',
];

MR1.readOptions = (profile) => {
  const selectors = (profile && profile.optionSelectors && profile.optionSelectors.length
    ? profile.optionSelectors
    : MR1.DEFAULT_PROFILES[0].optionSelectors
  ).slice();

  const elements = MR1.queryAll(selectors).filter(MR1.visible);
  const options = [];
  const seenInputs = new Set();
  const seenEls = new Set();

  for (const el of elements) {
    if (seenEls.has(el)) continue;
    const input = el.matches('input, [role="radio"], [role="checkbox"]')
      ? el
      : el.querySelector('input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]');
    const key = input || el;
    if (seenInputs.has(key)) continue; // الاختيار نفسه اتقرأ قبل كده (input + label)

    const text = MR1.labelOf(el) || MR1.clean(el.innerText || el.textContent);
    if (!text || text.length > 400) continue;

    seenInputs.add(key);
    seenEls.add(el);
    options.push({ el, input, text });
  }
  return options;
};

/** يحاول يلاقي منطقة السؤال بالـ heuristics لو مفيش selectors مطابقة. */
MR1.heuristicQuestion = () => {
  const anchors = Array.from(
    document.querySelectorAll('textarea, [contenteditable="true"], input[type="text"], .monaco-editor, .CodeMirror')
  ).filter(MR1.visible);

  const anchor = anchors[0];
  const anchorTop = anchor ? anchor.getBoundingClientRect().top + window.scrollY : null;

  const candidates = Array.from(
    document.querySelectorAll(
      'main *, article *, [class*="quiz"] *, [class*="question"] *, [class*="exam"] *, [class*="test"] *, div, p, h1, h2, h3, h4, h5, h6, li, blockquote'
    )
  );

  let best = null;
  let bestScore = -Infinity;

  for (const el of candidates) {
    if (el.closest(MR1.NOISE_SELECTORS.join(','))) continue;
    if (!MR1.visible(el)) continue;

    const raw = el.innerText || el.textContent || '';
    const text = MR1.clean(raw);
    if (text.length < 25 || text.length > 4000) continue;

    // نفضّل العناصر اللي فيها نص بس (مش حاوية لكل الصفحة)
    const descendants = el.querySelectorAll('*').length;
    const directText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join(' ');
    const hasOwnText = directText.trim().length > 20;
    if (!hasOwnText && descendants > 12) continue;
    if (el.querySelector('button, [role="button"], input[type="submit"]')) continue;

    let score = Math.min(text.length, 900) / 12;
    score -= descendants * 1.6;
    score += hasOwnText ? 22 : 0;
    if (/[?؟]|اختر|أكمل|اكمل|اشرح|احسب|اكتب|ما هو|ما هي|which|what|choose|select|write|explain|complete|find|output/i.test(text)) score += 30;
    if (el.matches('h1, h2, h3, h4, [role="heading"]')) score += 14;
    if (/question|prompt|statement|task|challenge|quiz/i.test(String(el.className))) score += 12;
    if (/^(اكتب|اختر|حل)/.test(text)) score += 6;
    if (anchorTop != null) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      if (top <= anchorTop + 40) score += 12;
      score -= Math.min(Math.abs(anchorTop - top) / 120, 25);
    }
    if (text.split('\n').length > 12) score -= 20;

    if (score > bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best ? MR1.clean(best.innerText || best.textContent) : '';
};

MR1.extractQuestion = (profile) => {
  const selectors = (profile && profile.questionSelectors) || [];
  let nodes = MR1.queryAll(selectors).filter(MR1.visible);
  let text = '';

  if (nodes.length) {
    // لو فيه أكتر من عنصر متطابق، نجمع النصوص القصيرة والمفيدة فقط
    text = MR1.clean(nodes.map((n) => n.innerText || n.textContent || '').join('\n'));
  }

  let source = 'selector';
  // لو الـ selector طابق، نثق فيه حتى لو النص قصير (أسئلة يابانية/رموز)
  if (!text || text.length < 3) {
    text = MR1.heuristicQuestion();
    source = 'heuristic';
  }

  const options = MR1.readOptions(profile);
  return {
    text,
    source,
    options: options.map((o) => ({ text: o.text })),
    url: location.href,
    title: document.title,
  };
};

/** يجهّز نص واحد جاهز للنسخ: السؤال + الاختيارات المرقّمة */
MR1.buildPrompt = (question, withOptions = true) => {
  const parts = [question.text || MR1.clean(document.body ? document.body.innerText : '').slice(0, 1500)];
  if (withOptions && question.options && question.options.length) {
    const letters = 'ABCDEFGHIJKLMNOP';
    parts.push(question.options.map((o, i) => `${letters[i] || i + 1}) ${o.text}`).join('\n'));
  }
  return parts.filter(Boolean).join('\n\n');
};
