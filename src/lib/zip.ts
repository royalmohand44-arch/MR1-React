const STATIC_ZIP = '/mr1-extension.zip';

const triggerDownload = (href: string, filename: string, revoke = false) => {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(href), 4000);
};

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

/**
 * التحميل: بنجرّب الملف الثابت `/mr1-extension.zip` الأول لأنه أضمن على الموبايل
 * (روابط الـ blob كتير بتفشل في متصفحات أندرويد). لو مش موجود، بنبني الزيب في المتصفح.
 */
export async function downloadExtensionZip() {
  try {
    const head = await fetch(STATIC_ZIP, { method: 'HEAD', cache: 'no-store' });
    if (head.ok) {
      triggerDownload(STATIC_ZIP, 'mr1-extension.zip');
      return 'static';
    }
  } catch (err) {
    /* نجرب الطريقة التانية */
  }
  const blob = await buildExtensionZip();
  triggerDownload(URL.createObjectURL(blob), 'mr1-extension.zip', true);
  return 'browser';
}
