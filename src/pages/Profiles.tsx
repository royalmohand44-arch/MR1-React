import { useRef, useState } from 'react';
import { Boxes, Copy, Download, FlaskConical, Pencil, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useStore } from '../lib/store';
import { BUILTIN_PROFILES } from '../lib/defaults';
import type { SiteProfile } from '../lib/types';
import ProfileEditor from '../components/ProfileEditor';
import { Empty, useToast } from '../components/ui';
import { syncToExtension } from '../lib/bridge';

const downloadJson = (data: unknown, filename: string) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
};

export default function Profiles() {
  const { store, upsertProfile, deleteProfile, duplicateProfile, importProfiles } = useStore();
  const { push } = useToast();
  const [editing, setEditing] = useState<SiteProfile | null>(null);
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const openSandbox = (profile: SiteProfile) => {
    sessionStorage.setItem('mr1.sandbox.draft', JSON.stringify(profile));
    window.location.hash = '#/sandbox';
  };

  const exportAll = () => {
    downloadJson(
      { app: 'MR1', version: 1, exportedAt: new Date().toISOString(), profiles: store.profiles },
      'mr1-profiles.json'
    );
    push('الملف نزل — استورده في الإضافة من الـ popup أو استخدم «زامن»');
  };

  const onImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: SiteProfile[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed.profiles) ? parsed.profiles : [];
      if (!list.length) {
        push('الملف مفيهوش ملفات مواقع', 'err');
        return;
      }
      const count = importProfiles(list, 'merge');
      push(`اتستورد ${count} ملف`);
    } catch (err) {
      push('الملف مش JSON صالح', 'err');
    }
  };

  const sync = async () => {
    setBusy(true);
    try {
      const res = await syncToExtension(store.profiles, store.settings);
      if (res.ok) push(`اتزامن ${res.count ?? store.profiles.length} ملف مع الإضافة ✔`);
      else if (res.reason === 'no-extension') push('مفيش إضافة متصلة — ثبّتها وافتح الصفحة تاني', 'err');
      else push(`فشل: ${res.reason || 'خطأ'}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="card">
        <div className="card-head">
          <Boxes size={18} color="#a5b4fc" />
          <div>
            <h2>ملفاتك المخصّصة</h2>
            <p>
              كل ملف = منصة + Selectors دقيقة. الإضافة بتختار الملف الأوتوماتيك حسب رابط الصفحة، وبترجع للملف العام لو
              مفيش تطابق.
            </p>
          </div>
          <div className="actions">
            <button type="button" className="btn primary sm" onClick={() => setCreating(true)}>
              <Plus size={14} /> ملف جديد
            </button>
            <button type="button" className="btn ghost sm" onClick={sync} disabled={busy}>
              <RefreshCw size={13} /> زامن مع الإضافة
            </button>
            <button type="button" className="btn ghost sm" onClick={exportAll}>
              <Download size={13} /> تصدير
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
                if (file) onImport(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {store.profiles.length === 0 ? (
          <Empty
            icon={<Boxes size={26} />}
            title="مفيش ملفات مخصّصة لسه"
            hint="ابدأ بملف جديد واملا الـ Selectors من «مختبر Selectors» — أو سيب الإضافة على الوضع العام وهي هتستنتج السؤال لوحدها."
          />
        ) : (
          <div className="grid three">
            {store.profiles.map((profile) => (
              <div key={profile.id} className="card tight profile-card">
                <div className="name">
                  {profile.name}
                  {profile.urlPattern === '*' && <span className="chip gray">كل المواقع</span>}
                </div>
                <div className="pattern">{profile.urlPattern}</div>
                <div className="sel-count">
                  <span>سؤال: {profile.questionSelectors.length}</span>
                  <span>إجابة: {profile.answerInputSelectors.length}</span>
                  <span>خيارات: {profile.optionSelectors.length}</span>
                  <span>أزرار: {profile.nextButtonSelectors.length + profile.submitButtonSelectors.length}</span>
                </div>
                <div className="foot">
                  <button type="button" className="btn ghost sm" onClick={() => setEditing(profile)}>
                    <Pencil size={12} /> تعديل
                  </button>
                  <button type="button" className="btn ghost sm" onClick={() => openSandbox(profile)}>
                    <FlaskConical size={12} /> اختبر
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm icon"
                    title="نسخة"
                    onClick={() => {
                      const copy = duplicateProfile(profile.id);
                      if (copy) push('اتعملت نسخة');
                    }}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    className="btn danger sm icon"
                    title="حذف"
                    onClick={() => {
                      if (window.confirm(`حذف «${profile.name}»؟`)) {
                        deleteProfile(profile.id);
                        push('اتحذف');
                      }
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <Boxes size={18} color="#6ee7b7" />
          <div>
            <h2>الملفات المدمجة</h2>
            <p>جاهزة مع الإضافة — تقدر تعمل منها نسخة وتعدّلها.</p>
          </div>
        </div>
        <div className="grid four">
          {BUILTIN_PROFILES.map((profile) => (
            <div key={profile.id} className="card tight profile-card">
              <div className="name">
                {profile.name} <span className="chip green">مدمج</span>
              </div>
              <div className="pattern">{profile.urlPattern}</div>
              <div className="foot">
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    const copy: SiteProfile = {
                      ...profile,
                      id: `p_${Date.now().toString(36)}`,
                      name: `${profile.name} — نسخة`,
                      urlPattern: profile.urlPattern === '*' ? 'example.com/*' : profile.urlPattern,
                      builtIn: false,
                      updatedAt: Date.now(),
                    };
                    upsertProfile(copy);
                    push('اتعملت نسخة قابلة للتعديل');
                  }}
                >
                  <Copy size={12} /> نسخة
                </button>
                <button type="button" className="btn ghost sm" onClick={() => openSandbox(profile)}>
                  <FlaskConical size={12} /> اختبر
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {(creating || editing) && (
        <ProfileEditor
          initial={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSave={(profile) => {
            upsertProfile(profile);
            push('الملف اتحفظ — اضغط «زامن مع الإضافة» عشان يوصلها');
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
