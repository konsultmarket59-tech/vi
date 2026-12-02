/* Главная по макету дизайн-системы: hero с фото и быстрым фильтром, «5 шагов к дому» с разбором каждого шага,
   затем конструктор, популярные проекты, проверенные подрядчики и баннер. «Как это работает» — те же шаги в окне. */
(function () {
'use strict';
const DK = window.DK, C = DK.CONFIG;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => DK.esc(s);
const rub = (v) => Number(v).toLocaleString('ru-RU') + ' ₽', ic = (n, s) => DK.icon ? DK.icon(n, s || 24) : '';
const KEY = 'ld-how-seen';
const T = (k) => (DK.t ? DK.t(k) : k); // тексты правит маркетолог в CRM (js/texts.js)

// пять шагов — в js/steps.js (их же показывает страница «Услуги» с подробностями и ценами)

// длинное описание: первая фраза на виду, остальное — в «Подробнее»
const leadMore = (d) => { const k = d.indexOf('. '); return k < 0 || k > d.length - 40 ? `<p>${d}</p>` : `<p>${d.slice(0, k + 1)}</p><details class="more"><summary>Подробнее</summary>${d.slice(k + 2)}</details>`; };
DK.leadMore = leadMore;
const stepHtml = (st, i) => `<section class="how-step tone-${st.tone}" data-i="${i}">
    <div class="how-art" aria-hidden="true"><span class="how-num">${String(i + 1).padStart(2, '0')}</span><span class="how-ic">${ic(st.icon, 44)}</span><span class="how-ring"></span></div>
    <div class="how-txt"><h3>${st.t}</h3><p>${st.d}</p>${st.more ? `<details class="more"><summary>Подробнее</summary>${st.more}</details>` : ''}
      <a class="how-more" href="/uslugi/#shag-${i + 1}">${esc(T('steps.link'))} ${ic('arrow-right', 14)}</a></div></section>`;
// StepPath: круги 44, номер Manrope, подпись Inter; пройден — Navy, текущий — Cyan, будущий — серый
const pathHtml = () => `<ol class="steppath">${DK.HOW_STEPS.map((st, i) => `<li><button type="button" data-step="${i}"><span class="sp-c">${String(i + 1).padStart(2, '0')}</span><span class="sp-l">${st.s}</span></button>${i < DK.HOW_STEPS.length - 1 ? `<span class="sp-line" aria-hidden="true">${ic('chevron-right', 12)}</span>` : ''}</li>`).join('')}</ol>`;

/* шаги с автопрокруткой: и на главной, и в окне */
function stepper(root, opts) {
  const steps = $$('.how-step', root), btns = $$('[data-step]', root);
  let i = 0, timer = null, auto = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const show = (k) => {
    i = (k + steps.length) % steps.length;
    steps.forEach((el, n) => { el.hidden = n !== i; el.classList.toggle('in', n === i); });
    btns.forEach((b, n) => { b.parentNode.classList.toggle('done', n < i); b.parentNode.classList.toggle('cur', n === i); b.setAttribute('aria-current', n === i ? 'step' : 'false'); });
    root.classList.toggle('auto', auto); root.style.setProperty('--how-t', (opts.delay / 1000) + 's');
    if (opts.onShow) opts.onShow(i);
    clearTimeout(timer); if (auto) timer = setTimeout(() => show(i + 1), opts.delay);
  };
  const stop = () => { auto = false; root.classList.remove('auto'); clearTimeout(timer); };
  btns.forEach(b => b.onclick = () => { stop(); show(+b.dataset.step); });
  root.addEventListener('toggle', (e) => { if (e.target.open) stop(); }, true); // читают подробности — не листаем
  if (opts.manual) auto = false;
  return { show, stop, start() { if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { auto = true; show(i); } }, get i() { return i; } };
}

function buildDlg() {
  if ($('#howDlg')) return;
  const d = document.createElement('dialog'); d.id = 'howDlg'; d.className = 'how-dlg';
  d.innerHTML = `<div class="dlg how"><header><div><small class="over">Как это работает</small><h2>5 шагов к дому</h2></div><button class="x" type="button" data-close aria-label="Закрыть">×</button></header>
    ${pathHtml()}<div class="how-body">${DK.HOW_STEPS.map(stepHtml).join('')}</div>
    <div class="nav"><button class="btn ghost" type="button" id="howPrev">Назад</button><button class="btn primary" type="button" id="howNext">Далее</button></div></div>`;
  document.body.appendChild(d);
  const sp = stepper(d, { delay: 9000, onShow: (i) => { $('#howPrev').disabled = i === 0; $('#howNext').textContent = i === DK.HOW_STEPS.length - 1 ? 'Начать проектировать' : 'Далее'; } });
  $('#howPrev').onclick = () => { sp.stop(); sp.show(sp.i - 1); };
  $('#howNext').onclick = () => { sp.stop(); if (sp.i === DK.HOW_STEPS.length - 1) { d.close(); toWork(); } else sp.show(sp.i + 1); };
  $('[data-close]', d).onclick = () => d.close();
  d.addEventListener('close', () => { sp.stop(); try { localStorage.setItem(KEY, '1'); } catch (e) { /* приватный режим */ } });
  d.open2 = (k) => { d.showModal(); sp.show(k || 0); };
}
DK.openHow = (k) => { buildDlg(); $('#howDlg').open2(k); };
function toWork() { DK.goPage && DK.goPage('project'); const w = $('#page-project .work'); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

/* быстрый фильтр: те же поля, что в каталоге проектов */
DK.QF = {
  type: [['', 'Любой'], ['garage', 'С гаражом'], ['terrace', 'С террасой'], ['attic', 'С мансардой']],
  area: [['', 'Любая'], ['0-100', 'до 100 м²'], ['100-150', '100–150 м²'], ['150-200', '150–200 м²'], ['200-9999', 'от 200 м²']],
  floors: [['', 'Любая'], ['1', '1 этаж'], ['2', '2 этажа'], ['3', '3 этажа']],
  budget: [['', 'Любой'], ['0-4', 'до 4 млн ₽'], ['4-6', '4–6 млн ₽'], ['6-10', '6–10 млн ₽'], ['10-999', 'от 10 млн ₽']],
};
// оценка строительства «от»: площадь × нижняя граница класса «Эконом» (тёплый контур)
DK.buildFrom = (area) => Math.round((area || 0) * ((C.prices && C.prices.eco && C.prices.eco.from) || 32000) / 10000) * 10000;
DK.qfMatch = (x, f) => {
  const ft = x.feat || {}, rng = (v, s) => { if (!s) return true; const [a, b] = s.split('-').map(Number); return v >= a && v < b; };
  return (!f.type || ft[f.type]) && rng(x.area, f.area) && (!f.floors || x.floors === +f.floors) && rng(DK.buildFrom(x.area) / 1e6, f.budget);
};
const sel = (k, lbl) => `<label class="fld">${lbl}<select data-qf="${k}">${DK.QF[k].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
DK.qfHtml = () => sel('type', 'Тип дома') + sel('area', 'Площадь') + sel('floors', 'Этажность') + sel('budget', 'Бюджет строительства');

/* карточка проекта по ProjectCard: фото 4:3, бейдж, характеристики с иконками, «от … ₽», «Подробнее →» */
DK.projCard = (x) => {
  const ft = x.feat || {}, ver = x.verify && x.verify.status === 'verified', badge = ver ? '<span class="pc-badge ok">Проверено</span>' : x.boost ? '<span class="pc-badge">Популярный</span>' : (Date.now() - new Date(x.at)) < 14 * 864e5 ? '<span class="pc-badge new">Новинка</span>' : '';
  const sp = (n, t) => `<span>${ic(n, 14)}${t}</span>`;
  return `<article class="pcard2" data-id="${esc(x.id)}" tabindex="0">
    <div class="pc-img">${x.cover ? `<img src="${(C.api || '')}/api/projects/${esc(x.id)}/file/${esc(x.cover)}" alt="${esc(x.title)}" loading="lazy">` : ''}${badge}</div>
    <div class="pc-body"><h3>${esc(x.title)}</h3>
      <div class="pc-specs">${sp('ruler', DK.fmtA(x.area) + ' м²')}${ft.beds ? sp('bed-double', ft.beds) : ''}${ft.baths ? sp('bath', ft.baths) : ''}${sp('layers', x.floors + ' эт.')}</div>
      <div class="pc-price"><small>стройка от</small> ${rub(DK.buildFrom(x.area))}</div>
      <div class="pc-meta"><span>${esc(x.author ? x.author.name : '')}${x.author && x.author.verified ? ' · архитектор' : ''}</span><span>проект: ${x.price ? rub(x.price) : 'бесплатно'}</span></div>
      <span class="pc-more">Подробнее ${ic('arrow-right', 14)}</span></div></article>`;
};
/* карточка подрядчика по ContractorCard */
const orgCard = (c) => {
  const ini = String(c.name || '?').replace(/[«»"]/g, '').replace(/^(СК|ООО|ИП)\s+/, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const role = { builder: 'Строительство домов', architect: 'Архитектор', bureau: 'Архитектурное бюро' }[c.type] || '';
  const stars = c.rating ? `<span class="cc-rate"><b>${Number(c.rating).toFixed(1)}</b><span class="st">${'★'.repeat(Math.round(c.rating))}</span>${c.reviews ? `<small>${c.reviews} отзывов</small>` : ''}</span>` : '';
  return `<article class="ccard"><div class="cc-head"><span class="cc-av">${esc(ini)}</span><div><b>${esc(c.name)}</b><small>${role}</small></div></div>${stars}
    <div class="cc-meta"><span>${ic('map-pin', 14)}${esc((c.regions && c.regions.length ? c.regions : [c.city]).filter(Boolean).join(', '))}</span>${c.since ? `<span>${ic('briefcase', 14)}На рынке с ${esc(c.since)} года</span>` : ''}</div>
    <div class="cc-trust"><span class="ok">${ic('badge-check', 14)}Проверен</span>${c.escrow ? `<span>${ic('file-check', 14)}Эскроу</span>` : ''}${c.banks && c.banks.length ? `<span>${ic('building-2', 14)}${c.banks.length} ${c.banks.length === 1 ? 'банк' : c.banks.length < 5 ? 'банка' : 'банков'}</span>` : ''}</div>
    <div class="cc-act">${c.phone ? `<a class="btn primary" href="tel:${esc(String(c.phone).replace(/[^+\d]/g, ''))}">Связаться ${ic('arrow-right', 14)}</a>` : `<button class="btn primary" type="button" data-act="lead">Связаться ${ic('arrow-right', 14)}</button>`}<button class="btn" type="button" data-go="${c.type === 'builder' ? 'builders' : 'arch'}">Профиль</button></div></article>`;
};

function hero() {
  const h = $('#hero'); if (!h) return;
  // фото задаётся в CRM → «Контент сайта» → «Настройки сайта»; по умолчанию — дом, спроектированный на платформе
  const own = !!(window.__HERO && window.__HERO.src);
  const H = own ? { src: window.__HERO.src, alt: window.__HERO.alt || 'Частный дом' } : { src: "brand/img/hero-house.jpg", small: "brand/img/hero-house-1000.jpg", alt: 'Одноэтажный дом с террасами и бассейном, спроектированный в конструкторе «Логика Дома»' };
  h.innerHTML = `<img class="hero-bg" src="${esc(H.src)}"${H.small ? ` srcset="${esc(H.small)} 1000w, ${esc(H.src)} 2000w" sizes="100vw"` : ''} alt="${esc(H.alt)}" fetchpriority="high">
    <div class="hero-shade" aria-hidden="true"></div>
    <div class="hero-in"><div class="hero-main">
      <h1>${esc(T('hero.l1'))}<br>${esc(T('hero.l2'))}<br>${esc(T('hero.l3'))}</h1>
      <p>${esc(T('hero.sub'))}</p>
      <div class="hero-cta"><button class="btn big w" type="button" id="heroStart">${esc(T('hero.btn1'))} ${ic('chevron-right', 16)}</button><button class="btn big ow" type="button" id="heroFind">${esc(T('hero.btn2'))}</button></div></div>
      <div class="hero-qf"><div class="hqf-t"><b>${esc(T('hero.qf'))}</b><button class="hqf-all" type="button" id="hqfAll">${esc(T('hero.qfAll'))} ${ic('arrow-right', 14)}</button></div>
        <form class="qf-in" id="hqf">${DK.qfHtml()}<button class="btn primary" type="submit">${ic('search', 16)}Найти</button></form></div>
      ${own ? '' : `<span class="hero-cap">${esc(T('hero.cap'))}</span>`}</div>`;
  $('#heroStart').onclick = toWork;
  $('#heroFind').onclick = () => DK.goPage('builders');
  // поиск проектов поверх фото
  $('#hqf').onsubmit = (e) => { e.preventDefault(); const f = {}; $$('[data-qf]', e.target).forEach(x => { f[x.dataset.qf] = x.value; }); DK.Market.setFilter && DK.Market.setFilter(f); DK.goPage('projects'); };
  $('#hqfAll').onclick = () => DK.goPage('projects');
}
function steps() {
  const s = $('#steps'); if (!s) return;
  s.innerHTML = `<div class="home-in"><div class="sec-t"><h2>${esc(T('steps.title'))}</h2><a class="btn tertiary" href="/uslugi/#shagi">${esc(T('steps.more'))} ${ic('arrow-right', 14)}</a></div>
    <div class="stepcard">${pathHtml()}<div class="how-body">${DK.HOW_STEPS.map(stepHtml).join('')}</div></div></div>`;
  const sp = stepper(s, { delay: 8000, manual: true }); sp.show(0);
  // автопрокрутка шагов — когда блок появился на экране
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); sp.start(); } }, { threshold: 0.4 }); io.observe(s); } else sp.start();
}
/* о проекте: три участника платформы, «как обычно» против «с нами», что бесплатно и что в кабинете; тексты — в CRM.
   Плавный моушн: блоки появляются при прокрутке (ab-rev), пути «с препятствиями/прямой» дорисовываются, карточки участников подсвечиваются по очереди */
function about() {
  const a = $('#about'); if (!a) return;
  const li = (k, i) => `<li>${ic(i, 18)}<span>${esc(T(k))}</span></li>`;
  const chips = (k) => DK.tList ? DK.tList(k).map(x => `<span class="ab-chip">${esc(x)}</span>`).join('') : '';
  const person = (n, icon, tone, d) => `<article class="ab-person ab-rev tone-${tone}" style="--d:${d}s" data-person>
      <div class="ab-p-head"><span class="ab-p-ic">${ic(icon, 22)}</span><b>${esc(T('ab.p' + n + '.t'))}</b></div>
      <p class="ab-p-pain"><small>Как обычно</small>${esc(T('ab.p' + n + '.pain'))}</p>
      <p class="ab-p-gain">${ic('sparkles', 16)}<span>${esc(T('ab.p' + n + '.gain'))}</span></p></article>`;
  // путь с препятствиями — извилистая линия с точками; путь с платформой — прямая к дому (рисуются при появлении)
  const dots = [[4, 44], [58, 14], [110, 48], [166, 10], [222, 46], [278, 16], [316, 40]];
  const pathOld = `<svg class="ab-path" viewBox="0 0 320 56" aria-hidden="true"><path d="M4 44C34 44 30 14 58 14s24 34 52 34 28-38 56-38 28 36 56 36 28-30 56-30 22 24 38 24" fill="none"/>${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</svg>`;
  const pathNew = `<svg class="ab-path" viewBox="0 0 320 56" aria-hidden="true"><path d="M4 40H266" fill="none"/><path d="M284 40V27l13-10 13 10v13z" fill="none"/><circle cx="4" cy="40" r="4"/></svg>`;
  a.innerHTML = `<div class="home-in about">
    <div class="ab-head ab-rev"><small class="over">${esc(T('ab.over'))}</small><h2>${esc(T('ab.title'))}</h2><p class="ab-lead">${esc(T('ab.lead'))}</p></div>
    <h3 class="ab-actors-t ab-rev" style="--d:.08s">${esc(T('ab.actorsT'))}</h3>
    <div class="ab-actors">${person(1, 'user', 'blue', .14)}${person(2, 'compass', 'cyan', .26)}${person(3, 'hammer', 'orange', .38)}</div>
    <div class="ab-vs">
      <div class="ab-old ab-rev" style="--d:.08s"><b class="ab-t">${esc(T('ab.oldT'))}</b>${pathOld}
        <ul>${li('ab.old1', 'search')}${li('ab.old2', 'users')}${li('ab.old3', 'clock')}</ul>
        <div class="ab-nums"><div><strong>${esc(T('ab.oldN1'))}</strong><span>${esc(T('ab.oldS1'))}</span></div><div><strong>${esc(T('ab.oldN2'))}</strong><span>${esc(T('ab.oldS2'))}</span></div></div></div>
      <div class="ab-arrow ab-rev" style="--d:.22s" aria-hidden="true">${ic('arrow-right', 22)}</div>
      <div class="ab-new ab-rev" style="--d:.3s"><div class="hero-grid" aria-hidden="true"></div><b class="ab-t">${esc(T('ab.newT'))}</b>${pathNew}
        <ul>${li('ab.new1', 'layout-grid')}${li('ab.new2', 'box')}${li('ab.new3', 'shield-check')}</ul>
        <div class="ab-nums"><div><strong>${esc(T('ab.newN1'))}</strong><span>${esc(T('ab.newS1'))}</span></div><div><strong>${esc(T('ab.newN2'))}</strong><span>${esc(T('ab.newS2'))}</span></div></div></div>
    </div>
    <div class="ab-offer">
      <div class="ab-rev" style="--d:.08s"><b>${ic('check', 18)}${esc(T('ab.freeT'))}</b><div class="ab-chips">${chips('ab.free')}</div></div>
      <div class="paid ab-rev" style="--d:.22s"><b>${ic('lock', 18)}${esc(T('ab.paidT'))}</b><div class="ab-chips">${chips('ab.paid')}</div></div>
    </div>
    <div class="ab-foot ab-rev" style="--d:.08s"><p>${esc(T('ab.foot'))}</p><div class="hero-cta"><button class="btn primary big" type="button" id="abStart">${esc(T('ab.btn1'))} ${ic('chevron-right', 16)}</button><a class="btn big" href="/uslugi/">${esc(T('ab.btn2'))}</a></div></div>
  </div>`;
  $('#abStart').onclick = toWork;
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // плавное появление при прокрутке
  const rev = $$('.ab-rev', a);
  if (reduced || !('IntersectionObserver' in window)) rev.forEach(el => el.classList.add('in'));
  else {
    const ro = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: 0.18 });
    rev.forEach(el => ro.observe(el));
  }
  // карточки участников подсвечиваются по очереди; наведение — фиксирует карточку
  const ps = $$('[data-person]', a); let pi = 0, pt = null;
  const cur = (k) => { pi = k; ps.forEach((p, n) => p.classList.toggle('cur', n === pi)); };
  if (ps.length && !reduced) {
    const tick = () => cur((pi + 1) % ps.length);
    pt = setInterval(tick, 5200); cur(0);
    ps.forEach((p, n) => p.addEventListener('pointerenter', () => { clearInterval(pt); cur(n); pt = setInterval(tick, 5200); }));
  }
}
async function more() {
  const m = $('#homeMore'); if (!m) return;
  m.innerHTML = `<div class="home-in"><section id="hmProj" hidden><div class="sec-t"><h2>${esc(T('home.proj'))}</h2><button class="btn tertiary" type="button" data-go="projects">Все проекты ${ic('arrow-right', 14)}</button></div><div class="pgrid3" id="hmProjList"></div></section>
    <section id="hmOrg" hidden><div class="sec-t"><h2>${esc(T('home.org'))}</h2><button class="btn tertiary" type="button" data-go="builders">Все подрядчики ${ic('arrow-right', 14)}</button></div><div class="pgrid3" id="hmOrgList"></div></section>
    <section class="navy-ban"><div class="hero-grid" aria-hidden="true"></div><span class="node nd-cyan b1"></span><span class="node nd-orange b2"></span><span class="node nd-blue b3"></span><span class="node nd-coral b4"></span>
      <div><h2>${esc(T('ban.title'))}</h2><p>${esc(T('ban.text'))}</p>
      <div class="hero-cta"><button class="btn big" type="button" data-go="projects">${esc(T('ban.btn1'))}</button><button class="btn big ghost-w" type="button" id="banStart">${esc(T('ban.btn2'))}</button></div></div></section></div>`;
  $('#banStart').onclick = toWork;
  $$('[data-go]', m).forEach(b => b.onclick = () => DK.goPage(b.dataset.go));
  try {
    const r = await fetch((C.api || '') + '/api/projects'); const list = r.ok ? await r.json() : [];
    if (list.length) { $('#hmProjList').innerHTML = list.slice(0, 3).map(DK.projCard).join(''); $('#hmProj').hidden = false;
      $$('#hmProjList .pcard2').forEach(a => { a.onclick = () => DK.Market.openProject(a.dataset.id); a.onkeydown = (e) => { if (e.key === 'Enter') a.click(); }; }); }
  } catch (e) { /* без сервера — без блока */ }
  try {
    const orgs = (await DK.loadCatalog()).slice().sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.type === 'builder') - (a.type === 'builder')).slice(0, 3);
    if (orgs.length) { $('#hmOrgList').innerHTML = orgs.map(orgCard).join(''); $('#hmOrg').hidden = false;
      $$('#hmOrgList [data-go]').forEach(b => b.onclick = () => DK.goPage(b.dataset.go)); $$('#hmOrgList [data-act="lead"]').forEach(b => b.onclick = () => document.querySelector('.top [data-act="lead"]').click()); }
  } catch (e) { /* каталог недоступен */ }
}
DK.howInit = function () {
  hero(); steps(); about(); more();
  const hp = $('#howPage'); if (hp) { hp.innerHTML = DK.HOW_STEPS.map(stepHtml).join(''); }
  $$('[data-act="how"]').forEach(b => b.onclick = (e) => { e.preventDefault(); DK.openHow(0); });
  // окно «Как это работает» при первом открытии — по настройке (на главной шаги уже видны)
  let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) { /* приватный режим */ }
  const q = new URLSearchParams(location.search);
  if (C.howPopup && !seen && !q.get('crm') && !q.get('crmp') && !q.get('company') && !location.hash) setTimeout(() => DK.openHow(0), 700);
};
})();
