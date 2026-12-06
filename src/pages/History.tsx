import { useMemo, useState } from 'react';
import { Download, History as HistoryIcon, Search, Trash2, Wand2 } from 'lucide-react';
import { useStore, newRunId } from '../lib/store';
import { MODE_LABELS } from '../lib/defaults';
import { Empty, useToast } from '../components/ui';
import { pullExtensionHistory } from '../lib/bridge';
import type { Run } from '../lib/types';

const timeLabel = (ts: number) =>
  new Date(ts).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function HistoryPage() {
  const { store, addRun, clearRuns } = useStore();
  const { push } = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | 'filled' | 'failed'>('all');
  const [importing, setImporting] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return store.runs.filter((run) => {
      if (status !== 'all' && run.status !== status) return false;
      if (!q) return true;
      return `${run.site} ${run.answer} ${run.question} ${run.note || ''}`.toLowerCase().includes(q);
    });
  }, [store.runs, query, status]);

  const importFromExtension = async () => {
    setImporting(true);
    try {
      const res = await pullExtensionHistory();
      if (!res.ok || !res.history) {
        push(res.reason === 'no-extension' ? 'مفيش إضافة متصلة بالصفحة دي' : 'تعذّر سحب السجل', 'err');
        return;
      }
      const existing = new Set(store.runs.map((r) => `${r.ts}-${r.answer}`));
      let added = 0;
      res.history.forEach((entry) => {
        const key = `${entry.ts}-${entry.answer}`;
        if (existing.has(key)) return;
        existing.add(key);
        addRun({
          id: newRunId(),
          ts: Number(entry.ts) || Date.now(),
          site: String(entry.site || ''),
          url: String(entry.url || ''),
          question: String(entry.question || ''),
          answer: String(entry.answer || ''),
          mode: (entry.mode as Run['mode']) || 'none',
          status: entry.status === 'failed' ? 'failed' : 'filled',
          note: entry.note ? String(entry.note) : '',
        });
        added += 1;
      });
      push(added ? `اتضاف ${added} عملية من الإضافة` : 'السجل محدّث بالفعل', added ? 'ok' : 'err');
    } finally {
      setImporting(false);
    }
  };

  const exportRuns = () => {
    const blob = new Blob([JSON.stringify(store.runs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mr1-history.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <section className="card">
      <div className="card-head">
        <HistoryIcon size={18} color="#a5b4fc" />
        <div>
          <h2>كل العمليات</h2>
          <p>الإضافة بتسجّل كل تعبئة وضغطة — اسحبها هنا للمراجعة أو للنسخ الاحتياطي.</p>
        </div>
        <div className="actions">
          <button type="button" className="btn primary sm" onClick={importFromExtension} disabled={importing}>
            <Wand2 size={13} /> اسحب من الإضافة
          </button>
          <button type="button" className="btn ghost sm" onClick={exportRuns} disabled={!store.runs.length}>
            <Download size={13} /> تصدير
          </button>
          <button
            type="button"
            className="btn danger sm"
            disabled={!store.runs.length}
            onClick={() => window.confirm('مسح كل السجل؟') && (clearRuns(), push('السجل اتمسح'))}
          >
            <Trash2 size={13} /> مسح
          </button>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 12 }}>
        <label className="field" style={{ flex: 1, minWidth: 200 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Search size={13} /> بحث
          </span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="موقع، إجابة، ملاحظة…" />
        </label>
        <label className="field">
          الحالة
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="all">الكل</option>
            <option value="filled">نجحت</option>
            <option value="failed">فشلت</option>
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <Empty
          icon={<HistoryIcon size={26} />}
          title={store.runs.length ? 'مفيش نتائج للفلتر ده' : 'السجل فاضي'}
          hint="افتح لوحة MR1 على صفحة سؤال، هيبدأ يتسجّل هنا تلقائيًا. أو اضغط «اسحب من الإضافة»."
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الوقت</th>
                <th>الموقع</th>
                <th>النمط</th>
                <th>الإجابة</th>
                <th>ملاحظة</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((run) => (
                <tr key={run.id}>
                  <td className="mono" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{timeLabel(run.ts)}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>{run.site || '—'}</td>
                  <td><span className="chip gray">{MODE_LABELS[run.mode] || run.mode}</span></td>
                  <td className="cell-text mono" style={{ fontSize: 11.5, maxWidth: 220 }} title={run.answer}>
                    {run.answer || '—'}
                  </td>
                  <td className="cell-text dim" style={{ maxWidth: 200 }} title={run.note}>
                    {run.note || '—'}
                  </td>
                  <td>
                    <span className={`chip ${run.status === 'filled' ? 'green' : 'red'}`}>
                      {run.status === 'filled' ? 'نجحت' : 'فشلت'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
