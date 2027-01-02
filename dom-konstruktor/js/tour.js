/* Необязательное ручное обучение: только по кнопке «Обучение», немодальные подсказки без тёмной вуали,
   без глобального scrollIntoView и без автозапуска по IntersectionObserver. */
(function () {
'use strict';
const DK = window.DK, $ = (s, r) => (r || document).querySelector(s);
const STEPS = [
  { sel: '#shapes', t: 'Форма и размеры дома', d: 'Выберите заготовку формы — потом стены можно тянуть прямо на плане. Этажность переключается рядом.', view: 'plan' },
  { sel: '#wbBudget', t: 'Бюджет и проверки всегда на виду', d: 'Верхняя полоса показывает живой ориентир стоимости тёплого контура. Нажмите на цену или «Мой результат», чтобы открыть состав бюджета, проверки и PDF.', view: 'plan', openBudget: true },
  { sel: '#c2d', t: 'План — рабочее поле', d: 'Нажмите на комнату, чтобы назначить помещение. Тяните стены, окна и двери; колёсико мыши — масштаб.', view: 'plan', pad: -20 },
  { sel: '#views', t: 'Смотрите дом в 3D и на участке', d: '«Интерьер 3D» и «Прогулка» показывают дом изнутри, «Снаружи» — кровлю, фасады и стили отделки в один клик. Вкладка «Участок» — посадка и отступы.', view: 'plan' },
  { sel: '#sketchBtn', t: 'Эскиз PDF — сначала посмотрите', d: 'Откроется 13 листов с отметкой «Образец» — просмотр бесплатный и без сохранения. Чистый PDF без водяного знака — 2 990 ₽ при скачивании.', view: 'plan' },
  { sel: '#wbSaveBtn', t: 'Сохранение в кабинет приватно', d: 'Кнопка «Сохранить в кабинет» хранит проект только для вас. В каталог он попадает только по отдельному согласию.' },
];
let i = 0, on = false, box = null, ring = null, opener = null;

function ui() {
  if (box) return;
  const css = document.createElement('style');
  css.textContent = '.tr-ring{position:fixed;z-index:78;border:2px solid #006BB6;border-radius:12px;box-shadow:0 0 0 4px rgba(0,107,182,.18);pointer-events:none;transition:all .2s ease}'
    + '.tr-bubble{position:fixed;z-index:79;width:min(340px,calc(100vw - 24px));background:#fff;border-radius:14px;box-shadow:0 18px 40px -14px rgba(16,24,40,.4);border:1px solid #DDE3EC;padding:16px 16px 12px;font:400 13.5px/1.5 system-ui,sans-serif;color:#242832}'
    + '.tr-bubble small{font:600 11px system-ui,sans-serif;color:#5B6272}.tr-bubble h4{font-size:16px;line-height:1.3;color:#19317B;margin:4px 0 6px;outline:none}.tr-bubble p{margin:0 0 10px}'
    + '.tr-btns{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tr-btns .sp{flex:1}.tr-dots{display:flex;gap:4px;margin-bottom:8px}.tr-dk{width:16px;height:3px;border-radius:2px;background:#E4E8EF}.tr-dk.on{background:#006BB6}';
  document.head.appendChild(css);
  ring = document.createElement('div'); ring.className = 'tr-ring';
  box = document.createElement('div'); box.className = 'tr-bubble';
  box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Обучение работе в конструкторе');
  document.body.append(ring, box);
  addEventListener('resize', () => { if (on) place(); });
  addEventListener('scroll', () => { if (on) place(); }, { passive: true });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); stop(true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
  });
}

const list = () => STEPS.filter(s => { const el = $(s.sel); return el && el.getClientRects().length > 0; });

function place() {
  if (!on || !box || !ring) return;
  const S = list()[i]; if (!S) return;
  const el = $(S.sel); if (!el) return;
  const r = el.getBoundingClientRect(), p = S.pad != null ? S.pad : 6;
  const x0 = r.left - p, y0 = r.top - p, x1 = r.right + p, y1 = r.bottom + p;
  ring.style.left = x0 + 'px'; ring.style.top = y0 + 'px'; ring.style.width = (x1 - x0) + 'px'; ring.style.height = (y1 - y0) + 'px';
  const bw = box.offsetWidth || 320, bh = box.offsetHeight || 190, W = window.innerWidth, H = window.innerHeight;
  let bx = x1 + 14, by = y0;
  if (bx + bw > W - 12) { bx = Math.max(12, Math.min(x0, W - bw - 12)); by = y1 + 12; if (by + bh > H - 12) by = y0 - bh - 12; }
  if (by + bh > H - 12) by = Math.max(12, H - bh - 12);
  if (by < 12) by = 12;
  box.style.left = Math.max(12, Math.min(bx, W - bw - 12)) + 'px'; box.style.top = by + 'px';
}

function ensureInnerVisible(el) {
  const side = el && el.closest && el.closest('.side');
  if (!side || !side.getClientRects().length) return;
  const sr = side.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.top < sr.top + 70 || r.bottom > sr.bottom - 70) {
    side.scrollTo({ top: side.scrollTop + (r.top - sr.top) - side.clientHeight * 0.4, behavior: 'smooth' });
  }
}

function go(k) {
  const L = list(); if (k < 0 || !L.length) return stop(false);
  if (k >= L.length) return finish();
  i = Math.min(k, L.length - 1);
  const S = L[i];
  if (S.openBudget && DK.workUx) DK.workUx.openResult('budget', false);
  if (S.view && DK.appApi && DK.appApi.view() !== S.view && DK.appApi.setView) DK.appApi.setView(S.view);
  box.innerHTML = '<div class="tr-dots">' + L.map((_, n) => '<i class="tr-dk' + (n <= i ? ' on' : '') + '"></i>').join('') + '</div>'
    + '<small>Подсказка ' + (i + 1) + ' из ' + L.length + '</small><h4 tabindex="-1">' + S.t + '</h4><p>' + S.d + '</p>'
    + '<div class="tr-btns"><button type="button" class="btn sm" data-t-close>Закрыть</button><span class="sp"></span>'
    + (i ? '<button type="button" class="btn sm" data-t-prev>Назад</button>' : '')
    + '<button type="button" class="btn sm primary" data-t-next>' + (i === L.length - 1 ? 'Понятно' : 'Дальше') + '</button></div>';
  $('[data-t-close]', box).onclick = () => stop(true);
  $('[data-t-next]', box).onclick = () => go(i + 1);
  const pv = $('[data-t-prev]', box); if (pv) pv.onclick = () => go(i - 1);
  if (DK.track) DK.track('tour_step', { step: i + 1, total: L.length });
  requestAnimationFrame(() => {
    const el = $(S.sel);
    if (el) { ensureInnerVisible(el); }
    place();
    const h = box.querySelector('h4'); if (h) h.focus({ preventScroll: true });
  });
}

function finish() {
  if (DK.track) DK.track('tour_finished', {});
  stop(false);
}

function start() {
  ui(); if (on) return;
  on = true; window.__tourOpen = true;
  opener = document.activeElement;
  const dc = $('#daCard'); if (dc) dc.hidden = true;
  ring.hidden = false; box.hidden = false;
  if (DK.track) DK.track('tour_shown', {});
  go(0);
}

function stop(skipped) {
  if (!on) return;
  on = false; window.__tourOpen = false;
  if (ring) ring.hidden = true;
  if (box) box.hidden = true;
  try { localStorage.setItem('ld-tour-seen', '1'); } catch (e) { /* приватный режим */ }
  if (skipped && DK.track) DK.track('tour_skipped', { step: i + 1 });
  if (opener && document.contains(opener) && opener.focus) opener.focus({ preventScroll: true });
  else { const b = $('#wbTour'); if (b) b.focus({ preventScroll: true }); }
}

DK.tour = start;
})();
