/** أدوات بناء واختبار CSS selectors — تُستخدم في مختبر الـ Selectors */

const escapeId = (value: string) => {
  if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(value);
  return value.replace(/([^\w-])/g, '\\$1');
};

const escapeAttrValue = (value: string) => value.replace(/["\\]/g, '\\$&');

const isUnique = (el: Element, selector: string): boolean => {
  try {
    return el.ownerDocument.querySelectorAll(selector).length === 1;
  } catch (err) {
    return false;
  }
};

const looksStable = (cls: string) =>
  cls.length > 1 &&
  cls.length < 40 &&
  /^[A-Za-z_-][\w-]*$/.test(cls) &&
  !/\d{4,}/.test(cls) &&
  !/^(css|sc|jsx)-[a-z0-9]{5,}$/i.test(cls);

const tagWithClasses = (el: Element): string => {
  const tag = el.tagName.toLowerCase();
  const classes = Array.from(el.classList || [])
    .filter(looksStable)
    .slice(0, 2);
  return classes.length ? `${tag}.${classes.map((c) => escapeId(c)).join('.')}` : tag;
};

/** أفضل selector قصير ومميّز للعنصر */
export function cssSelectorFor(el: Element): string {
  if (!el || el.nodeType !== 1) return '';

  if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
    const sel = `#${escapeId(el.id)}`;
    if (isUnique(el, sel)) return sel;
  }

  const attributed: Array<[string, string]> = [];
  for (const attr of ['data-testid', 'data-test', 'data-qa', 'data-automation-id', 'name', 'aria-label', 'role']) {
    const value = el.getAttribute(attr);
    if (value && value.length < 80) attributed.push([attr, value]);
  }
  for (const [attr, value] of attributed) {
    const sel = `${el.tagName.toLowerCase()}[${attr}="${escapeAttrValue(value)}"]`;
    if (isUnique(el, sel)) return sel;
    const short = `[${attr}="${escapeAttrValue(value)}"]`;
    if (isUnique(el, short)) return short;
  }

  const withClasses = tagWithClasses(el);
  if (withClasses !== el.tagName.toLowerCase() && isUnique(el, withClasses)) return withClasses;

  // مسار كامل من الأب
  const parts: string[] = [];
  let node: Element | null = el;
  let depth = 0;
  while (node && node.nodeType === 1 && depth < 6) {
    let part = node.tagName.toLowerCase();
    const parent: Element | null = node.parentElement;
    if (parent) {
      const sameTag = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
      if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
    }
    parts.unshift(part);
    const candidate = parts.join(' > ');
    if (isUnique(el, candidate)) return candidate;
    node = parent;
    depth += 1;
  }
  return parts.join(' > ') || el.tagName.toLowerCase();
}

export type SelectorTest = {
  selector: string;
  count: number;
  samples: string[];
  error?: string;
};

export function testSelector(doc: Document | Element, selector: string): SelectorTest {
  try {
    const nodes = Array.from(doc.querySelectorAll(selector));
    return {
      selector,
      count: nodes.length,
      samples: nodes.slice(0, 5).map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 140)),
    };
  } catch (err) {
    return { selector, count: 0, samples: [], error: err instanceof Error ? err.message : 'selector غير صحيح' };
  }
}

/** يقترح Selectors جاهزة من عنصر واحد حسب نوعه */
export function suggestField(el: Element): 'question' | 'answers' | 'options' | 'next' | 'submit' {
  const tag = el.tagName.toLowerCase();
  const role = (el.getAttribute('role') || '').toLowerCase();
  const type = (el.getAttribute('type') || '').toLowerCase();
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (tag === 'textarea' || el.getAttribute('contenteditable') === 'true') return 'answers';
  if (tag === 'input' && (type === 'text' || type === 'search' || !type)) return 'answers';
  if (tag === 'input' && (type === 'radio' || type === 'checkbox')) return 'options';
  if (role === 'radio' || role === 'checkbox') return 'options';
  if (/submit|إرسال|ارسال|تسليم|انهاء|إنهاء/i.test(text) && text.length < 40) return 'submit';
  if (/next|التالي|متابعة|continue/i.test(text) && text.length < 40) return 'next';
  return 'question';
}
