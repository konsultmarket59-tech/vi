/* Мобильное меню-гамбургер для SPA-шапки (.top) и серверных страниц (.site-top): клавиатура, Escape, возврат фокуса. */
(function () {
'use strict';
function init() {
  document.querySelectorAll('[data-burger]').forEach((btn) => {
    const id = btn.getAttribute('aria-controls');
    const nav = id && document.getElementById(id);
    if (!nav) return;
    const close = (returnFocus) => {
      nav.classList.remove('m-open');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'Открыть меню');
      document.body.classList.remove('nav-open');
      if (returnFocus) btn.focus({ preventScroll: true });
    };
    const open = () => {
      nav.classList.add('m-open');
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('aria-label', 'Закрыть меню');
      document.body.classList.add('nav-open');
      const first = nav.querySelector('a, button');
      if (first) first.focus({ preventScroll: true });
    };
    btn.onclick = () => (nav.classList.contains('m-open') ? close(false) : open());
    nav.addEventListener('click', (e) => {
      const t = e.target.closest('a');
      if (t && !t.classList.contains('nav-sub-trigger')) close(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('m-open')) close(true);
    });
    document.addEventListener('click', (e) => {
      if (!nav.classList.contains('m-open')) return;
      if (nav.contains(e.target) || btn.contains(e.target)) return;
      close(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1080 && nav.classList.contains('m-open')) close(false);
    });
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
