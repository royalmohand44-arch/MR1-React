/** يبني ZIP للإضافة من الملفات اللي اتنسخت في public/extension أثناء البناء */
export async function buildExtensionZip(): Promise<Blob> {
  const res = await fetch('/extension/files.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('ملفات الإضافة مش موجودة — شغّل npm run sync:ext');
  const files = (await res.json()) as string[];

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  // الملفات في جذر الأرشيف — manifest.json لازم يكون في الجذر عشان التركيب يشتغل
  const folder = zip;

  await Promise.all(
    files.map(async (path) => {
      const fileRes = await fetch(`/extension/${path}`, { cache: 'no-store' });
      if (!fileRes.ok) throw new Error(`تعذّر تحميل ${path}`);
      folder.file(path, await fileRes.text());
    })
  );

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export async function downloadExtensionZip() {
  const blob = await buildExtensionZip();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'mr1-extension.zip';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
