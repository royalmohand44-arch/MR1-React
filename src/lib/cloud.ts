import type { SupabaseClient } from '@supabase/supabase-js';
import type { Run, SiteProfile } from './types';

// supabase-js بيتحمّل عند الحاجة بس (90KB) — المزامنة اختيارية
let cache: { url: string; key: string; client: SupabaseClient } | null = null;

export async function getClient(url: string, key: string): Promise<SupabaseClient | null> {
  const cleanUrl = (url || '').trim().replace(/\/$/, '');
  const cleanKey = (key || '').trim();
  if (!cleanUrl || !cleanKey) return null;
  if (cache && cache.url === cleanUrl && cache.key === cleanKey) return cache.client;
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(cleanUrl, cleanKey, { auth: { persistSession: false } });
    cache = { url: cleanUrl, key: cleanKey, client };
    return client;
  } catch (err) {
    console.warn('[MR1] supabase init failed', err);
    return null;
  }
}

export async function testConnection(url: string, key: string): Promise<{ ok: boolean; message: string }> {
  const client = await getClient(url, key);
  if (!client) return { ok: false, message: 'الرابط أو المفتاح ناقص' };
  const { error } = await client.from('mr1_runs').select('id', { count: 'exact', head: true }).limit(1);
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'الاتصال ناجح' };
}

export async function pullRuns(url: string, key: string, limit = 200): Promise<Run[]> {
  const client = await getClient(url, key);
  if (!client) return [];
  const { data, error } = await client.from('mr1_runs').select('*').order('ts', { ascending: false }).limit(limit);
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    ts: Number(row.ts),
    site: String(row.site || ''),
    url: String(row.url || ''),
    question: String(row.question || ''),
    answer: String(row.answer || ''),
    mode: row.mode || 'none',
    status: row.status === 'failed' ? 'failed' : 'filled',
    note: row.note ? String(row.note) : '',
  }));
}

export async function pullProfiles(url: string, key: string): Promise<SiteProfile[]> {
  const client = await getClient(url, key);
  if (!client) return [];
  const { data, error } = await client.from('mr1_profiles').select('data');
  if (error || !data) return [];
  return data.map((row) => row.data as SiteProfile).filter(Boolean);
}

export async function pushRun(url: string, key: string, run: Run): Promise<boolean> {
  const client = await getClient(url, key);
  if (!client) return false;
  const { error } = await client.from('mr1_runs').upsert({
    id: run.id,
    ts: run.ts,
    site: run.site,
    url: run.url,
    question: run.question,
    answer: run.answer,
    mode: run.mode,
    status: run.status,
    note: run.note || '',
  });
  return !error;
}

export async function pushProfiles(url: string, key: string, profiles: SiteProfile[]): Promise<boolean> {
  const client = await getClient(url, key);
  if (!client || !profiles.length) return false;
  const rows = profiles.map((p) => ({ id: p.id, name: p.name, url_pattern: p.urlPattern, data: p, updated_at: new Date(p.updatedAt || Date.now()).toISOString() }));
  const { error } = await client.from('mr1_profiles').upsert(rows);
  return !error;
}

export async function deleteProfile(url: string, key: string, id: string): Promise<boolean> {
  const client = await getClient(url, key);
  if (!client) return false;
  const { error } = await client.from('mr1_profiles').delete().eq('id', id);
  return !error;
}
