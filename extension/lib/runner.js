/* MR1 — تشغيل الخطوات: قراءة → تعبئة → التالي/إرسال */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    // بنسجّل اللي نسخناه بنفسنا عشان مراقب الحافظة مايعتبرهوش إجابة الطالب
    MR1.lastCopied = String(text);
    return true;
  } catch (err) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) MR1.lastCopied = String(text);
      return ok;
    } catch (e) {
      return false;
    }
  }
};

MR1.pushHistory = (entry) => {
  try {
    chrome.runtime.sendMessage({ type: 'mr1:history-add', entry }, () => void chrome.runtime.lastError);
  } catch (err) {
    /* الإضافة اتحدّثت أو الصفحة مش مسموح لها — مش مشكلة */
  }
};

MR1.runner = {
  /** يقرأ السؤال، وينسخه لو الإعدادات بتقول كده */
  async capture(profile, settings) {
    const question = MR1.extractQuestion(profile);
    const prompt = MR1.buildPrompt(question, true);
    let copied = false;
    if (settings.copyQuestion !== false && prompt) copied = await MR1.copyText(prompt);
    return { question, prompt, copied };
  },

  async fill(profile, settings, answer, questionText) {
    const res = MR1.fillAnswer(answer, profile);
    MR1.pushHistory({
      ts: Date.now(),
      url: location.href,
      site: location.hostname,
      question: MR1.truncate(MR1.clean(questionText || document.title), 160),
      answer: MR1.truncate(MR1.clean(answer), 160),
      mode: res.mode || 'none',
      status: res.ok ? 'filled' : 'failed',
      note: res.reason || res.target || '',
    });
    return res;
  },

  async next(profile, settings) {
    return MR1.pressButton('next', profile, settings);
  },

  async submit(profile, settings) {
    return MR1.pressButton('submit', profile, settings);
  },

  /** تعبئة + التالي + قراءة السؤال اللي بعده */
  async fillAndNext(profile, settings, answer, questionText) {
    const filled = await this.fill(profile, settings, answer, questionText);
    if (!filled.ok) return { ok: false, step: 'fill', detail: filled };
    if (settings.autoCaptureNext === false) return { ok: true, step: 'fill', detail: filled };

    await MR1.sleep(settings.stepDelay || 400);
    const next = await this.next(profile, settings);
    if (!next.ok) return { ok: true, step: 'fill', detail: filled, next };

    await MR1.sleep((settings.stepDelay || 400) + 260);
    const after = await this.capture(profile, settings);
    return { ok: true, step: 'next', detail: filled, next, after };
  },
};
