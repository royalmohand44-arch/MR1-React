import { useRef, useState } from 'react';
import { Database, Download, RotateCcw, Save, Upload, Zap } from 'lucide-react';
import { useStore } from '../lib/store';
import { CopyButton, useToast } from '../components/ui';
import type { Settings } from '../lib/types';

const SQL = `-- نفّذ في SQL Editor داخل Supabase
create table if not exists mr1_profiles (
  id text primary key,
  name text not null,
  url_pattern text,
  data jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists mr1_runs (
  id text primary key,
  ts bigint not null,
  site text,
  url text,
  question text,
  answer text,
  mode text,
  status text,
  note text
);

alter table mr1_profiles enable row level security;
alter table mr1_runs enable row level security;

-- ⚠️ سياسات مفتوحة للـ anon: مناسبة للاستخدام الشخصي بس
create policy "mr1 profiles open" on mr1_profiles for all using (true) with check (true);
create policy "mr1 runs open" on mr1_runs for all using (true) with check (true);`;

export default function SettingsPage() {
  const { store, setSettings, testCloud, syncNow, cloud, reset, importProfiles } = useStore();
  const { push } = useToast();
  const s = store.settings;
  const [cloudUrl, setCloudUrl] = useState(s.cloud.url);
  const [cloudKey, setCloudKey] = useState(s.cloud.anonKey);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggle = (key: keyof Settings, value: boolean) => setSettings({ [key]: value } as Partial<Settings>);

  const saveCloud = async () => {
    setSettings({ cloud: { url: cloudUrl.trim(), anonKey: cloudKey.trim(), enabled: !!(cloudUrl.trim() && cloudKey.trim()) } });
    push(cloudUrl.trim() && cloudKey.trim() ? 'إعدادات السحابة اتحفظت — جرّب الاتصال' : 'المزامنة السحابية اتقفلت');
  };

  const exportAll = () => {
    const blob = new Blob([JSON.stringify({ ...store, exportedAt: new Date().toISOString() }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mr1-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const importAll = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed.profiles)) {
        const count = importProfiles(parsed.profiles, 'merge');
        push(`اتستورد ${count} ملف`);
      } else {
        push('شكل الملف مش متوقع', 'err');
      }
    } catch (err) {
      push('الملف مش JSON صالح', 'err');
    }
  };

  return (
    <>
      <section className="card">
        <div className="card-head">
          <Zap size={18} color="#f59e0b" />
          <div>
            <h2>سلوك الإضافة</h2>
            <p>القيم دي هي الافتراضي — تقدر تغيّرها مؤقتًا من لوحة MR1 جوه الصفحة.</p>
          </div>
        </div>

        <div className="grid two">
          <label className="toggle">
            <input type="checkbox" checked={s.confirmSubmit} onChange={(e) => toggle('confirmSubmit', e.target.checked)} />
            <span>
              تأكيد قبل الإرسال
              <span className="hint">بيسألك قبل ما يضغط زرار التسليم النهائي</span>
            </span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={s.autoCaptureNext} onChange={(e) => toggle('autoCaptureNext', e.target.checked)} />
            <span>
              التقاط السؤال اللي بعده
              <span className="hint">بعد «تعبئة + التالي» بيقرأ السؤال الجديد وينسخه</span>
            </span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={s.copyQuestion} onChange={(e) => toggle('copyQuestion', e.target.checked)} />
            <span>
              نسخ السؤال تلقائيًا
              <span className="hint">السؤال + الخيارات بيتنسخوا للحافظة جاهزين للّصق</span>
            </span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={s.dryRun} onChange={(e) => toggle('dryRun', e.target.checked)} />
            <span>
              وضع تجريبي
              <span className="hint">يعرض اسم الزرار اللي هيتضغط من غير ما يضغط فعلًا</span>
            </span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={s.showBubble} onChange={(e) => toggle('showBubble', e.target.checked)} />
            <span>
              الزرار العائم
              <span className="hint">بيظهر على كل صفحة — اعمل ريلود للصفحة بعد التغيير</span>
            </span>
          </label>
          <label className="field">
            التأخير بين الخطوات (ملي ثانية)
            <input
              type="number"
              min={0}
              step={50}
              value={s.stepDelay}
              onChange={(e) => setSettings({ stepDelay: Math.max(0, Number(e.target.value) || 0) })}
            />
          </label>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <Database size={18} color="#6ee7b7" />
          <div>
            <h2>مزامنة Supabase (اختياري)</h2>
            <p>بيخلي ملفات المواقع والسجل متزامنين بين اللوحة وأي جهاز. الإضافة نفسها مش لازم تكون متصلة.</p>
          </div>
          <span className={`chip ${cloud.state === 'ok' ? 'green' : cloud.state === 'error' ? 'red' : 'gray'}`}>{cloud.message}</span>
        </div>

        <div className="grid two">
          <label className="field">
            Project URL
            <input className="mono" dir="ltr" value={cloudUrl} onChange={(e) => setCloudUrl(e.target.value)} placeholder="https://xxxx.supabase.co" />
          </label>
          <label className="field">
            anon public key
            <input className="mono" dir="ltr" type="password" value={cloudKey} onChange={(e) => setCloudKey(e.target.value)} placeholder="eyJhbGciOi…" />
          </label>
        </div>

        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn primary sm" onClick={saveCloud}>
            <Save size={13} /> حفظ
          </button>
          <button
            type="button"
            className="btn ghost sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await saveCloud();
              const res = await testCloud();
              push(res.message, res.ok ? 'ok' : 'err');
              setBusy(false);
            }}
          >
            اختبار الاتصال
          </button>
          <button
            type="button"
            className="btn green sm"
            disabled={busy || !s.cloud.enabled}
            onClick={async () => {
              setBusy(true);
              await syncNow();
              setBusy(false);
            }}
          >
            مزامنة الآن
          </button>
        </div>

        <details style={{ marginTop: 16 }}>
          <summary className="small muted" style={{ cursor: 'pointer' }}>
            كود SQL المطلوب (اضغط للتوسيع)
          </summary>
          <div className="stack" style={{ marginTop: 10 }}>
            <div className="code">{SQL}</div>
            <div className="row">
              <CopyButton value={SQL} label="نسخ SQL" />
              <a className="btn ghost sm" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
                افتح Supabase
              </a>
            </div>
            <p className="small dim">
              السياسات المفتوحة دي للاستخدام الشخصي — لو هتشارك الرابط، اقفل الـ RLS وضيف فلتر على جهازك.
            </p>
          </div>
        </details>
      </section>

      <section className="card">
        <div className="card-head">
          <Download size={18} color="#a5b4fc" />
          <div>
            <h2>نسخ احتياطي</h2>
            <p>كل حاجة محفوظة في المتصفح ده (localStorage). خد نسخة قبل أي تنظيف.</p>
          </div>
          <div className="actions">
            <button type="button" className="btn ghost sm" onClick={exportAll}>
              <Download size={13} /> تصدير الكل
            </button>
            <button type="button" className="btn ghost sm" onClick={() => fileRef.current?.click()}>
              <Upload size={13} /> استيراد
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importAll(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn danger sm"
              onClick={() => {
                if (window.confirm('مسح كل الملفات والسجل والإعدادات؟ الخطوة دي مش بترجع.')) {
                  reset();
                  push('كل حاجة اتمسحت');
                }
              }}
            >
              <RotateCcw size={13} /> تصفير
            </button>
          </div>
        </div>
        <p className="small dim">
          عدد الملفات: {store.profiles.length} · العمليات: {store.runs.length} · آخر تحديث:{' '}
          {store.updatedAt ? new Date(store.updatedAt).toLocaleString('ar-EG') : '—'}
        </p>
      </section>
    </>
  );
}
