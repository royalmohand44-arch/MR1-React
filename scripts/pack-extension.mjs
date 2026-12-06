#!/usr/bin/env node
/** يبني public/mr1-extension.zip محليًا (نفس اللي زر التحميل بيعمله في المتصفح) */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'public', 'extension');
const out = join(root, 'public', 'mr1-extension.zip');
const releaseOut = join(root, 'release', 'mr1-extension.zip');

const files = JSON.parse(await readFile(join(src, 'files.json'), 'utf8'));
const zip = new JSZip();
const folder = zip; // manifest.json في جذر الأرشيف

for (const file of files) {
  folder.file(file, await readFile(join(src, file)));
}

await mkdir(dirname(out), { recursive: true });
const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
await writeFile(out, buffer);
// نسخة في release/ عشان الرابط المباشر من GitHub (raw) يفضل شغال
await mkdir(dirname(releaseOut), { recursive: true });
await writeFile(releaseOut, buffer);
console.log(`[MR1] ${out} + release/ (${(buffer.length / 1024).toFixed(1)} KB)`);
