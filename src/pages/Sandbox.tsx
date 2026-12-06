import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, FlaskConical, MousePointerClick, Save, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { EMPTY_PROFILE } from '../lib/defaults';
import type { SiteProfile } from '../lib/types';
import { cssSelectorFor, suggestField, testSelector, type SelectorTest } from '../lib/selector';
import { useToast } from '../components/ui';

type GroupKey = 'questionSelectors' | 'answerInputSelectors' | 'optionSelectors' | 'nextButtonSelectors' | 'submitButtonSelectors';

const GROUPS: Array<{ key: GroupKey; label: string; hint: string }> = [
  { key: 'questionSelectors', label: 'السؤال', hint: 'الحاوية اللي فيها نص السؤال' },
  { key: 'answerInputSelectors', label: 'خانة الإجابة', hint: 'textarea / input / محرر كود' },
  { key: 'optionSelectors', label: 'الاختيارات', hint: 'radio / checkbox / صف الاختيار' },
  { key: 'nextButtonSelectors', label: 'زرار التالي', hint: 'لو المنصة بتقسم الأسئلة' },
  { key: 'submitButtonSelectors', label: 'زرار الإرسال', hint: 'التسليم النهائي' },
];

const SUGGESTION_MAP: Record<ReturnType<typeof suggestField>, GroupKey> = {
  question: 'questionSelectors',
  answers: 'answerInputSelectors',
  options: 'optionSelectors',
  next: 'nextButtonSelectors',
  submit: 'submitButtonSelectors',
};

const SAMPLE_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><style>
  body{font-family:system-ui,sans-serif;background:#f6f7fb;margin:0;padding:24px;color:#111}
  .quiz{max-width:620px;margin:auto;background:#fff;border-radius:14px;padding:22px;box-shadow:0 8px 30px rgba(0,0,0,.08)}
  .q-head{display:flex;justify-content:space-between;color:#6b7280;font-size:13px;margin-bottom:14px}
  .question{font-size:19px;font-weight:700;margin-bottom:16px;line-height:1.5}
  .option{display:flex;gap:10px;align-items:center;border:1px solid #e5e7eb;border-radius:10px;padding:12px;margin-bottom:9px;cursor:pointer}
  .option:hover{border-color:#6366f1}
  .footer{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}
  button{border:0;border-radius:9px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer}
  .btn-next{background:#6366f1;color:#fff}.btn-submit{background:#10b981;color:#fff}
</style></head>
<body>
  <div class="quiz">
    <div class="q-head"><span>سؤال 3 من 10</span><span>الوقت: 00:42</span></div>
    <div class="question">إيه ناتج التعبير التالي في JavaScript؟ <code>typeof null</code></div>
    <div class="options">
      <label class="option"><input type="radio" name="q" value="a"> A) "null"</label>
      <label class="option"><input type="radio" name="q" value="b"> B) "object"</label>
      <label class="option"><input type="radio" name="q" value="c"> C) "undefined"</label>
      <label class="option"><input type="radio" name="q" value="d"> D) lineError</label>
    </div>
    <div class="footer">
      <button class="btn-next">التالي</button>
      <button class="btn-submit">إرسال</button>
    </div>
  </div>
</body></html>`;

export default function Sandbox() {
  const { upsertProfile, store } = useStore();
  const { push } = useToast();
  const [html, setHtml] = useState('');
  const [renderKey, setRenderKey] = useState(0);
  const [picked, setPicked] = useState<{ selector: string; text: string; tag: string; suggestion: GroupKey } | null>(null);
  const [tests, setTests] = useState<Partial<Record<GroupKey, SelectorTest[]>>>({});
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [draft, setDraft] = useState<SiteProfile>(() => {
    try {
      const raw = sessionStorage.getItem('mr1.sandbox.draft');
      if (raw) {
        sessionStorage.removeItem('mr1.sandbox.draft');
        return JSON.parse(raw) as SiteProfile;
      }
    } catch (err) {
      /* ignore */
    }
    return {
      ...EMPTY_PROFILE,
      id: `p_${Date.now().toString(36)}`,
      name: '',
      urlPattern: '',
      nextTexts: ['التالي', 'next'],
      submitTexts: ['إرسال', 'submit'],
    };
  });

  const doc = () => iframeRef.current?.contentDocument || null;

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;

    let lastHighlighted: HTMLElement | null = null;

    const onLoad = () => {
      const d = frame.contentDocument;
      if (!d) return;

      d.addEventListener('mouseover', (event) => {
        const target = event.target as HTMLElement;
        if (!target || target.nodeType !== 1) return;
        if (lastHighlighted && lastHighlighted !== target) lastHighlighted.style.outline = '';
        target.style.outline = '2px solid #6366f1';
        target.style.outlineOffset = '-2px';
        lastHighlighted = target;
      });

      d.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const target = event.target as HTMLElement;
        if (!target || target.nodeType !== 1) return;
        const selector = cssSelectorFor(target);
        setPicked({
          selector,
          tag: target.tagName.toLowerCase(),
          text: (target.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90),
          suggestion: SUGGESTION_MAP[suggestField(target)],
        });
      });
    };

    frame.addEventListener('load', onLoad);
    if (frame.contentDocument && frame.contentDocument.readyState === 'complete') onLoad();
    return () => frame.removeEventListener('load', onLoad);
  }, [renderKey]);

  const patch = (part: Partial<SiteProfile>) => setDraft((prev) => ({ ...prev, ...part }));

  const addPicked = (group: GroupKey) => {
    if (!picked) return;
    const current = draft[group];
    if (current.includes(picked.selector)) {
      push('الـ selector موجود بالفعل في المجموعة دي', 'err');
      return;
    }
    patch({ [group]: [...current, picked.selector] } as Partial<SiteProfile>);
    push(`اتضاف لمجموعة ${GROUPS.find((g) => g.key === group)?.label}`);
  };

  const removeSelector = (group: GroupKey, selector: string) => {
    patch({ [group]: draft[group].filter((s) => s !== selector) } as Partial<SiteProfile>);
  };

  const runTests = () => {
    const d = doc();
    if (!d) {
      push('اعرض الصفحة الأول', 'err');
      return;
    }
    const next: Partial<Record<GroupKey, SelectorTest[]>> = {};
    GROUPS.forEach((group) => {
      next[group.key] = draft[group.key].map((selector) => testSelector(d, selector));
    });
    setTests(next);
    const total = GROUPS.reduce((sum, g) => sum + (next[g.key] || []).filter((t) => t.count > 0).length, 0);
    push(total ? `اتجربت ${total} selector بنجاح` : 'مفيش selector طابق حاجة — جرّب تضغط على عناصر تانية', total ? 'ok' : 'err');
  };

  const save = () => {
    if (!draft.name.trim()) {
      push('اكتب اسم الملف الأول', 'err');
      return;
    }
    upsertProfile({ ...draft, name: draft.name.trim(), urlPattern: draft.urlPattern.trim() || '*', updatedAt: Date.now() });
    push('الملف اتحفظ في «ملفات المواقع» ✔');
    setDraft({
      ...EMPTY_PROFILE,
      id: `p_${Date.now().toString(36)}`,
      name: '',
      urlPattern: '',
      nextTexts: ['التالي', 'next'],
      submitTexts: ['إرسال', 'submit'],
    });
    setTests({});
  };

  const totalSelectors = useMemo(
    () => GROUPS.reduce((sum, g) => sum + draft[g.key].length, 0),
    [draft]
  );

  return (
    <>
      <section className="card tight" style={{ borderColor: 'rgba(16,185,129,0.35)' }}>
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <MousePointerClick size={18} color="#6ee7b7" style={{ flex: '0 0 auto', marginTop: 3 }} />
          <div>
            <strong className="small">أسرع طريقة لضبط QUREO — من غير ما تنسخ HTML</strong>
            <p className="small muted" style={{ marginTop: 3 }}>
              افتح صفحة الدرس على <span className="mono">me-portal.qureo.education</span> ← لوحة MR1 ← زرار{' '}
              <b>🎯 التقاط العناصر</b> ← اضغط على: السؤال، محرر الكود أو فراغ «أكمل الكود»، الاختيارات، «次へ»، «送信».
              كل ضغطة بتتحفظ في ملف الموقع فورًا، واللوحة بتستخدمه على طول.
            </p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <FlaskConical size={18} color="#a5b4fc" />
          <div>
            <h2>الصق HTML الصفحة، واضغط على العنصر</h2>
            <p>
              من أي منصة: زر يمين ← Inspect ← انسخ <span className="mono">&lt;html&gt;</span> كامل من تبويب Elements
              (أو اعمله Save Page As). بعدها اضغط هنا على السؤال والخيارات والأزرار — الـ selector بيتولّد لوحده.
            </p>
          </div>
          <div className="actions">
            <button type="button" className="btn green sm" onClick={() => setRenderKey((k) => k + 1)}>
              <Eye size={13} /> اعرض الصفحة
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                setHtml(SAMPLE_HTML);
                setRenderKey((k) => k + 1);
              }}
            >
              نموذج للتجربة
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                setHtml('');
                setPicked(null);
                setTests({});
                setRenderKey((k) => k + 1);
              }}
            >
              <Trash2 size={13} /> مسح
            </button>
          </div>
        </div>

        <div className="sandbox-split">
          <div className="stack">
            <textarea
              className="mono"
              style={{ minHeight: 200 }}
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              placeholder="<html> … الصق كود الصفحة هنا … </html>"
              spellCheck={false}
            />
            <div className="frame-wrap">
              <iframe
                ref={iframeRef}
                key={renderKey}
                title="معاينة الصفحة"
                srcDoc={html || '<p style="font-family:sans-serif;color:#888;padding:20px">الصق HTML ثم اضغط «اعرض الصفحة»</p>'}
                sandbox="allow-same-origin"
              />
            </div>
          </div>

          <div className="stack">
            <div className="card tight" style={{ borderColor: picked ? 'rgba(99,102,241,0.45)' : undefined }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MousePointerClick size={14} /> العنصر المختار
                </strong>
                {picked && <span className="chip">{picked.tag}</span>}
              </div>
              {picked ? (
                <>
                  <div className="picked" style={{ marginTop: 8 }}>{picked.selector}</div>
                  <p className="small dim" style={{ marginTop: 6 }}>{picked.text || 'بدون نص'}</p>
                  <div className="row" style={{ marginTop: 10 }}>
                    {GROUPS.map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        className={`btn sm ${g.key === picked.suggestion ? 'primary' : 'ghost'}`}
                        onClick={() => addPicked(g.key)}
                        title={g.hint}
                      >
                        + {g.label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="small dim" style={{ marginTop: 8 }}>
                  اضغط على أي عنصر جوه المعاينة عشان نطلّع الـ selector بتاعه.
                </p>
              )}
            </div>

            <div className="card tight">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <strong className="small">شبكة الملف ({totalSelectors})</strong>
                <button type="button" className="btn ghost sm" onClick={runTests}>
                  اختبر الكل
                </button>
              </div>
              <div className="stack" style={{ gap: 8 }}>
                {GROUPS.map((group) => (
                  <div key={group.key}>
                    <div className="small" style={{ color: 'var(--muted)', fontWeight: 700, marginBottom: 3 }}>
                      {group.label} <span className="dim">({draft[group.key].length})</span>
                    </div>
                    {draft[group.key].length === 0 && <div className="small dim">—</div>}
                    {draft[group.key].map((selector) => {
                      const result = (tests[group.key] || []).find((t) => t.selector === selector);
                      return (
                        <div key={selector} className="row" style={{ gap: 6, alignItems: 'center', marginBottom: 3 }}>
                          <span className="mono" style={{ fontSize: 11, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {selector}
                          </span>
                          {result && (
                            <span className={`chip ${result.count > 0 ? 'green' : 'red'}`}>{result.count}</span>
                          )}
                          <button type="button" className="btn danger sm icon" onClick={() => removeSelector(group.key, selector)}>
                            <Trash2 size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="card tight stack">
              <div className="grid two">
                <label className="field">
                  اسم الملف
                  <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="منصة الكلية" />
                </label>
                <label className="field">
                  نمط الرابط
                  <input className="mono" dir="ltr" value={draft.urlPattern} onChange={(e) => patch({ urlPattern: e.target.value })} placeholder="example.com/*" />
                </label>
              </div>
              <button type="button" className="btn primary" onClick={save}>
                <Save size={14} /> حفظ في ملفات المواقع
              </button>
              <p className="small dim">
                عندك {store.profiles.length} ملف محفوظ. بعد الحفظ اضغط «زامن مع الإضافة» من صفحة ملفات المواقع.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
