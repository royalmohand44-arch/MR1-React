/* MR1 — اختيار الملف المناسب حسب رابط الصفحة */
// var مش const: كل ملفات الـ content script بتتقيّم في نفس الـ global scope،
// فالـ const المتكرر بيكسر التحميل (Identifier has already been declared).
var MR1 = (globalThis.MR1 = globalThis.MR1 || {});

MR1.globToRegex = (pattern) => {
  const p = String(pattern || '').trim();
  if (!p || p === '*') return /.*/i;
  const escaped = p.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  // النجمة = أي حاجة (بما فيها /) — نمط زي example.com/quiz* لازم يطابق /quiz/3
  const body = escaped.replace(/\*+/g, '.*');
  try {
    return new RegExp(`^${body}$`, 'i');
  } catch (err) {
    return /.*/i;
  }
};

MR1.urlMatches = (pattern, url) => {
  const p = String(pattern || '').trim();
  if (!p || p === '*') return true;
  const re = MR1.globToRegex(p.replace(/^https?:\/\//i, '').replace(/\/$/, ''));
  const full = String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  if (re.test(full)) return true;
  const hostPath = full.replace(/\/.*$/, '');
  return re.test(hostPath);
};

MR1.pickProfile = (profiles, url) => {
  const list = Array.isArray(profiles) && profiles.length ? profiles : MR1.DEFAULT_PROFILES;
  const hit = list
    .filter((p) => p && p.urlPattern && p.urlPattern !== '*')
    .find((p) => MR1.urlMatches(p.urlPattern, url));
  if (hit) return hit;
  return list.find((p) => p.id === 'generic') || list[0];
};

MR1.profileFor = async (url) => {
  const profiles = await MR1.loadProfiles();
  return { profile: MR1.pickProfile(profiles, url), profiles };
};

MR1.guessNextTexts = (profile) =>
  (profile && profile.nextTexts && profile.nextTexts.length ? profile.nextTexts : MR1.DEFAULT_PROFILES[0].nextTexts);

MR1.guessSubmitTexts = (profile) =>
  (profile && profile.submitTexts && profile.submitTexts.length ? profile.submitTexts : MR1.DEFAULT_PROFILES[0].submitTexts);
