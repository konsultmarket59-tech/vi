// Правила показа проекта в публичном каталоге и знака «Проверено».
'use strict';
function isTest(pr, ownerName) {
  const t = String((pr && pr.title) || ''), a = String(ownerName || '');
  return /^тест\b/i.test(t) || /^test\b/i.test(t) || /^тест\b/i.test(a)
    || /с ошибками в кабинет|сразу в каталог/i.test(t);
}
function isVerified(pr) {
  if (!pr || !pr.verify || pr.verify.status !== 'verified') return false;
  if (pr.quality && +pr.quality.errs > 0) return false;
  return true;
}
function isPublicProject(pr, ownerName) {
  if (!pr || pr.status !== 'published') return false;
  if (!Array.isArray(pr.files) || !pr.files.length) return false;
  if (pr.quality && +pr.quality.errs > 0) return false;
  if (isTest(pr, ownerName)) return false;
  return true;
}
module.exports = { isTest, isVerified, isPublicProject };
