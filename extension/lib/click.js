/* MR1 — إيجاد وضغط الأزرار (التالي / إرسال) */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.isDisabled = (el) => {
  if (!el) return true;
  if (el.disabled) return true;
  if (el.getAttribute('aria-disabled') === 'true') return true;
  if (/disabled|is-disabled|btn-disabled/i.test(String(el.className))) return true;
  return false;
};

MR1.clickReal = (el) => {
  if (!el) return false;
  try {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
  } catch (err) {
    /* ignore */
  }
  const rect = el.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const opts = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };

  const fire = (type) => {
    const Ctor = type.startsWith('pointer') && typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
    el.dispatchEvent(new Ctor(type, opts));
  };

  fire('pointerover');
  fire('pointerdown');
  fire('mousedown');
  fire('pointerup');
  fire('mouseup');
  el.click();
  return true;
};

MR1.findByText = (texts, profile) => {
  const wanted = (texts || []).map((t) => MR1.normalize(t)).filter((t) => t.length > 1);
  if (!wanted.length) return null;

  const nodes = Array.from(
    document.querySelectorAll(
      'button, [role="button"], input[type="submit"], input[type="button"], a.button, a[role="button"], [class*="btn"], [class*="Button"], [class*="next"], [class*="Next"]'
    )
  ).filter((el) => MR1.visible(el) && !MR1.isDisabled(el));

  let best = null;
  let bestScore = -Infinity;

  for (const el of nodes) {
    if (el.closest('#mr1-root, #mr1-bubble')) continue;
    const label = MR1.normalize(
      [el.innerText, el.textContent, el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('value'), el.dataset ? el.dataset.testid : '']
        .filter(Boolean)
        .join(' ')
        .trim()
    );
    if (!label) continue;

    let score = -Infinity;
    for (const w of wanted) {
      if (label === w) score = Math.max(score, 100);
      else if (label.startsWith(w)) score = Math.max(score, 78);
      else if (label.includes(w)) score = Math.max(score, 60 - Math.min(20, label.length - w.length));
    }
    if (score === -Infinity) continue;

    // نتجنب أزرار الإرسال لما بندور على "التالي" — والعكس
    if (profile) {
      const submitWords = (profile.submitTexts || []).map(MR1.normalize);
      const nextWords = (profile.nextTexts || []).map(MR1.normalize);
      const targetIsSubmit = (texts || []) === (profile.submitTexts || []);
      if (targetIsSubmit && nextWords.some((n) => label === n)) score -= 70;
      if (!targetIsSubmit && submitWords.some((n) => label === n)) score -= 70;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 12) score -= 30;
    score += Math.min(rect.top / 2000, 1); // الأزرار اللي تحت أشهر في الكويزات

    if (score > bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
};

MR1.findButton = (kind, profile) => {
  const customSelectors = kind === 'submit' ? profile && profile.submitButtonSelectors : profile && profile.nextButtonSelectors;

  // 1) selectors مخصّصة من اللوحة (أولوية أعلى)
  if (customSelectors && customSelectors.length) {
    const found = MR1.queryAll(customSelectors).filter((el) => MR1.visible(el) && !MR1.isDisabled(el));
    if (found.length) return { el: found[found.length - 1], via: 'profile' };
  }

  // 2) نص الزر
  const texts = kind === 'submit' ? MR1.guessSubmitTexts(profile) : MR1.guessNextTexts(profile);
  const byText = MR1.findByText(texts, profile);
  if (byText) return { el: byText, via: 'text' };

  // 3) آخر محاولة: زرار "submit" جوّه فورم
  if (kind === 'submit') {
    const fallback = Array.from(document.querySelectorAll('button[type="submit"], input[type="submit"]')).filter(
      (el) => MR1.visible(el) && !MR1.isDisabled(el)
    );
    if (fallback.length) return { el: fallback[fallback.length - 1], via: 'form' };
  }
  return null;
};

MR1.pressButton = (kind, profile, settings) => {
  const found = MR1.findButton(kind, profile);
  if (!found) return { ok: false, reason: kind === 'submit' ? 'مالقيتش زرار الإرسال' : 'مالقيتش زرار التالي' };
  const label = MR1.truncate(MR1.clean(found.el.innerText || found.el.textContent || found.el.value || ''), 40);
  if (settings && settings.dryRun) {
    return { ok: true, dryRun: true, label, via: found.via };
  }
  MR1.clickReal(found.el);
  return { ok: true, label, via: found.via };
};
