import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Run, Settings, SiteProfile, Store } from './types';
import { EMPTY_STORE, DEFAULT_SETTINGS } from './defaults';
import { pullProfiles, pullRuns, pushProfiles, pushRun, testConnection } from './cloud';

const STORAGE_KEY = 'mr1.dashboard.v1';

function readLocal(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STORE;
    const parsed = JSON.parse(raw) as Partial<Store>;
    return {
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      runs: Array.isArray(parsed.runs) ? parsed.runs : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}), cloud: { ...DEFAULT_SETTINGS.cloud, ...((parsed.settings || {}).cloud || {}) } },
      updatedAt: Number(parsed.updatedAt || 0),
    };
  } catch (err) {
    return EMPTY_STORE;
  }
}

function writeLocal(store: Store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('[MR1] تعذّر الحفظ المحلي', err);
  }
}

export type CloudStatus = { state: 'off' | 'idle' | 'syncing' | 'ok' | 'error'; message: string };

type StoreContextValue = {
  store: Store;
  loaded: boolean;
  cloud: CloudStatus;
  upsertProfile: (profile: SiteProfile) => void;
  deleteProfile: (id: string) => void;
  duplicateProfile: (id: string) => SiteProfile | null;
  importProfiles: (profiles: SiteProfile[], mode: 'merge' | 'replace') => number;
  addRun: (run: Run) => void;
  clearRuns: () => void;
  setSettings: (patch: Partial<Settings>) => void;
  reset: () => void;
  syncNow: () => Promise<void>;
  testCloud: () => Promise<{ ok: boolean; message: string }>;
};

const StoreContext = createContext<StoreContextValue | null>(null);

const uid = () => `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const sanitizeProfile = (raw: Partial<SiteProfile>): SiteProfile | null => {
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : []);
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    name: raw.name.trim(),
    urlPattern: (raw.urlPattern || '*').trim(),
    questionSelectors: arr(raw.questionSelectors),
    answerInputSelectors: arr(raw.answerInputSelectors),
    optionSelectors: arr(raw.optionSelectors),
    nextButtonSelectors: arr(raw.nextButtonSelectors),
    submitButtonSelectors: arr(raw.submitButtonSelectors),
    nextTexts: arr(raw.nextTexts),
    submitTexts: arr(raw.submitTexts),
    codeMode: raw.codeMode || 'auto',
    optionLetters: raw.optionLetters || 'ABCDEFGH',
    notes: raw.notes || '',
    updatedAt: Date.now(),
  };
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<Store>(EMPTY_STORE);
  const [loaded, setLoaded] = useState(false);
  const [cloud, setCloud] = useState<CloudStatus>({ state: 'off', message: 'غير مفعّل' });
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    const initial = readLocal();
    setStore(initial);
    setLoaded(true);
    const enabled = initial.settings.cloud.enabled && initial.settings.cloud.url && initial.settings.cloud.anonKey;
    setCloud(enabled ? { state: 'idle', message: 'مفعّل — لسه مزامنة' } : { state: 'off', message: 'غير مفعّل' });
  }, []);

  const commit = useCallback((updater: (prev: Store) => Store) => {
    setStore((prev) => {
      const next = { ...updater(prev), updatedAt: Date.now() };
      writeLocal(next);
      return next;
    });
  }, []);

  const cloudReady = (s: Store) => s.settings.cloud.enabled && !!s.settings.cloud.url && !!s.settings.cloud.anonKey;

  const upsertProfile = useCallback(
    (profile: SiteProfile) => {
      commit((prev) => {
        const clean = { ...profile, updatedAt: Date.now() };
        const exists = prev.profiles.some((p) => p.id === clean.id);
        const profiles = exists ? prev.profiles.map((p) => (p.id === clean.id ? clean : p)) : [...prev.profiles, clean];
        if (cloudReady(prev)) void pushProfiles(prev.settings.cloud.url, prev.settings.cloud.anonKey, [clean]);
        return { ...prev, profiles };
      });
    },
    [commit]
  );

  const deleteProfile = useCallback(
    (id: string) => {
      commit((prev) => ({ ...prev, profiles: prev.profiles.filter((p) => p.id !== id) }));
    },
    [commit]
  );

  const duplicateProfile = useCallback(
    (id: string) => {
      const src = storeRef.current.profiles.find((p) => p.id === id);
      if (!src) return null;
      const copy: SiteProfile = { ...src, id: uid(), name: `${src.name} — نسخة`, updatedAt: Date.now() };
      commit((prev) => ({ ...prev, profiles: [...prev.profiles, copy] }));
      return copy;
    },
    [commit]
  );

  const importProfiles = useCallback(
    (list: SiteProfile[], mode: 'merge' | 'replace') => {
      const cleaned = list.map((p) => sanitizeProfile(p)).filter((p): p is SiteProfile => !!p);
      commit((prev) => {
        if (mode === 'replace') return { ...prev, profiles: cleaned };
        const map = new Map(prev.profiles.map((p) => [p.id, p]));
        cleaned.forEach((p) => map.set(p.id, p));
        return { ...prev, profiles: Array.from(map.values()) };
      });
      return cleaned.length;
    },
    [commit]
  );

  const addRun = useCallback(
    (run: Run) => {
      commit((prev) => ({ ...prev, runs: [run, ...prev.runs].slice(0, 500) }));
    },
    [commit]
  );

  const clearRuns = useCallback(() => commit((prev) => ({ ...prev, runs: [] })), [commit]);

  const setSettings = useCallback(
    (patch: Partial<Settings>) => {
      commit((prev) => ({ ...prev, settings: { ...prev.settings, ...patch, cloud: { ...prev.settings.cloud, ...(patch.cloud || {}) } } }));
      const next = { ...storeRef.current.settings, ...patch, cloud: { ...storeRef.current.settings.cloud, ...(patch.cloud || {}) } };
      const on = next.cloud.enabled && !!next.cloud.url && !!next.cloud.anonKey;
      setCloud((cur) => (on ? (cur.state === 'ok' ? cur : { state: 'idle', message: 'مفعّل — لسه مزامنة' }) : { state: 'off', message: 'غير مفعّل' }));
    },
    [commit]
  );

  const reset = useCallback(() => {
    commit(() => ({ ...EMPTY_STORE, settings: DEFAULT_SETTINGS, profiles: [], runs: [] }));
    setCloud({ state: 'off', message: 'غير مفعّل' });
  }, [commit]);

  const testCloud = useCallback(async () => {
    const { url, anonKey } = storeRef.current.settings.cloud;
    setCloud({ state: 'syncing', message: 'بختبر الاتصال…' });
    const res = await testConnection(url, anonKey);
    setCloud({ state: res.ok ? 'ok' : 'error', message: res.message });
    return res;
  }, []);

  const syncNow = useCallback(async () => {
    const { cloud: cfg } = storeRef.current.settings;
    if (!cfg.enabled || !cfg.url || !cfg.anonKey) {
      setCloud({ state: 'error', message: 'الإعدادات ناقصة — ضيف رابط Supabase والمفتاح' });
      return;
    }
    setCloud({ state: 'syncing', message: 'بزامن…' });
    try {
      const [remoteRuns, remoteProfiles] = await Promise.all([pullRuns(cfg.url, cfg.anonKey), pullProfiles(cfg.url, cfg.anonKey)]);
      await pushProfiles(cfg.url, cfg.anonKey, storeRef.current.profiles);
      const local = storeRef.current.runs;
      const pending = local.filter((r) => !remoteRuns.some((x) => x.id === r.id));
      await Promise.all(pending.slice(0, 100).map((r) => pushRun(cfg.url, cfg.anonKey, r)));

      commit((prev) => {
        const runMap = new Map<string, Run>();
        [...remoteRuns, ...prev.runs].forEach((r) => runMap.set(r.id, r));
        const runs = Array.from(runMap.values()).sort((a, b) => b.ts - a.ts).slice(0, 500);
        const profileMap = new Map(prev.profiles.map((p) => [p.id, p]));
        remoteProfiles.forEach((p) => {
          const local = profileMap.get(p.id);
          if (!local || (p.updatedAt || 0) > (local.updatedAt || 0)) profileMap.set(p.id, { ...p, updatedAt: p.updatedAt || Date.now() });
        });
        return { ...prev, runs, profiles: Array.from(profileMap.values()) };
      });
      setCloud({ state: 'ok', message: `اتزامن — ${remoteRuns.length} عملية على السحابة` });
    } catch (err) {
      setCloud({ state: 'error', message: err instanceof Error ? err.message : 'فشلت المزامنة' });
    }
  }, [commit]);

  const value = useMemo<StoreContextValue>(
    () => ({
      store,
      loaded,
      cloud,
      upsertProfile,
      deleteProfile,
      duplicateProfile,
      importProfiles,
      addRun,
      clearRuns,
      setSettings,
      reset,
      syncNow,
      testCloud,
    }),
    [
      store,
      loaded,
      cloud,
      upsertProfile,
      deleteProfile,
      duplicateProfile,
      importProfiles,
      addRun,
      clearRuns,
      setSettings,
      reset,
      syncNow,
      testCloud,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export const newRunId = () => `r_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const newProfileId = uid;
