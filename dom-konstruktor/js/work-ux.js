/* Каркас результата в конструкторе: верхняя панель с живой ценой, карточка «Бюджет / Проверки / PDF»,
   быстрые стилевые пресеты и мобильный режим «холст + нижняя панель/шторка». */
(function () {
'use strict';
const DK = window.DK;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMobile = () => window.innerWidth <= 900;
let tab = 'budget', resOpen = window.innerWidth >= 1180, sheetOpen = false, lastInfo = null, prevFocus = null, budgetTracked = false;

function fallbackInfo() {
  const P = DK.appApi.project(), A = DK.areas(P), et = DK.estimateText(P);
  return { area: A.total, range: et.range, inc: et.inc, perM2: et.perM2, checks: DK.checks(P) };
}
function fmtArea(v) { return (Math.round((+v || 0) * 10) / 10).toString().replace('.', ','); }

function build() {
  if (document.body.classList.contains('embed') || document.body.classList.contains('embed-ctor')) return;
  const pageProj = $('#page-project'), wb = $('#workBand'), side = $('#side'), stage = $('#stage');
  if (!pageProj || !wb || !side || !stage || $('#workUxBar')) return;

  const bar = document.createElement('div');
  bar.id = 'workUxBar'; bar.className = 'work-ux-bar';
  bar.innerHTML = '<a class="wb-home" href="/" title="Вернуться на главную">← На главную</a>'
    + '<span class="wb-title" id="wbTitle">Мой дом</span><span class="wb-save" id="wbSavePill">Черновик в этом браузере</span>'
    + '<button type="button" class="wb-budget" id="wbBudget" title="Показать карточку бюджета и состав расчёта"><span>Ориентир тёплого контура:</span> <b id="wbRange">—</b></button>'
    + '<span class="wb-sp"></span><button type="button" class="btn sm wb-btn" id="wbTour">Обучение</button>'
    + '<button type="button" class="btn sm wb-btn" id="wbResBtn">Мой результат</button>'
    + '<button type="button" class="btn sm primary wb-btn" id="wbSaveBtn">Сохранить в кабинет</button>';
  wb.insertBefore(bar, wb.firstChild);

  const card = document.createElement('div');
  card.id = 'resCard'; card.className = 'res-card';
  card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Результат проекта: бюджет, проверки и эскиз PDF');
  card.innerHTML = '<div class="rc-head"><div class="rc-tabs" role="tablist" aria-label="Вкладки результата">'
    + '<button type="button" role="tab" data-rt="budget" aria-selected="true">Бюджет</button>'
    + '<button type="button" role="tab" data-rt="checks" aria-selected="false">Проверки</button>'
    + '<button type="button" role="tab" data-rt="pdf" aria-selected="false">Эскиз PDF</button></div>'
    + '<button type="button" class="rc-x" id="rcClose" aria-label="Скрыть карточку результата">×</button></div>'
    + '<div class="rc-panel" id="rcBodyBudget" role="tabpanel"></div>'
    + '<div class="rc-panel" id="rcBodyChecks" role="tabpanel" hidden></div>'
    + '<div class="rc-panel" id="rcBodyPdf" role="tabpanel" hidden></div>';
  stage.appendChild(card);

  const qs = document.createElement('div');
  qs.id = 'quickStyles'; qs.className = 'quick-styles'; qs.hidden = true;
  qs.setAttribute('role', 'group'); qs.setAttribute('aria-label', 'Быстрый выбор стиля отделки');
  qs.innerHTML = '<span class="qs-lab">Стиль:</span><button type="button" data-qs="american">Американский</button>'
    + '<button type="button" data-qs="modern">Современный</button><button type="button" data-qs="wright">Стиль Райта</button>'
    + '<button type="button" data-qs="brick">Кирпичный</button>';
  const viewsSeg = $('#views'); if (viewsSeg && viewsSeg.parentNode) viewsSeg.insertAdjacentElement('afterend', qs);
  $$('#quickStyles button').forEach(b => b.onclick = () => {
    const target = $(`#styles button[data-k="${b.dataset.qs}"]`);
    if (target) { target.click(); if (DK.toast) DK.toast('Стиль: ' + target.textContent.trim()); }
  });

  const sh = document.createElement('div');
  sh.className = 'm-side-head'; sh.innerHTML = '<b>Инструменты и настройки</b><button type="button" class="btn sm" id="mSideClose">Закрыть ×</button>';
  side.prepend(sh);
  const bd = document.createElement('div'); bd.id = 'mSideBackdrop'; bd.className = 'm-side-backdrop'; bd.hidden = true;
  pageProj.appendChild(bd);

  const mb = document.createElement('nav');
  mb.id = 'mWorkBar'; mb.className = 'm-work-bar'; mb.setAttribute('aria-label', 'Быстрые действия конструктора');
  mb.innerHTML = '<button type="button" id="mwTools" aria-controls="side" aria-expanded="false">Инструменты</button>'
    + '<button type="button" id="mw3d">3D</button><button type="button" id="mwBudget">Бюджет</button><button type="button" id="mwPdf">PDF</button>';
  document.body.appendChild(mb);

  $('.wb-home', bar).addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault(); DK.goPage('home');
  });
  $('#wbBudget').onclick = () => openResult('budget', true);
  $('#wbResBtn').onclick = () => openResult('budget', true);
  $('#wbSaveBtn').onclick = () => { setSheet(false); DK.Market.openPublish('private'); };
  $('#wbTour').onclick = () => { setSheet(false); if (DK.tour) DK.tour(); };
  $$('#resCard [data-rt]').forEach(b => b.onclick = () => switchTab(b.dataset.rt));
  $('#rcClose').onclick = () => { closeResult(true); };
  $('#mwTools').onclick = () => setSheet(!sheetOpen);
  $('#mSideClose').onclick = () => setSheet(false, true);
  $('#mSideBackdrop').onclick = () => setSheet(false, true);
  $('#mw3d').onclick = () => { setSheet(false); closeResult(); if (DK.appApi.setView) DK.appApi.setView('ext'); scrollStage(); };
  $('#mwBudget').onclick = () => { setSheet(false); openResult('budget', true); };
  $('#mwPdf').onclick = () => { setSheet(false); DK.appApi.sketch(); };

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (sheetOpen) { e.preventDefault(); setSheet(false, true); }
    else if (isMobile() && resOpen) { closeResult(true); }
  });
  window.addEventListener('resize', () => { if (window.innerWidth > 900 && sheetOpen) setSheet(false); });

  // Синхронный первичный рендер
  pageProj.classList.toggle('res-open', resOpen);
  update(fallbackInfo());
  $$('#resCard [data-rt]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rt === tab)));
  renderCard();
  const curMain = $$('main.page').find(m => !m.hidden);
  onPage(curMain && curMain.id === 'page-project' ? 'project' : 'home');
}

function switchTab(k) {
  tab = ['budget', 'checks', 'pdf'].includes(k) ? k : 'budget';
  $$('#resCard [data-rt]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rt === tab)));
  $('#rcBodyBudget').hidden = tab !== 'budget';
  $('#rcBodyChecks').hidden = tab !== 'checks';
  $('#rcBodyPdf').hidden = tab !== 'pdf';
  renderCard();
}

function openResult(k, focusIt) {
  tab = k || tab || 'budget';
  resOpen = true;
  const pp = $('#page-project'); if (pp) pp.classList.add('res-open');
  switchTab(tab);
  if (tab === 'budget' && !budgetTracked) { budgetTracked = true; if (DK.track) DK.track('budget_viewed', { source: 'panel' }); }
  if (isMobile()) scrollStage();
  if (focusIt) { const t = $('#resCard [data-rt="' + tab + '"]'); if (t) t.focus({ preventScroll: true }); }
}

function closeResult(returnFocus) {
  resOpen = false;
  const pp = $('#page-project'); if (pp) pp.classList.remove('res-open');
  if (returnFocus && isMobile()) { const b = $('#mwBudget'); if (b) b.focus({ preventScroll: true }); }
}

function scrollStage() {
  const st = $('#stage'); if (!st) return;
  const r = st.getBoundingClientRect();
  if (r.top < 60 || r.bottom > window.innerHeight - 64) st.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function setSheet(open, returnFocus) {
  open = !!open && isMobile();
  sheetOpen = open;
  const realPp = $('#page-project');
  if (realPp) realPp.classList.toggle('side-open', open);
  const bd = $('#mSideBackdrop'); if (bd) bd.hidden = !open;
  const mt = $('#mwTools'); if (mt) mt.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) {
    prevFocus = document.activeElement;
    const c = $('#mSideClose'); if (c) c.focus({ preventScroll: true });
  } else if (returnFocus) {
    if (prevFocus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
    else if (mt) mt.focus({ preventScroll: true });
  }
}

function renderCard() {
  const info = lastInfo || fallbackInfo(), C = DK.CONFIG, P = DK.appApi.project();
  const bEl = $('#rcBodyBudget'); if (!bEl) return;
  const leadBtn = '<button type="button" class="btn primary rc-cta" id="rcLeadBtn">Получить расчёты строителей</button><div class="rc-note">Рассылка и отчёт — 2 990 ₽ · сопровождение — 25 870 ₽ · самостоятельно — бесплатно</div>';
  bEl.innerHTML = '<div class="rc-kicker">В тёплом контуре · ' + esc(fmtArea(info.area)) + ' м²</div>'
    + '<div class="rc-price">' + esc(info.range || '') + '</div>'
    + (info.perM2 ? '<div class="rc-per">' + esc(info.perM2) + '</div>' : '')
    + '<p class="rc-desc"><b>Входит:</b> ' + esc(info.inc || '') + '</p>'
    + '<p class="rc-note">' + esc(C.priceNote || '') + '</p>'
    + '<p class="rc-note">База цен усреднённая по рынку, а не региональная смета. Для расчёта по вашему региону — запросите предложения строителей.</p>'
    + leadBtn + '<button type="button" class="btn rc-sub" id="rcPngBtn">Скачать снимок PNG бесплатно</button>';
  $('#rcLeadBtn').onclick = () => { setSheet(false); if (DK.openLead) DK.openLead(); else { const b = document.querySelector('[data-act="lead"]'); if (b) b.click(); } };
  $('#rcPngBtn').onclick = () => { const b = $('#shot'); if (b) b.click(); };

  const ck = info.checks || [], errs = ck.filter(c => c.lv === 'err'), warns = ck.filter(c => c.lv !== 'err');
  $('#rcBodyChecks').innerHTML = '<div class="rc-sum' + (errs.length ? ' bad' : '') + '">'
    + (errs.length ? 'Стоит проверить решений: ' + errs.length : (warns.length ? 'Серьёзных ошибок нет · замечаний: ' + warns.length : 'Базовые проверки пройдены: ошибок нет')) + '</div>'
    + '<ul class="rc-check-list">' + ck.slice(0, 4).map(c => '<li class="' + esc(c.lv || 'warn') + '">' + esc(c.txt) + '</li>').join('') + '</ul>'
    + '<button type="button" class="btn rc-sub" id="rcAllChecks">' + (ck.length ? 'Перейти к проверкам на плане' : 'Открыть панель проверок') + '</button>';
  $('#rcAllChecks').onclick = () => goToChecks();

  const pPrice = Number(C.sketchPrice || 2990).toLocaleString('ru-RU') + ' ₽';
  $('#rcBodyPdf').innerHTML = '<div class="rc-kicker">Эскизный проект · 13 листов А3</div>'
    + '<p class="rc-desc">Планы с размерами и экспликацией, схема участка, разрез, фасады, 3D-виды и техзадание для строителей.</p>'
    + '<p class="rc-good">Просмотр всех листов онлайн — бесплатно и сразу, с отметкой «Образец». Сохранять проект для просмотра не нужно.</p>'
    + '<button type="button" class="btn primary rc-cta" id="rcPdfBtn">Посмотреть эскиз PDF</button>'
    + '<p class="rc-note">Скачать чистый PDF без водяного знака — ' + pPrice + '. Сохранение в аккаунт попросим только при выгрузке.</p>'
    + '<a class="btn rc-sub" href="/uslugi/dorabotka-eskiza-arhitektorom/">Проверка архитектором — 14 900 ₽</a>';
  $('#rcPdfBtn').onclick = () => { setSheet(false); DK.appApi.sketch(); };
}

function goToChecks() {
  if (DK.appApi.setView) DK.appApi.setView('plan');
  if (isMobile()) { setSheet(true); setTimeout(() => { const s = $('#side'), c = $('#checks'); if (s && c) s.scrollTop = c.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 60; }, 60); }
  else { const s = $('#side'), c = $('#checks'); if (s && c) { s.scrollTop = c.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 70; c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1200); } }
}

function update(info) {
  lastInfo = info || fallbackInfo();
  const P = DK.appApi.project();
  if ($('#wbRange')) $('#wbRange').textContent = lastInfo.range || '';
  if ($('#wbTitle')) $('#wbTitle').textContent = 'Площадь ' + fmtArea(lastInfo.area) + ' м²';
  if ($('#wbSavePill')) { $('#wbSavePill').textContent = P && P.cloudId ? 'Сохранено в кабинете' : 'Черновик в этом браузере'; $('#wbSavePill').classList.toggle('ok', !!(P && P.cloudId)); }
  renderCard();
}

function onPage(id) {
  const on = id === 'project' || id === 'projects';
  document.body.classList.toggle('on-ctor-page', on);
  if (!on && sheetOpen) setSheet(false, false);
}

function viewChanged(v) {
  if ($('#quickStyles')) $('#quickStyles').hidden = v !== 'ext';
  if (v === 'walk' && resOpen) closeResult(false);
}

DK.workUx = { update, openResult, setSheet, onPage, viewChanged };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
