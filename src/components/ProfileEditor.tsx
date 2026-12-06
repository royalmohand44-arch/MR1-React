import { useState } from 'react';
import { Save } from 'lucide-react';
import type { SiteProfile } from '../lib/types';
import { EMPTY_PROFILE } from '../lib/defaults';
import { Modal, SelectorField } from './ui';

const splitList = (value: string) =>
  value
    .split(/[,،\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

const joinList = (value: string[]) => (value || []).join(', ');

type Props = {
  initial: SiteProfile | null;
  onClose: () => void;
  onSave: (profile: SiteProfile) => void;
};

export default function ProfileEditor({ initial, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<SiteProfile>(
    initial || {
      ...EMPTY_PROFILE,
      id: `p_${Date.now().toString(36)}`,
      name: '',
      nextTexts: ['التالي', 'next'],
      submitTexts: ['إرسال', 'submit'],
    }
  );
  const [nextTexts, setNextTexts] = useState(joinList(initial?.nextTexts || ['التالي', 'next']));
  const [submitTexts, setSubmitTexts] = useState(joinList(initial?.submitTexts || ['إرسال', 'submit']));
  const [error, setError] = useState('');

  const patch = (part: Partial<SiteProfile>) => setDraft((prev) => ({ ...prev, ...part }));

  const save = () => {
    if (!draft.name.trim()) {
      setError('اكتب اسم للملف');
      return;
    }
    if (!draft.urlPattern.trim()) {
      setError('اكتب نمط الرابط — لو عايزه لكل المواقع اكتب *');
      return;
    }
    onSave({
      ...draft,
      name: draft.name.trim(),
      urlPattern: draft.urlPattern.trim(),
      nextTexts: splitList(nextTexts),
      submitTexts: splitList(submitTexts),
      updatedAt: Date.now(),
    });
  };

  return (
    <Modal
      title={initial ? 'تعديل ملف موقع' : 'ملف موقع جديد'}
      subtitle="الـ selectors بتتجرّب قبل الحفظ من «مختبر Selectors»"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn primary" onClick={save}>
            <Save size={14} /> حفظ الملف
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            إلغاء
          </button>
          {error && <span className="chip red">{error}</span>}
        </>
      }
    >
      <div className="grid two">
        <label className="field">
          اسم الملف
          <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="مثال: منصة الكلية" />
        </label>
        <label className="field">
          نمط الرابط (يدعم *)
          <input
            className="mono"
            value={draft.urlPattern}
            onChange={(e) => patch({ urlPattern: e.target.value })}
            placeholder="example.com/quiz/*"
            dir="ltr"
          />
        </label>
      </div>

      <SelectorField
        label="Selectors السؤال"
        values={draft.questionSelectors}
        onChange={(v) => patch({ questionSelectors: v })}
        placeholder='[class*="question"]'
      />
      <SelectorField
        label="Selectors خانة الإجابة"
        values={draft.answerInputSelectors}
        onChange={(v) => patch({ answerInputSelectors: v })}
        placeholder="textarea"
      />
      <SelectorField
        label="Selectors الاختيارات (radio/checkbox/labels)"
        values={draft.optionSelectors}
        onChange={(v) => patch({ optionSelectors: v })}
        placeholder='[role="radio"]'
      />

      <div className="grid two">
        <SelectorField
          label="Selectors زرار التالي"
          values={draft.nextButtonSelectors}
          onChange={(v) => patch({ nextButtonSelectors: v })}
          placeholder='button[class*="next"]'
        />
        <SelectorField
          label="Selectors زرار الإرسال"
          values={draft.submitButtonSelectors}
          onChange={(v) => patch({ submitButtonSelectors: v })}
          placeholder='button[type="submit"]'
        />
      </div>

      <div className="grid two">
        <label className="field">
          كلمات زرار التالي (مفصولة بفاصلة)
          <input value={nextTexts} onChange={(e) => setNextTexts(e.target.value)} placeholder="التالي, next, متابعة" />
        </label>
        <label className="field">
          كلمات زرار الإرسال
          <input value={submitTexts} onChange={(e) => setSubmitTexts(e.target.value)} placeholder="إرسال, submit" />
        </label>
      </div>

      <div className="grid two">
        <label className="field">
          وضع الكود
          <select value={draft.codeMode} onChange={(e) => patch({ codeMode: e.target.value as SiteProfile['codeMode'] })}>
            <option value="auto">تلقائي (يكتشف المحرر)</option>
            <option value="text">خانة نص عادية</option>
            <option value="monaco">Monaco</option>
            <option value="codemirror">CodeMirror</option>
            <option value="ace">Ace</option>
          </select>
        </label>
        <label className="field">
          حروف الاختيارات
          <input className="mono" value={draft.optionLetters} onChange={(e) => patch({ optionLetters: e.target.value.toUpperCase() })} dir="ltr" />
        </label>
      </div>

      <label className="field">
        ملاحظات (اختياري)
        <textarea value={draft.notes || ''} onChange={(e) => patch({ notes: e.target.value })} placeholder="أي تفاصيل عن المنصة تساعدك بعدين" />
      </label>
    </Modal>
  );
}
