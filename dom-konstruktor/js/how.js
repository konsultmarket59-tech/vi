/* Главная по конверсионному аудиту: конкретный оффер, реальные артефакты результата, два входа,
   единая 6-этапная дорожная карта, качественный каталог, тарифы, документы и один финальный призыв. */
(function () {
'use strict';
const DK = window.DK, C = DK.CONFIG;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => DK.esc ? DK.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rub = (v) => Number(v).toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₽';
const ic = (n, s) => DK.icon ? DK.icon(n, s || 24) : '';
const CAT_URL = '/proekty/';
const T = (k) => (DK.t ? DK.t(k) : k);
const KEY = 'ld-how-seen';

const leadMore = (d) => `<p>${esc(d)}</p>`;
DK.leadMore = leadMore;

const stepHtml = (st, i) => `<section class="how-step" data-i="${i}">
    <div class="how-txt"><span class="hs-num">ЭТАП ${String(st.n || i + 1).padStart(2, '0')} · ${esc(st.s || '')}</span><h3>${esc(st.t)}</h3>
      <div class="hs-cols2"><div class="hs-col"><b>Самостоятельно</b><p>${esc(st.self || st.d || '')}</p><span class="hs-price-self">${esc(st.priceSelf || '')}</span></div>
      <div class="hs-col"><b>С помощью сервиса</b><p>${esc(st.help || '')}</p><span class="hs-price-self">${esc(st.priceHelp || '')}</span></div></div>
      ${st.result ? `<p class="hs-res" style="margin-top:10px"><b>Результат:</b> ${esc(st.result)}</p>` : ''}
      <a class="how-more" href="/uslugi/#tarify">Цены и состав услуг ${ic('arrow-right', 14)}</a></div></section>`;
const pathHtml = () => `<ol class="steppath">${DK.HOW_STEPS.map((st, i) => `<li><button type="button" data-step="${i}"><span class="sp-c">${String(i + 1).padStart(2, '0')}</span><span class="sp-l">${esc(st.s)}</span></button>${i < DK.HOW_STEPS.length - 1 ? `<span class="sp-line" aria-hidden="true">${ic('chevron-right', 12)}</span>` : ''}</li>`).join('')}</ol>`;

function stepper(root, opts) {
  const steps = $$('.how-step', root), btns = $$('[data-step]', root);
  let i = 0, timer = null, auto = false;
  const show = (k) => {
    if (!steps.length) return;
    i = (k + steps.length) % steps.length;
    steps.forEach((el, n) => { el.hidden = n !== i; el.classList.toggle('in', n === i); });
    btns.forEach((b, n) => { b.parentNode.classList.toggle('done', n < i); b.parentNode.classList.toggle('cur', n === i); b.setAttribute('aria-current', n === i ? 'step' : 'false'); });
    root.classList.remove('auto'); clearTimeout(timer);
    if (opts.onShow) opts.onShow(i);
  };
  const stop = () => { auto = false; root.classList.remove('auto'); clearTimeout(timer); };
  btns.forEach(b => b.onclick = () => { stop(); show(+b.dataset.step); });
  root.addEventListener('toggle', (e) => { if (e.target.open) stop(); }, true);
  return { show, stop, get i() { return i; } };
}

function buildDlg() {
  if ($('#howDlg')) return;
  const d = document.createElement('dialog'); d.id = 'howDlg'; d.className = 'how-dlg';
  d.innerHTML = `<div class="dlg how"><header><div><small class="over">Как это работает</small><h2>От эскиза до договора: 6 этапов</h2></div><button class="x" type="button" data-close aria-label="Закрыть">×</button></header>
    ${pathHtml()}<div class="how-body">${DK.HOW_STEPS.map(stepHtml).join('')}</div>
    <div class="nav"><button class="btn" type="button" id="howPrev">Назад</button><button class="btn primary" type="button" id="howNext">Далее</button></div></div>`;
  document.body.appendChild(d);
  const sp = stepper(d, { onShow: (i) => { const pv = $('#howPrev'), nx = $('#howNext'); if (pv) pv.disabled = i === 0; if (nx) nx.textContent = i === DK.HOW_STEPS.length - 1 ? 'Начать проектировать' : 'Далее'; } });
  $('#howPrev').onclick = () => { sp.stop(); sp.show(sp.i - 1); };
  $('#howNext').onclick = () => { const last = sp.i === DK.HOW_STEPS.length - 1; if (last) { d.close(); toWork(); } else sp.show(sp.i + 1); };
  $('[data-close]', d).onclick = () => d.close();
  d.open2 = (k) => { if (!d.open) d.showModal(); sp.show(k || 0); };
}
DK.openHow = (k) => { buildDlg(); $('#howDlg').open2(k || 0); };

function toWork() {
  try { sessionStorage.setItem('dk-da-started', '1'); } catch (e) { /* приватный режим */ }
  if (DK.syncHeroCta) DK.syncHeroCta();
  if (DK.goPage) DK.goPage('project');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

DK.QF = {
  type: [['', 'Любой'], ['garage', 'С гаражом'], ['terrace', 'С террасой'], ['attic', 'С мансардой']],
  area: [['', 'Любая'], ['0-100', 'до 100 м²'], ['100-150', '100–150 м²'], ['150-200', '150–200 м²'], ['200-9999', 'от 200 м²']],
  floors: [['', 'Любая'], ['1', '1 этаж'], ['2', '2 этажа'], ['3', '3 этажа']],
  budget: [['', 'Любой'], ['0-4', 'до 4 млн ₽'], ['4-6', '4–6 млн ₽'], ['6-10', '6–10 млн ₽'], ['10-999', 'от 10 млн ₽']],
};
DK.buildFrom = (area) => Math.round((area || 0) * ((C.prices && C.prices.eco && C.prices.eco.from) || 32000) / 10000) * 10000;
DK.qfMatch = (x, f) => {
  const ft = x.feat || {}, rng = (v, s) => { if (!s) return true; const [a, b] = s.split('-').map(Number); return v >= a && v < b; };
  return (!f.type || ft[f.type]) && rng(x.area, f.area) && (!f.floors || x.floors === +f.floors) && rng(DK.buildFrom(x.area) / 1e6, f.budget);
};
const sel = (k, lbl) => `<label class="fld">${lbl}<select data-qf="${k}">${DK.QF[k].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
DK.qfHtml = () => sel('type', 'Тип дома') + sel('area', 'Площадь') + sel('floors', 'Этажность') + sel('budget', 'Бюджет строительства');

DK.projCard = (x) => {
  const ft = x.feat || {}, okVer = x.verify && x.verify.status === 'verified' && !(x.quality && +x.quality.errs > 0);
  const badge = okVer ? '<span class="pc-badge ok">Проверено</span>' : x.boost ? '<span class="pc-badge">Популярный</span>' : '';
  const sp = (n, t, a) => `<span${a ? ` title="${esc(a)}" aria-label="${esc(a)}"` : ''}>${ic(n, 14)}${t}</span>`;
  return `<article class="pcard2" data-id="${esc(x.id)}" tabindex="0" role="button" aria-label="Открыть проект ${esc(x.title)}">
    <div class="pc-img">${x.cover ? `<img src="${(C.api || '')}/api/projects/${esc(x.id)}/file/${esc(x.cover)}" alt="${esc(x.title)}" loading="lazy">` : ''}${badge}</div>
    <div class="pc-body"><h3>${esc(x.title)}</h3>
      <div class="pc-specs">${sp('ruler', DK.fmtA(x.area) + ' м²')}${ft.beds ? sp('bed-double', ft.beds, 'Спален: ' + ft.beds) : ''}${ft.baths ? sp('bath', ft.baths, 'Санузлов: ' + ft.baths) : ''}${sp('layers', x.floors + ' эт.')}</div>
      <div class="pc-price"><small>Ориентир тёплого контура от</small> ${rub(DK.buildFrom(x.area))}</div>
      <div class="pc-est-note">расчёт по площади, не смета подрядчика</div>
      <div class="pc-meta"><span>${esc(x.author ? x.author.name : '')}</span><span>эскиз: ${x.price ? rub(x.price) : 'бесплатно'}</span></div><span class="pc-more" style="margin-top:4px;display:inline-flex">Смотреть проект →</span></div></article>`;
};

function projectStarted() {
  try { return !!(localStorage.getItem('dk-project-v2') || localStorage.getItem('dk-project-v1') || sessionStorage.getItem('dk-da-started')); } catch (e) { return false; }
}
DK.syncHeroCta = function () {
  const b = $('#heroStart'); if (!b) return;
  b.textContent = projectStarted() ? 'Продолжить мой дом' : T('hero.btn1');
};

function hero() {
  const h = $('#hero'); if (!h) return;
  const own = !!(window.__HERO && window.__HERO.src);
  const H = own ? { src: window.__HERO.src, alt: window.__HERO.alt || 'Планировка и 3D-вид дома в конструкторе' } : { src: 'brand/img/hero-house.jpg', small: 'brand/img/hero-house-1000.jpg', webp: 'brand/img/hero-house.webp', webpSmall: 'brand/img/hero-house-1000.webp', alt: 'Визуализация концепции частного дома' };
  const media = own
    ? `<img class="hero-bg" src="${esc(H.src)}" alt="${esc(H.alt)}" fetchpriority="high">`
    : `<picture><source type="image/webp" srcset="${esc(H.webpSmall)} 1000w, ${esc(H.webp)} 2000w" sizes="100vw"><img class="hero-bg" src="${esc(H.src)}" srcset="${esc(H.small)} 1000w, ${esc(H.src)} 2000w" sizes="100vw" width="2000" height="1226" alt="${esc(H.alt)}" fetchpriority="high"></picture>`;
  h.innerHTML = `${media}<div class="hero-shade" aria-hidden="true"></div>
    <div class="hero-in"><div class="hero-main">
      <div class="hero-kicker">${esc(T('hero.kicker'))}</div>
      <h1>${esc(T('hero.h1'))}</h1>
      <p class="hero-sub">${esc(T('hero.sub'))}</p>
      <div class="hero-cta"><button class="btn big primary" type="button" id="heroStart">${esc(T('hero.btn1'))}</button><a class="btn big ow" id="heroAsk" href="${CAT_URL}">Смотреть готовые проекты</a></div>
      <p class="hero-free">${esc(T('hero.free'))}</p>
      <p class="hero-priv">${esc(T('hero.priv'))}</p></div>
      <span class="hero-cap">${esc(T('hero.cap'))}</span></div>`;
  $('#heroStart').onclick = () => { if (DK.track) DK.track('home_cta_click', { button: 'hero_create' }); toWork(); };
  $('#heroAsk').addEventListener('click', () => { if (DK.track) DK.track('home_cta_click', { button: 'hero_example' }); });
  DK.syncHeroCta();
}
function steps() {}

function lightDlg() {
  let d = $('#homeLightDlg');
  if (d) return d;
  d = document.createElement('dialog'); d.id = 'homeLightDlg'; d.className = 'light-dlg';
  d.innerHTML = `<div class="dlg"><header><h2 id="hlTitle">Предпросмотр</h2><button class="x" type="button" aria-label="Закрыть">×</button></header><div id="hlBody" class="hl-body"></div></div>`;
  document.body.appendChild(d);
  $('[aria-label="Закрыть"]', d).onclick = () => d.close();
  return d;
}
function openLight(title, html) {
  const d = lightDlg();
  $('#hlTitle').textContent = title; $('#hlBody').innerHTML = html;
  if (!d.open) d.showModal();
}

function about() {
  const a = $('#about'); if (!a) return;
  const P = DK.appApi ? DK.appApi.project() : null;
  const flList = P ? DK.floorsOf(P) : ['f1', 'f2'];
  const floorName = (f) => f === 'f1' ? '1 этаж' : f === 'f2' ? '2 этаж' : f === 'f3' ? '3 этаж' : f === 'b' ? 'Цоколь' : 'Мансарда';
  const fName = (f) => { try { return DK.floorName ? DK.floorName(f) : floorName(f); } catch (e) { return floorName(f); } };

  const s2 = `<section class="band band-w" id="freeResult"><div class="home-in">
    <h2>Что вы получаете в конструкторе бесплатно</h2>
    <p class="hs-lead">Настоящие материалы по вашему текущему проекту — а не абстрактные обещания. Начать можно без регистрации.</p>
    <div class="hs-grid3">
      <article class="hs-card"><img class="hs-art-img" id="artPlanImg" alt="План этажа с размерами текущего проекта">
        <div class="hs-floors" id="artPlanFloors">${flList.map((f, i) => `<button type="button" data-fp="${f}" class="${i === 0 ? 'on' : ''}">${esc(fName(f))}</button>`).join('')}</div>
        <h3>План с размерами и помещениями</h3><p>Стены, проёмы, мебель, экспликация и площади — видно сразу.</p>
        <div class="row" style="margin-top:auto"><button class="btn sm" type="button" id="artPlanZoom">Увеличить план</button></div></article>
      <article class="hs-card"><div class="hs-art-placeholder" id="art3dBox"><b>3D-модель вашего проекта</b><p>Отрисуем реальный 3D-вид текущей планировки — по вашему клику, без тяжёлой загрузки при открытии страницы.</p><button class="btn" type="button" id="art3dBtn">Показать 3D моего дома</button></div>
        <h3>3D, фасады и посадка на участок</h3><p>Проверьте дом снаружи и изнутри, выберите стиль фасада и разместите постройки на участке.</p></article>
      <article class="hs-card"><div class="hs-art-placeholder hs-est-box"><small>Предварительный ориентир вашего проекта</small><div class="hs-est-live" id="artEstRange">—</div><span id="artEstPer" class="muted"></span><div class="hs-est-inc" id="artEstInc"></div></div>
        <h3>Ориентир стоимости тёплого контура</h3><p>Фундамент, стены, перекрытия, кровля, окна и утепление. Инженерные сети, отделка и геология считаются отдельно.</p></article>
    </div>
    <div class="hs-act-row"><button class="btn primary big" type="button" id="freeTryBtn">Попробовать в конструкторе — бесплатно</button><button class="btn big" type="button" id="freePdfBtn">Посмотреть эскиз PDF — 13 листов</button></div>
  </div></section>`;

  const s3 = `<section class="band band-g band-g2 band-alt" id="waysStart" style="--bandc:#F5F6F8;background:#F5F6F8"><div class="home-in">
    <h2>Два способа начать</h2>
    <div class="hs-grid2">
      <article class="hs-card"><span class="hs-price-self">Собрать самому — 0 ₽</span><h3>Свой дом в конструкторе</h3><p>Выберите форму, измените размеры и планировку под свою семью, посмотрите 3D и сразу увидите ориентир цены тёплого контура.</p><div style="margin-top:auto"><button class="btn primary" type="button" data-home-work>Собрать мой дом бесплатно</button></div></article>
      <article class="hs-card"><span class="hs-price-self">Начать с готового проекта</span><h3>Каталог планировок с превью</h3><p>Откройте понравившийся готовый проект в конструкторе, осмотрите план и 3D и измените его под себя. Проект-эскиз — для обсуждения и доработки.</p><div style="margin-top:auto"><a class="btn primary" href="${CAT_URL}">Открыть каталог проектов</a></div></article>
    </div>
    <p class="hs-hot">Не хотите разбираться сами? <a href="/uslugi/">Посмотрите услуги и цены</a> или <button class="lnk" type="button" data-open-consult>получите бесплатную консультацию</button> — подскажем следующий шаг.</p>
  </div></section>`;

  const stages = (DK.ROADMAP6 || []);
  const s4 = `<section class="band band-w" id="path6"><div class="home-in">
    <h2>Единый путь от идеи до договора</h2>
    <p class="hs-lead">Шесть этапов — один маршрут на главной, в окне «Как это работает» и в услугах. На каждом видны оба пути и цена.</p>
    <div class="hs-cmp-wrap" style="margin-top:18px"><table class="hs-cmp" style="min-width:860px"><thead><tr><th style="width:19%">Этап</th><th style="width:27%">Самостоятельно</th><th style="width:31%">С помощью сервиса</th><th>Результат</th></tr></thead><tbody>${stages.map(st => `<tr id="${esc(st.anchor)}"><td><span class="hs-num">${String(st.n).padStart(2, '0')}</span> <b>${esc(st.t)}</b></td><td>${esc(st.self)}<div class="hs-price-self" style="margin-top:5px">${esc(st.priceSelf)}</div></td><td>${esc(st.help)}<div class="hs-price-self" style="margin-top:5px">${esc(st.priceHelp)}</div>${st.n === 4 ? `<div class="hs-akr-inline js-home-akr" data-m2="100" style="margin-top:8px;font-size:12.5px"><select class="js-home-akr-region p7-akr-sel" aria-label="Регион ставки проекта" style="margin:4px 0;padding:5px 8px;max-width:250px"></select><div>ставка <b class="js-home-akr-rate">—</b> · 100 м² ≈ <b class="js-home-akr-cost">—</b></div></div>` : ''}</td><td>${esc(st.result)}</td></tr>`).join('')}</tbody></table></div>
    <p class="hs-calm">Эскиз помогает сравнить решения и оценить бюджет. Для строительства нужен профессиональный проект под ваш участок (этап 4), а договор и окончательный расчёт вы заключаете с выбранной строительной компанией.</p>
  </div></section>`;

  a.innerHTML = s2 + s3 + s4;
  a.querySelectorAll('.band').forEach((el, idx) => { el.classList.remove('band-g2', 'band-alt'); el.style.background = el.classList.contains('band-g') ? '#F5F6F8' : '#fff'; });

  // Карточки живого плана
  let curF = flList[0];
  const renderPlan = () => {
    if (!DK.appApi || !DK.appApi.planPreview) return;
    try { const u = DK.appApi.planPreview(curF); if (u) $('#artPlanImg').src = u; } catch (e) { /* план недоступен */ }
  };
  renderPlan();
  $$('#artPlanFloors button').forEach(b => b.onclick = () => { curF = b.dataset.fp; $$('#artPlanFloors button').forEach(x => x.classList.toggle('on', x === b)); renderPlan(); });
  $('#artPlanZoom').onclick = () => { renderPlan(); const src = $('#artPlanImg').src; if (src) openLight('План с размерами (' + fName(curF) + ')', `<img src="${src}" alt="План этажа" style="max-width:100%;display:block">`); };

  $('#art3dBtn').onclick = async () => {
    const btn = $('#art3dBtn'); btn.disabled = true; const old = btn.textContent; btn.textContent = 'Собираем 3D…';
    try {
      const data = await DK.appApi.exteriorPreview();
      if (data) openLight('3D-вид вашего текущего проекта', `<img src="${data}" alt="3D-вид дома" style="max-width:100%;display:block;border-radius:10px"><p class="muted" style="margin-top:8px">Реальный ракурс из 3D-режима конструктора. Изменить материалы и осмотреть дом вокруг — в конструкторе.</p>`);
      else openLight('3D-вид проекта', '<p>Откройте проект в конструкторе и переключитесь на «Снаружи», чтобы осмотреть дом в 3D.</p>');
    } catch (e) { openLight('3D в конструкторе', '<p>Посмотреть дом в 3D удобнее всего сразу в конструкторе — там можно вращать модель и выбирать материалы.</p>'); }
    btn.disabled = false; btn.textContent = old;
  };

  if (P && DK.estimateText) {
    try { const et = DK.estimateText(P); $('#artEstRange').textContent = et.range || ''; $('#artEstPer').textContent = et.perM2 || ''; $('#artEstInc').textContent = et.inc || ''; } catch (e) { /* нет оценки */ }
  }
  $('#freeTryBtn').onclick = () => { if (DK.track) DK.track('home_cta_click', { button: 'sec2_try' }); toWork(); };
  $('#freePdfBtn').onclick = () => { if (DK.track) DK.track('home_cta_click', { button: 'sec2_pdf' }); if (DK.appApi) DK.appApi.sketch(); };
  $$('[data-open-consult]', a).forEach(b => b.onclick = () => { if (DK.openLead) DK.openLead(); });
}

async function loadHomeProjects() {
  const el = $('#homeProjGrid'); if (!el) return;
  try {
    const r = await fetch('/api/projects?sort=rating&q=');
    let list = r.ok ? await r.json() : [];
    if (!Array.isArray(list)) list = [];
    list = list.filter(x => x && x.cover && !(x.quality && +x.quality.errs > 0) && x.verifyOk !== false).filter(x => !(x.verify && x.verify.status === 'verified' && x.quality && +x.quality.errs > 0));
    list = list.slice(0, 3);
    if (!list.length) throw new Error('empty');
    el.innerHTML = list.map(DK.projCard).join('');
    $$('.pcard2', el).forEach(c => {
      const openIt = () => { if (DK.Market && DK.Market.openProject) DK.Market.openProject(c.dataset.id); };
      c.onclick = openIt;
      c.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openIt(); } };
    });
  } catch (e) {
    el.innerHTML = `<div class="hs-card" style="grid-column:1/-1"><p>Откройте каталог проектов, чтобы выбрать планировку с превью и открыть её в конструкторе.</p><div><a class="btn primary" href="${CAT_URL}">Открыть каталог проектов</a></div></div>`;
  }
}

function mid() {
  const s = $('#steps'); if (!s) return;
  const s5 = `<section class="band" id="homeProjectsSec" style="background:#F5F6F8"><div class="home-in">
    <h2>Проекты и ориентиры цен</h2><p class="hs-lead">Карточки с превью, площадью и этажностью. Сумма «Ориентир тёплого контура» — предварительный расчёт по площади, а не смета подрядчика.</p>
    <div class="pgrid3" id="homeProjGrid" style="margin-top:20px"></div>
    <div class="hs-act-row"><a class="btn primary" href="${CAT_URL}">Смотреть все проекты</a></div>
  </div></section>`;

  const s6 = `<section class="band" id="homeServices" style="background:#fff"><div class="home-in">
    <h2>Услуги и сравнение пакетов</h2><p class="hs-lead">Платные услуги — помощь на конкретном следующем шаге, когда вы уже увидели планировку и цену.</p>
    <div class="hs-cmp-wrap"><table class="hs-cmp"><thead><tr><th>Что нужно</th><th>Цена</th><th>Что вы получаете</th><th>Что важно знать</th></tr></thead><tbody>
      <tr><td><b>Самостоятельно</b></td><td><b>0 ₽</b></td><td>Конструктор, 3D, участок, проверки планировки, просмотр эскиза онлайн с отметкой «Образец», снимки PNG</td><td>Черновик сохраняется в этом браузере</td></tr>
      <tr><td><b>Эскизный проект PDF</b></td><td><b>2 990 ₽</b></td><td>Комплект из 13 листов А3: планы, экспликация, разрез, фасады, 3D-виды, ТЗ</td><td>Эскиз, не рабочий проект. Просмотр онлайн бесплатно; оплата за выгрузку, повторные выгрузки после правок бесплатны</td></tr>
      <tr><td><b>Проверка эскиза архитектором</b></td><td><b>14 900 ₽</b></td><td>Письменные замечания и рекомендации архитектора по вашему эскизу</td><td>Внесение правок и посадка на участок — отдельный объём и расчёт</td></tr>
      <tr><td><b>Помощь с выбором строителя</b></td><td><b>2 990 / 25 870 ₽</b></td><td>Рассылка проекта и сводный отчёт (2 990 ₽) или полное сопровождение выбора (25 870 ₽)</td><td>Услугу оплачиваете сервису по счёту, строительство — выбранному подрядчику. Контакты передаются по правилам согласия</td></tr>
      <tr><td><b>Проект для строительства (АКР)</b></td><td><b>По ставке региона</b></td><td>Архитектурные и конструктивные решения под ваш участок и нагрузки</td><td>Ставка зависит от региона и сложности; минимальный заказ и состав работ фиксируются до начала</td></tr>
    </tbody></table></div>
    <div class="hs-act-row"><a class="btn primary big" href="/uslugi/">Выбрать помощь и цены</a><button class="btn big" type="button" id="cmpPdfBtn">Посмотреть образец эскиза</button><a class="btn big" href="/uslugi/podbor-stroitelnoj-kompanii/#sample-report">Пример сравнения смет</a></div>
  </div></section>`;

  const S = (window.__SITE || {}), legalTxt = S.legal && S.legal !== 'Служба подбора' ? S.legal + (S.inn ? ', ИНН ' + S.inn : '') : 'Реквизиты исполнителя, договор и согласия — в разделе документов';
  const s7 = `<section class="band" id="trustSec" style="background:#F5F6F8"><div class="home-in">
    <h2>Документы и границы ответственности</h2><p class="hs-lead">Показываем реальные материалы и правила работы — без выдуманных отзывов и счётчиков.</p>
    <div class="hs-grid3">
      <article class="hs-card"><h3>Договоры и политика данных</h3><p>${esc(legalTxt)}. Все платные услуги — по договору-оферте, данные обрабатываются по 152-ФЗ.</p><div class="hs-links-col"><a href="/dokumenty/dogovor-uslug/">Договор оказания услуг</a><a href="/politika/">Политика обработки персональных данных</a><a href="/dokumenty/">Все документы</a></div></article>
      <article class="hs-card"><h3>Методика оценки стоимости</h3><p>Конструктор считает предварительную вилку тёплого контура по площади, классу отделки и составу конструкций. Окончательную стоимость под ваш участок называет строительная компания после расчёта по проекту.</p><div class="hs-links-col"><a href="/uslugi/raschet-stoimosti-doma/">Как считается предварительный расчёт</a><a href="/uslugi/">Ставки проектирования по регионам</a></div></article>
      <article class="hs-card"><h3>Проверка результата до оплаты</h3><p>Сначала бесплатно смотрите свои 13 листов с водяным знаком или демонстрационный разбор сравнения предложений. Платите только за понятный состав услуги.</p><div class="hs-links-col"><button class="btn" type="button" id="trustPdfBtn">Посмотреть эскиз (образец)</button><a class="btn" href="/uslugi/podbor-stroitelnoj-kompanii/#sample-report">Демонстрационный пример отчёта</a></div></article>
    </div>
    <p class="hs-calm">По эскизу из конструктора нельзя начинать строительство. Для стройки нужен профессиональный проект под ваш участок и расчёт выбранной строительной компании. <a class="btn sm" href="/uslugi/dorabotka-eskiza-arhitektorom/" style="margin-left:8px">Проверить мой эскиз</a></p>
  </div></section>`;

  s.innerHTML = s5 + s6 + s7;
  loadHomeProjects();
  $('#cmpPdfBtn').onclick = () => DK.appApi.sketch();
  $('#trustPdfBtn').onclick = () => DK.appApi.sketch();
}

function more() {
  const m = $('#homeMore'); if (!m) return;
  const faq = [
    ['Можно ли пользоваться конструктором бесплатно?', 'Да, конструктор, 3D, посадка на участок, базовые проверки и ориентир стоимости тёплого контура бесплатны и не требуют регистрации. Бесплатно можно и посмотреть все 13 листов эскиза с отметкой «Образец». Платите вы только за выгрузку чистого PDF или за выбранную услугу по тарифу.'],
    ['Почему ориентир цены в конструкторе отличается от сметы строителя?', 'Ориентир считается по средним ценам и включает конструкции тёплого контура (фундамент, стены, перекрытия, кровля, окна, утепление), но не учитывает геологию участка, инженерные сети, отделку и договорные условия конкретного подрядчика. Окончательную стоимость называет строительная компания по расчёту.'],
    ['Можно ли строить прямо по эскизу из PDF?', 'Нет. Эскиз предназначен для сравнения решений и обсуждения с архитектором и строителями. Для строительства необходима рабочая документация с инженерными расчётами под ваш участок (этап 4 — проектирование).'],
    ['Что именно делает архитектор за 14 900 ₽ и что стоит дополнительно?', 'Проверка за 14 900 ₽ включает анализ вашего эскиза и письменные замечания с рекомендациями. Внесение правок в планировку и индивидуальная посадка дома на участок оцениваются отдельно по согласованному объёму работ. АКР — проект для строительства — считается по региональной ставке.'],
    ['Передадите ли вы мой телефон строителям без спроса?', 'Нет. Компаниям сначала уходит задание и проект без ваших контактов. На тарифе «Рассылка и отчёт» контакты открываются компаниям по запросу после отчёта только при вашем отдельном согласии (галочка в анкете). При сопровождении выбора контакты получают только компании, с которыми вы сами подтвердите встречу.'],
  ];
  m.innerHTML = `<section class="band" style="background:#fff"><div class="home-in"><h2>Коротко о главном</h2><div class="faq-l" style="margin-top:18px">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
    <section class="navy-ban" style="margin-top:36px"><div class="hero-grid" aria-hidden="true"></div><span class="node nd-cyan b1"></span><span class="node nd-orange b2"></span><span class="node nd-blue b3"></span><span class="node nd-coral b4"></span>
      <div><h2>${esc(T('fin.t'))}</h2><p>${esc(T('fin.lead'))}</p><div class="hero-cta"><button class="btn big" type="button" id="finStart">Собрать планировку бесплатно</button></div><p class="fin-note">${esc(T('fin.note'))}</p></div></section>
  </div></section>`;
  $('#finStart').onclick = toWork;
}

DK.howInit = function () {
  hero(); about(); mid(); more();
  try { DK.Market.renderProjects(); } catch (e) { /* каталог подгрузится при открытии */ }
  const hp = $('#howPage'); if (hp) hp.innerHTML = DK.HOW_STEPS.map(stepHtml).join('');
  $$('[data-act="how"]').forEach(b => b.onclick = (e) => { e.preventDefault(); DK.openHow(0); });
  $$('[data-home-work]').forEach(b => b.onclick = () => { if (DK.track) DK.track('home_cta_click', { button: 'way_card' }); toWork(); });
  $$('#page-home a[href="#project"]').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); toWork(); }));
};
})();
