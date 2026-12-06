/* MR1 — تعبئة الإجابات: نص، كود (Monaco/CodeMirror/Ace)، أو اختيار من متعدد */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.setNativeValue = (el, value) => {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, 'value');
  try {
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
  } catch (err) {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }));
};

MR1.setContentEditable = (el, value) => {
  el.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);

  let ok = false;
  try {
    ok = document.execCommand('insertText', false, value);
  } catch (err) {
    ok = false;
  }
  if (!ok) el.textContent = value;

  el.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
};

MR1.findCodeEditor = (profile) => {
  const selectors = (profile && profile.answerInputSelectors && profile.answerInputSelectors.length
    ? profile.answerInputSelectors
    : MR1.DEFAULT_PROFILES[0].answerInputSelectors
  ).slice();

  const els = MR1.queryAll(selectors).filter((el) => MR1.visible(el) || el.closest('[class*="editor"]'));
  const textarea = els.find((el) => el.tagName === 'TEXTAREA');
  const editable = els.find((el) => el.isContentEditable);
  const monaco = els.find((el) => el.classList && el.classList.contains('monaco-editor')) || document.querySelector('.monaco-editor');
  const cm = els.find((el) => el.classList && el.classList.contains('CodeMirror')) || document.querySelector('.CodeMirror');
  return { all: els, textarea, editable, monaco, cm };
};

MR1.fillCode = (value) => {
  // 1) Monaco
  const monacoApi = globalThis.monaco;
  if (monacoApi && monacoApi.editor) {
    try {
      const models = monacoApi.editor.getModels ? monacoApi.editor.getModels() : [];
      if (models && models.length) {
        models[0].setValue(value);
        return { ok: true, target: 'monaco' };
      }
      const editors = monacoApi.editor.getEditors ? monacoApi.editor.getEditors() : [];
      if (editors && editors.length) {
        editors[0].setValue(value);
        return { ok: true, target: 'monaco' };
      }
    } catch (err) {
      /* fallback */
    }
  }

  // 2) CodeMirror 5
  const cmEl = document.querySelector('.CodeMirror');
  if (cmEl && cmEl.CodeMirror && typeof cmEl.CodeMirror.setValue === 'function') {
    cmEl.CodeMirror.setValue(value);
    return { ok: true, target: 'codemirror' };
  }

  // 3) CodeMirror 6
  const cm6 = document.querySelector('.cm-editor .cm-content[contenteditable="true"], .cm-content[contenteditable="true"]');
  if (cm6) {
    MR1.setContentEditable(cm6, value);
    return { ok: true, target: 'codemirror6' };
  }

  // 4) Ace
  const ace = document.querySelector('.ace_editor');
  if (ace && ace.env && ace.env.editor && typeof ace.env.editor.setValue === 'function') {
    ace.env.editor.setValue(value);
    return { ok: true, target: 'ace' };
  }

  // 5) textarea / contenteditable
  const { textarea, editable } = MR1.findCodeEditor(null);
  if (textarea) {
    MR1.setNativeValue(textarea, value);
    return { ok: true, target: 'textarea' };
  }
  if (editable) {
    MR1.setContentEditable(editable, value);
    return { ok: true, target: 'contenteditable' };
  }
  return { ok: false, target: 'none' };
};

/** يحوّل رمز اختيار (لاتيني أو عربي) لحرف لاتيني */
MR1.letterOf = (ch) => {
  if (!ch) return null;
  const upper = String(ch).toUpperCase();
  if (/^[A-H]$/.test(upper)) return upper;
  const map = { 'ا': 'A', 'أ': 'A', 'إ': 'A', 'آ': 'A', 'ب': 'B', 'ج': 'C', 'د': 'D', 'ه': 'E', 'ة': 'E', 'و': 'F', 'ز': 'G', 'ح': 'H' };
  return map[ch] || null;
};

/**
 * يحاول يقرأ الإجابة كاختيارات: "B" / "b)" / "(B)" / "B,C" / "الإجابة: B" / "3"
 * بيرجع null لو مش شكل اختيارات. بيتجاهل النص الحر زي "A lot of things".
 */
MR1.parseLetters = (input) => {
  const raw = String(input || '').trim();
  if (!raw || raw.length > 60) return null;

  const cleaned = raw
    .replace(/^\s*(?:الاجابة|الإجابة|الجواب|answer|correct)\s*[:：\-—]?\s*/i, '')
    .replace(/^[\(\[]\s*/, '')
    .replace(/\s*[\)\]]$/, '')
    .trim();
  if (!cleaned) return null;

  const num = /^(?:الاختيار\s*)?(\d{1,2})\s*[).:\-–]?\s*$/.exec(cleaned);
  if (num) return [num[1]];

  const parts = cleaned.split(/\s*[,،\/\+&]\s*/).filter(Boolean);
  const mapped = parts.map((token) => {
    const t = token.trim();
    const single = /^([A-Ha-hابجدهوز])$/.exec(t);
    if (single) return MR1.letterOf(single[1]);
    const withSep = /^([A-Ha-hابجدهوز])\s*[).:\-–]/.exec(t);
    if (withSep) return MR1.letterOf(withSep[1]);
    return null;
  });

  if (mapped.length && mapped.every(Boolean)) return mapped;
  return null;
};

/** يقرأ الإجابة ويحوّلها لصيغة موحّدة: { kind, letters, text, code } */
MR1.parseAnswer = (raw) => {
  const text = MR1.clean(raw);
  if (!text) return { kind: 'empty', letters: [], text: '', code: false };

  const looksLikeCode =
    /(^|\n)\s*(def |class |function |const |let |var |import |from |#include|public |private |print\(|console\.log|SELECT |INSERT )/.test(text) ||
    /\{\s*[\s\S]*\}/.test(text) ||
    /;\s*$/m.test(text) ||
    /\b(return|void|elif|forEach|println)\b/.test(text);

  // اختيارات: "B" / "B,C" / "B) object" / "الإجابة: ب"
  const letters = MR1.parseLetters(text);
  if (letters) return { kind: 'letters', letters, text, code: false };

  if (looksLikeCode) return { kind: 'code', letters: [], text, code: true };
  return { kind: 'text', letters: [], text, code: false };
};

MR1.clickOption = (option) => {
  if (!option || !option.el) return false;
  const el = option.el;
  const target = option.input || el.querySelector('input[type="radio"], input[type="checkbox"]') || el;
  try {
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
  } catch (err) {
    /* ignore */
  }
  if (target.tagName === 'INPUT') {
    if (!target.checked) {
      target.click();
      if (!target.checked) {
        target.checked = true;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    return target.checked || true;
  }
  el.click();
  return true;
};

/** يلاقي فراغات «أكمل الكود» (أكتر من input فاضي في نفس الحاوية) */
MR1.findBlankInputs = () => {
  const selectors = [
    '.blank input',
    'input.blank',
    '[class*="blank"] input[type="text"]',
    'code input[type="text"]',
    'pre input[type="text"]',
    '[class*="code"] input[type="text"]',
    '[class*="editor"] input[type="text"]',
    'input[type="text"]',
  ];

  for (const selector of selectors) {
    let nodes;
    try {
      nodes = Array.from(document.querySelectorAll(selector));
    } catch (err) {
      continue;
    }
    nodes = nodes.filter((el) => MR1.visible(el) && !el.disabled && !el.readOnly);
    if (nodes.length < 2) continue;

    // لازم يكونوا جوّه حاوية واحدة (كود واحد) مش فورم عام على الصفحة
    const common = MR1.commonAncestor(nodes);
    if (!common || common === document.body) continue;

    // ترتيب الـ DOM هو المرجع لترتيب الفراغات في الكود
    return nodes;
  }
  return [];
};

MR1.commonAncestor = (nodes) => {
  if (!nodes.length) return null;
  let node = nodes[0].parentElement;
  let depth = 0;
  while (node && depth < 8) {
    if (nodes.every((n) => node.contains(n))) return node;
    node = node.parentElement;
    depth += 1;
  }
  return null;
};

/** يوزّع أسطر الإجابة على الفراغات بالترتيب */
MR1.fillBlanks = (text) => {
  const blanks = MR1.findBlankInputs();
  if (!blanks.length) return null;

  const lines = String(text)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) return null;

  if (blanks.length === 1) {
    MR1.setNativeValue(blanks[0], lines.join(' '));
    return { ok: true, mode: 'blanks', target: 'فراغ واحد', matched: [MR1.truncate(lines.join(' '), 60)] };
  }

  if (lines.length < 2) return null;

  const count = Math.min(blanks.length, lines.length);
  for (let i = 0; i < count; i += 1) {
    MR1.setNativeValue(blanks[i], lines[i]);
  }
  return {
    ok: true,
    mode: 'blanks',
    target: `${count} فراغ`,
    matched: lines.slice(0, count).map((l) => MR1.truncate(l, 30)),
  };
};

MR1.fillAnswer = (raw, profile) => {
  const answer = MR1.parseAnswer(raw);
  if (answer.kind === 'empty') return { ok: false, reason: 'مفيش إجابة' };

  const options = MR1.readOptions(profile);
  const letters = (profile && profile.optionLetters) || 'ABCDEFGH';

  // 1) اختيار من متعدد بالحرف أو الرقم
  if (options.length && answer.kind === 'letters') {
    const picked = [];
    for (const token of answer.letters) {
      let idx = letters.toUpperCase().indexOf(String(token).toUpperCase());
      if (idx === -1) idx = Number(token) - 1;
      if (idx >= 0 && idx < options.length) picked.push(options[idx]);
    }
    if (picked.length) {
      picked.forEach(MR1.clickOption);
      return { ok: true, mode: 'option', matched: picked.map((p) => MR1.truncate(p.text, 60)), letters: answer.letters };
    }
  }

  // 2) مطابقة نص الإجابة مع نص أحد الاختيارات
  if (options.length && answer.kind !== 'code') {
    const candidates = [MR1.normalize(answer.text)];
    // "B object" / "b - object" / "B. object"
    const prefixed = /^([A-Ha-hابجدهوز])\s*(?:[).:\-–]|\s)\s*(.{2,})$/.exec(answer.text.trim());
    if (prefixed) candidates.push(MR1.normalize(prefixed[2]));

    for (const candidate of candidates) {
      if (!candidate) continue;
      const exact = options.find((o) => MR1.normalize(o.text) === candidate);
      const contains = options.find((o) => {
        const n = MR1.normalize(o.text);
        return n.length > 2 && (n.includes(candidate) || candidate.includes(n));
      });
      if (exact || contains) {
        MR1.clickOption(exact || contains);
        return { ok: true, mode: 'option-text', matched: [MR1.truncate((exact || contains).text, 80)] };
      }
    }

    const byNumber = /^(\d{1,2})[\s.)-]/.exec(answer.text.trim());
    if (byNumber) {
      const idx = Number(byNumber[1]) - 1;
      if (options[idx]) {
        MR1.clickOption(options[idx]);
        return { ok: true, mode: 'option', matched: [MR1.truncate(options[idx].text, 80)], letters: [byNumber[1]] };
      }
    }
  }

  // 3) فراغات «أكمل الكود»
  if (answer.kind === 'code' || answer.kind === 'text') {
    const blanks = MR1.fillBlanks(answer.text);
    if (blanks && blanks.ok && blanks.target !== 'فراغ واحد') return blanks;
  }

  // 4) كود
  if (answer.code) {
    const res = MR1.fillCode(answer.text);
    if (res.ok) return { ok: true, mode: 'code', target: res.target };
  }

  // 5) مربع نص عادي
  const { textarea, editable } = MR1.findCodeEditor(profile);
  if (textarea) {
    MR1.setNativeValue(textarea, answer.text);
    return { ok: true, mode: 'text', target: 'textarea' };
  }
  if (editable) {
    MR1.setContentEditable(editable, answer.text);
    return { ok: true, mode: 'text', target: 'contenteditable' };
  }

  // 6) آخر محاولة: أي input نصي ظاهر
  const anyInput = Array.from(document.querySelectorAll('input[type="text"], input[type="search"], textarea')).find(MR1.visible);
  if (anyInput) {
    MR1.setNativeValue(anyInput, answer.text);
    return { ok: true, mode: 'text', target: 'input' };
  }

  return { ok: false, reason: 'مفيش خانة إجابة أو اختيار مطابق' };
};
