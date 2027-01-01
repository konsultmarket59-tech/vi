/* Защита контента от быстрого копирования: выделение, копирование, перетаскивание картинок,
   контекстное меню и «сохранить страницу» заблокированы вне полей ввода.
   Это фильтр от случайного копирования и простых парсеров, а не абсолютная защита:
   опубликованный в браузере код технически доступен любому посетителю. */
(function () {
'use strict';
if (window.__PREVIEW) return; // режим просмотра заявки сотрудником — не мешаем работе
var stop = function (e) { e.preventDefault(); e.stopPropagation(); };
var editable = function (t) { return t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]'); };
document.addEventListener('contextmenu', function (e) { if (!editable(e.target)) stop(e); });
document.addEventListener('copy', function (e) { if (!editable(e.target)) stop(e); });
document.addEventListener('cut', function (e) { if (!editable(e.target)) stop(e); });
document.addEventListener('selectstart', function (e) { if (!editable(e.target)) stop(e); });
document.addEventListener('dragstart', function (e) {
  var t = e.target;
  if (t && (t.tagName === 'IMG' || (t.closest && t.closest('img')))) stop(e);
});
addEventListener('keydown', function (e) {
  var k = (e.key || '').toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'u')) return stop(e); // сохранить страницу / исходник
  if (e.key === 'F12') return stop(e);
  if (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) return stop(e);
});
})();
