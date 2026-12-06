#!/usr/bin/env node
/**
 * ينسخ مجلد extension/ إلى public/extension عشان:
 *  1) المستخدم ياخد ZIP جاهز من اللوحة مباشرة (بدون ما يفتح GitHub)
 *  2) ملفات الإضافة تفضل نسخة واحدة مصدرها مجلد extension/
 */
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'extension');
const dest = join(root, 'public', 'extension');

async function walk(dir, base = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full, base)));
    else files.push(relative(base, full).split('\\').join('/'));
  }
  return files;
}

try {
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true });
  await cp(src, dest, { recursive: true });

  const files = await walk(dest);
  const ordered = [
    ...files.filter((f) => f === 'manifest.json'),
    ...files.filter((f) => f !== 'manifest.json').sort(),
  ];
  await writeFile(join(dest, 'files.json'), JSON.stringify(ordered, null, 2) + '\n', 'utf8');

  console.log(`[MR1] extension → public/extension (${ordered.length} ملف)`);
} catch (err) {
  console.error('[MR1] تعذّر نسخ ملفات الإضافة:', err.message);
  process.exitCode = 1;
}
