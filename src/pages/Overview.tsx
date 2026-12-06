import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FlaskConical,
  Loader2,
  MousePointerClick,
  PlayCircle,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  Zap,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { downloadExtensionZip } from '../lib/zip';
import { syncToExtension } from '../lib/bridge';
import { CopyButton, useToast } from '../components/ui';
import { GITHUB_ZIP_URL, MODE_LABELS } from '../lib/defaults';

type Props = {
  extensionOnline: boolean | null;
  onNavigate: (route: 'profiles' | 'sandbox' | 'history' | 'settings') => void;
};

const fmtAgo = (ts: number) => {
  if (!ts) return 'لسه';
  const diff = Date.now() - ts;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'دلوقتي';
  if (mins < 60) return `من ${mins} دقيقة`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `من ${hours} ساعة`;
  return `من ${Math.round(hours / 24)} يوم`;
};

export default function Overview({ extensionOnline, onNavigate }: Props) {
  const { store, syncNow, cloud } = useStore();
  const { push } = useToast();
  const [downloading, setDownloading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const stats = useMemo(() => {
    const runs = store.runs;
    const filled = runs.filter((r) => r.status === 'filled').length;
    const rate = runs.length ? Math.round((filled / runs.length) * 100) : 0;
    return { total: runs.length, filled, rate, last: runs[0]?.ts || 0 };
  }, [store.runs]);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadExtensionZip();
      push('الملف نزل — فك الضغط وثبّت من صفحة الإضافات');
    } catch (err) {
      push(err instanceof Error ? err.message : 'تعذّر تجهيز الملف', 'err');
    } finally {
      setDownloading(false);
    }
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await syncToExtension(store.profiles, store.settings);
      if (res.ok) push(`اتزامن ${res.count ?? store.profiles.length} ملف موقع مع الإضافة ✔`);
      else if (res.reason === 'no-extension') push('مفيش إضافة متصلة — ثبّت الإضافة وافتح الصفحة دي تاني', 'err');
      else if (res.reason === 'denied') push('المزامنة اتلغت — وافقتش على الطلب', 'err');
      else push(`المزامنة فشلت: ${res.reason || 'خطأ غير معروف'}`, 'err');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <section className="card hero">
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="chip green">
            <Sparkles size={12} /> إضافة + لوحة تحكم
          </span>
          <span className="chip gray">MV3 · يشتغل على Kiwi وChrome</span>
        </div>
        <h2>السؤال يتقرأ، إجابتك تتلصق، والاختيار والزرار يتعملوا بدالك.</h2>
        <p>
          MR1 بيشتغل جوه الصفحة: بيلقط نص السؤال وخياراته، بينسخهم لك في ثانية، وانت بتلصق الإجابة الجاهزة — هو بيختار
          الحرف الصح، بيكتب الكود في المحرر، ويضغط «التالي» أو «إرسال». كل ده على المنصة اللي انت عليها، من غير أي API أو
          تسجيل.
        </p>
        <div className="row">
          <a className="btn primary" href={GITHUB_ZIP_URL} target="_blank" rel="noreferrer">
            <Download size={15} /> تنزيل ZIP من GitHub (أضمن)
          </a>
          <button type="button" className="btn ghost" onClick={download} disabled={downloading}>
            {downloading ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            تنزيل من اللوحة
          </button>
          <button type="button" className="btn green" onClick={sync} disabled={syncing}>
            {syncing ? <Loader2 size={15} /> : <RefreshCw size={15} />}
            زامن الملفات مع الإضافة
          </button>
          <button type="button" className="btn ghost" onClick={() => onNavigate('sandbox')}>
            <FlaskConical size={15} /> جرّب الـ Selectors
          </button>
        </div>
        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="small dim">رابط الملف (افتحه في تاب جديد أو انسخه في المتصفح):</span>
          <span className="mono small" style={{ background: 'rgba(255,255,255,.05)', padding: '3px 8px', borderRadius: 7 }}>
            {typeof window !== 'undefined' ? `${window.location.origin}/mr1-extension.zip` : '/mr1-extension.zip'}
          </span>
          <CopyButton
            value={typeof window !== 'undefined' ? `${window.location.origin}/mr1-extension.zip` : '/mr1-extension.zip'}
            label="انسخ الرابط"
          />
        </div>
        <p className="small dim" style={{ marginTop: 8 }}>
          على الموبايل: لو الزرار مافتحش التحميل، اضغط مطوّل على «رابط مباشر للزيب» ← «تنزيل الرابط». ده أضمن من تحميل
          الـ blob على أندرويد.
        </p>
      </section>

      <div className="grid four">
        <div className="stat">
          <div className="label">ملفات المواقع</div>
          <div className="value">{store.profiles.length}</div>
        </div>
        <div className="stat">
          <div className="label">عمليات مسجّلة</div>
          <div className="value">{stats.total}</div>
        </div>
        <div className="stat">
          <div className="label">نسبة النجاح</div>
          <div className="value">{stats.rate}%</div>
        </div>
        <div className="stat">
          <div className="label">آخر عملية</div>
          <div className="value" style={{ fontSize: 16 }}>{fmtAgo(stats.last)}</div>
        </div>
      </div>

      <div className="grid two">
        <section className="card">
          <div className="card-head">
            <Puzzle size={18} color="#a5b4fc" />
            <div>
              <h2>التثبيت في 4 خطوات</h2>
              <p>مرة واحدة بس، وبعدها بتفتح اللوحة من أي صفحة.</p>
            </div>
          </div>
          <div className="steps">
            <div className="step">
              <div className="num">1</div>
              <div className="body">
                <strong>نزّل ملف ZIP</strong>
                <p>اضغط «تحميل الإضافة» فوق، أو نزّل مجلد <span className="mono">extension</span> من المستودع.</p>
              </div>
            </div>
            <div className="step">
              <div className="num">2</div>
              <div className="body">
                <strong>ثبّتها في Kiwi (من غير كمبيوتر)</strong>
                <p>
                  في Kiwi: القائمة <b>⋮</b> ← <b>الإضافات / Extensions</b> ← فعّل <b>وضع المطوّر / Developer mode</b> ← اضغط{' '}
                  <b>+</b> ← <b>من ملف / From file</b> ← اختار <span className="mono">mr1-extension.zip</span> اللي نزّلته.
                  <br />
                  مبقتش شايف <b>+</b>؟ اقفل الصفحة وافتحها تاني بعد تفعيل وضع المطوّر. لسه مفيش؟ استخدم{' '}
                  <b>Lemur</b> أو <b>Edge Canary</b> أو <b>Quetta</b> — نفس الخطوات.
                </p>
              </div>
            </div>
            <div className="step">
              <div className="num">3</div>
              <div className="body">
                <strong>افتح اللوحة على صفحة الدرس</strong>
                <p>
                  زرار <b>MR1</b> العائم على يمين الصفحة، أو اختصار <span className="kbd">Alt</span> +{' '}
                  <span className="kbd">Shift</span> + <span className="kbd">M</span>.
                </p>
              </div>
            </div>
            <div className="step">
              <div className="num">4</div>
              <div className="body">
                <strong>الصق الإجابة واضغط Enter</strong>
                <p>
                  الصق <span className="mono">B</span> أو <span className="mono">B,C</span> أو كود كامل، وبعدها{' '}
                  <span className="kbd">Ctrl</span> + <span className="kbd">Enter</span> = تعبئة + التالي + نسخ السؤال
                  الجديد تلقائيًا.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <MousePointerClick size={18} color="#6ee7b7" />
            <div>
              <h2>طبقة تانية: ملفات المواقع</h2>
              <p>لو المنصة ليها Form معقّد، اضبط الـ Selectors مرة واحدة.</p>
            </div>
          </div>
          <div className="stack small muted">
            <div className="row">
              <CheckCircle2 size={14} color="#34d399" />
              <span>لو مفيش ملف مخصص، MR1 بيستنتج السؤال والخيارات لوحده.</span>
            </div>
            <div className="row">
              <CheckCircle2 size={14} color="#34d399" />
              <span>في «مختبر Selectors» بتلصق HTML الصفحة وتضغط على العنصر — الـ selector بيتولّد جاهز.</span>
            </div>
            <div className="row">
              <CheckCircle2 size={14} color="#34d399" />
              <span>«زامن مع الإضافة» بيبعت الملفات مباشرة لـ chrome.storage بعد موافقتك مرة واحدة.</span>
            </div>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn ghost sm" onClick={() => onNavigate('profiles')}>
              ملفات المواقع <ArrowLeft size={13} />
            </button>
            <button type="button" className="btn ghost sm" onClick={() => onNavigate('settings')}>
              الإعدادات
            </button>
          </div>

          <div style={{ height: 1, background: 'var(--line)', margin: '16px 0' }} />

          <div className="stack small">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">
                {extensionOnline ? 'الإضافة متصلة بالصفحة دي ✔' : 'الإضافة مش متصلة بالصفحة دي'}
              </span>
              <span className={`chip ${extensionOnline ? 'green' : 'gray'}`}>
                <ShieldCheck size={12} /> {extensionOnline ? 'المزامنة شغالة' : 'مزامنة معطّلة'}
              </span>
            </div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">Supabase</span>
              <span className={`chip ${cloud.state === 'ok' ? 'green' : cloud.state === 'error' ? 'red' : 'gray'}`}>
                {cloud.state === 'off' ? 'اختياري — غير مفعّل' : cloud.message}
              </span>
            </div>
            {cloud.state !== 'off' && (
              <button type="button" className="btn ghost sm" onClick={syncNow}>
                <RefreshCw size={12} /> مزامنة السحابة الآن
              </button>
            )}
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <Sparkles size={18} color="#6ee7b7" />
          <div>
            <h2>QUREO me-portal — الإعداد الموصى به</h2>
            <p>الملف المدمج «QUREO — me-portal» بيتفعّل تلقائي على <span className="mono">me-portal.qureo.education</span>.</p>
          </div>
          <div className="actions">
            <button type="button" className="btn ghost sm" onClick={() => onNavigate('sandbox')}>
              <FlaskConical size={13} /> ضبط الـ Selectors
            </button>
          </div>
        </div>
        <div className="grid two">
          <div className="stack small muted">
            <div className="row"><CheckCircle2 size={14} color="#34d399" /><span><b>أكمل الكود:</b> لو الصفحة فيها أكتر من فراغ، بنوزّع أسطر إجابتك عليهم بالترتيب.</span></div>
            <div className="row"><CheckCircle2 size={14} color="#34d399" /><span><b>اكتب الكود:</b> Monaco/CodeMirror/textarea — الكتابة بتطلق <span className="mono">input</span> عشان الموقع يحس بيها.</span></div>
            <div className="row"><CheckCircle2 size={14} color="#34d399" /><span><b>اختيارات:</b> حرف أو نص أو رقم → ضغطة على الاختيار الصح بس.</span></div>
          </div>
          <div className="stack small muted">
            <div className="row"><Zap size={14} color="#fcd38d" /><span><b>طابور أوتوماتيك:</b> تلصق كل الإجابات مرة واحدة → يعبّي ويضغط «التالي» ويكرّر لوحده، ومابيسلّمش أبدًا.</span></div>
            <div className="row"><MousePointerClick size={14} color="#a5b4fc" /><span><b>🎯 التقاط العناصر:</b> تعلّم الأداة عناصر QUREO بضغطة — أدق من أي تخمين.</span></div>
            <div className="row"><ShieldCheck size={14} color="#7ee2bd" /><span>لو الدرس جوه iframe، اللوحة بتحاول تشتغل جواه كمان.</span></div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <PlayCircle size={18} color="#a5b4fc" />
          <div>
            <h2>شكل الدورة الكاملة</h2>
            <p>خمس ثواني لكل سؤال، وانت مش بتلمس الماوس غير مرة واحدة.</p>
          </div>
        </div>
        <div className="grid three">
          {[
            { t: '1 · التقاط', d: 'MR1 بيقرأ السؤال والخيارات وينسخهم للحافظة، جاهزين للّصق في أي شات.' },
            { t: '2 · لصق', d: 'تلصق إجابة مثل «B» أو «B,C» أو كود كامل في خانة الإجابة جوه اللوحة.' },
            { t: '3 · تنفيذ', d: 'بيختار الاختيار الصح، يكتب الكود في Monaco/CodeMirror، ويضغط التالي أو الإرسال.' },
          ].map((x) => (
            <div key={x.t} className="stat">
              <div className="label" style={{ color: '#a5b4fc', fontWeight: 700 }}>{x.t}</div>
              <div className="small muted" style={{ marginTop: 4 }}>{x.d}</div>
            </div>
          ))}
        </div>
        <p className="small dim" style={{ marginTop: 14 }}>
          آخر نمط استخدمته:{' '}
          {store.runs[0] ? (
            <>
              <b style={{ color: 'var(--text)' }}>{MODE_LABELS[store.runs[0].mode] || store.runs[0].mode}</b> على{' '}
              <span className="mono">{store.runs[0].site || '—'}</span>
            </>
          ) : (
            'لسه مفيش عمليات مسجّلة.'
          )}
        </p>
      </section>

      <section className="card tight">
        <p className="small dim" style={{ lineHeight: 1.8 }}>
          <b style={{ color: 'var(--muted)' }}>ملاحظة مهمة:</b> الأداة دي بتساعدك على الميكانيكا (قراءة، نسخ، اختيار،
          ضغط أزرار) — الإجابة نفسها بتيجي منك. استخدمها في التدريب والمذاكرة، والتزم بشروط استخدام المنصة بتاعتك لو
          الاختبارات بتُنعَد للدرجات. مفيش بيانات بتتبعت لأي سيرفر غير لو فعّلت Supabase بنفسك.
        </p>
      </section>
    </>
  );
}
