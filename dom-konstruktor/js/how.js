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
function toWork() { try { sessionStorage.setItem('dk-da-started', '1'); } catch (e) { /* приватный режим */ } if (DK.syncHeroCta) DK.syncHeroCta(); DK.goPage && DK.goPage('project'); const w = $('#page-project .work'); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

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
function projectStarted() {
  try { return !!(localStorage.getItem('dk-project-v2') || localStorage.getItem('dk-project-v1') || sessionStorage.getItem('dk-da-started')); } catch (e) { return false; }
}
DK.syncHeroCta = function () {
  const b = $('#heroStart'); if (!b) return;
  b.innerHTML = esc(projectStarted() ? T('da.continue') : T('hero.btn1')) + ' ' + ic('chevron-right', 16);
};
function hero() {
  const h = $('#hero'); if (!h) return;
  // фото задаётся в CRM → «Контент сайта» → «Настройки сайта»; по умолчанию — дом, спроектированный на платформе
  const own = !!(window.__HERO && window.__HERO.src);
  const H = own ? { src: window.__HERO.src, alt: window.__HERO.alt || 'Частный дом' } : { src: "brand/img/hero-house.jpg", small: "brand/img/hero-house-1000.jpg", alt: 'Одноэтажный дом с террасами и бассейном, спроектированный в конструкторе «Да! Дому»' };
  h.innerHTML = `<img class="hero-bg" src="${esc(H.src)}"${H.small ? ` srcset="${esc(H.small)} 1000w, ${esc(H.src)} 2000w" sizes="100vw"` : ''} alt="${esc(H.alt)}" fetchpriority="high">
    <div class="hero-shade" aria-hidden="true"></div>
    <div class="hero-in"><div class="hero-main">
      <div class="hero-kicker">${esc(T('hero.kicker'))}</div>
      <h1>${esc(T('hero.h1'))}</h1>
      <p class="hero-sub">${esc(T('hero.sub'))}</p>
      <div class="hero-cta"><button class="btn big primary" type="button" id="heroStart"></button><button class="btn big ow" type="button" id="heroAsk">${esc(T('hero.btn2'))}</button></div>
      <p class="hero-free">${esc(T('hero.free'))}</p>
      <p class="hero-priv">${esc(T('hero.priv'))}</p></div>
      ${own ? '' : `<span class="hero-cap">${esc(T('hero.cap'))}</span>`}</div>`;
  $('#heroStart').onclick = toWork;
  DK.syncHeroCta();
  // «Сначала посмотреть пример» — к каталогу проектов, созданных в конструкторе
  $('#heroAsk').onclick = () => { if (DK.goPage) DK.goPage('projects'); else location.hash = 'projects'; };
}
function steps() { /* секция «5 шагов» на главной заменена блоками mid(): «Дом для вашей жизни» и далее */ }
/* о проекте: «Не выбирайте дом вслепую» с четырьмя пунктами, затем «Что можно сделать с Да! Дому» — бесплатно и в кабинете; тексты — в CRM.
   Плавный моушн: блоки появляются при прокрутке (ab-rev) */
function about() {
  const a = $('#about'); if (!a) return;
  const items = (k) => DK.tList ? DK.tList(k).map(x => `<li>${esc(x)}</li>`).join('') : '';
  const num = (n) => `<div class="numi ab-rev" style="--d:${n * 0.08}s"><b>${String(n).padStart(2, '0')}</b><div><h3>${esc(T('blind' + n + '.t'))}</h3><p>${esc(T('blind' + n + '.d'))}</p></div></div>`;
  a.innerHTML = `<section class="band band-w"><div class="home-in">
    <div class="blind">
      <h2 class="ab-rev">${esc(T('blind.t'))}</h2>
      <div><p class="blind-lead ab-rev" style="--d:.08s">${esc(T('blind.lead'))}</p>
      <p class="blind-help ab-rev" style="--d:.12s">${esc(T('blind.help'))}</p>
      <div class="blind-grid">${num(1)}${num(2)}${num(3)}${num(4)}</div></div>
    </div>
  </div></section><section class="band band-g"><div class="home-in"><style>
.p7-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:24px 0 22px}
.p7-card{background:#fff;border-radius:16px;padding:22px;display:flex;flex-direction:column;box-shadow:0 1px 2px rgba(16,24,40,.05),0 12px 28px -20px rgba(16,24,40,.12)}
.p7-n{font:700 13px var(--display);color:#1099E5;letter-spacing:.08em}
.p7-card h3{margin:6px 0 10px;font-size:19px;line-height:1.25}
.p7-card p{margin:0 0 10px;font-size:14.5px;line-height:1.6;color:#3B4150}
.p7-res{font-size:13.5px;line-height:1.5;color:#101828;background:#F5F9FE;border-radius:10px;padding:10px 12px;margin:0 0 14px}
.p7-warn{font-size:12.5px;color:#A3541A;line-height:1.45;margin:0 0 14px}
.p7-card .btn{margin-top:auto;align-self:flex-start}
.p7-akr-sel{margin:6px 0 10px;padding:8px 10px;border:1px solid #D8DEE8;border-radius:10px;font:500 14px 'Segoe UI',sans-serif;width:100%;max-width:280px}
.p7-foot{margin-top:8px;background:#fff;border-radius:16px;padding:24px 26px;display:flex;flex-wrap:wrap;gap:20px;align-items:center;justify-content:space-between}
.p7-foot p{margin:0;font:600 18px/1.45 var(--display);color:#101828;max-width:640px}
@media (max-width:980px){.p7-grid{grid-template-columns:1fr 1fr}}
@media (max-width:640px){.p7-grid{grid-template-columns:1fr}}
</style><div class="ab-rev"><h2 class="can-t" style="font-size:clamp(28px,3vw,40px);margin:0 0 14px">Как пройти путь от идеи до собственного дома</h2>
<p class="can-lead">«Да! Дому» помогает начать с собственного эскиза и последовательно перейти к профессиональному проекту, выбору строительной компании и началу строительства.</p>
<p class="muted mid-lead" style="margin-bottom:8px">Вы можете пройти этот путь самостоятельно или поручить нам организацию отдельных этапов.</p>
<div class="p7-grid"><article class="p7-card"><span class="p7-n">01</span><h3>Создайте эскиз дома</h3><p>Соберите планировку в бесплатном конструкторе: выберите форму и этажность, расположите несущие стены, помещения, окна, двери и мебель. Посмотрите дом снаружи и изнутри, пройдитесь по нему в 3D и примерьте на участок.</p><div class="p7-res"><b>Результат:</b> наглядный эскизный проект вашего будущего дома и предварительный ориентир стоимости строительства в тёплом контуре.</div><button class="btn primary" type="button" id="p7Start">Создать мой дом</button></article><article class="p7-card"><span class="p7-n">02</span><h3>Сохраните проект в личном кабинете</h3><p>После регистрации и сохранения проекта доступны эскизный проект в PDF (выгрузка — 2 990 ₽; просмотр онлайн бесплатно), файлы для дальнейшей работы, реалистичные визуализации, расчёт условий ипотеки и консультация менеджера.</p><p>Здесь же можно заказать проверку автоматически созданного эскиза профессиональным архитектором.</p><a class="btn" href="/uslugi/#lk-features">Что доступно после регистрации</a></article><article class="p7-card"><span class="p7-n">03</span><h3>Проверьте эскиз у архитектора</h3><p>Конструктор учитывает базовые строительные правила, но не заменяет профессиональное проектирование. Архитектор проверит принятые решения, укажет, что необходимо скорректировать, и поможет подготовить эскиз к следующему этапу.</p><p>Это особенно важно при сложной форме дома, больших пролётах, нестандартной лестнице, значительном уклоне участка или индивидуальных требованиях семьи.</p><p class="p7-warn"><b>Важно:</b> проверка эскиза архитектором не превращает его в рабочий проект для строительства.</p><a class="btn primary" href="/uslugi/dorabotka-eskiza-arhitektorom/">Проверить мой эскиз</a></article><article class="p7-card"><span class="p7-n">04</span><h3>Подготовьте проект для строительства</h3><p>Для строительства недостаточно планировки и фасадов. Необходимо учесть условия участка, выполнить инженерные расчёты и подготовить рабочую документацию.</p><p>На этом этапе разрабатываются архитектурные и конструктивные решения — АКР: уточняются конструктив дома, фундамент, перекрытия, кровля и другие решения с учётом участка и региональных условий.</p><div class="p7-res js-home-akr" data-m2="100">Ставка АКР зависит от региона:<br><select class="js-home-akr-region p7-akr-sel" aria-label="Регион для ставки АКР"></select><b class="js-home-akr-rate">—</b> · для дома 100 м² ≈ <b class="js-home-akr-cost">—</b></div><p style="font-size:12.5px;color:#5B6272">Состав работ, минимальная сумма заказа и сроки согласовываются до начала проектирования; стоимость зависит от сложности и исходных данных.</p><a class="btn" href="/uslugi/#orient-plot">Подробнее о проекте для строительства</a></article><article class="p7-card"><span class="p7-n">05</span><h3>Выберите строительную компанию</h3><p>Можно обратиться к строителям самостоятельно или поручить нам поиск и предварительную проверку доступных сведений о компаниях в вашем регионе.</p><p>Мы поможем передать проект подрядчикам, получить расчёты, сравнить состав работ, условия договора и ориентировочные графики. Если вы планируете строительство с использованием ипотеки, дополнительно уточним банковскую аккредитацию компании.</p><div class="p7-res">Стоимость сопровождения при выборе строительной компании — <b>25 870 ₽</b>.</div><a class="btn primary" href="/uslugi/podbor-stroitelnoj-kompanii/">Как мы выбираем подрядчиков</a></article><article class="p7-card"><span class="p7-n">06</span><h3>Получите расчёт и заключите договор со строителем</h3><p>Строительная компания рассчитывает стоимость на основе подготовленного проекта, условий вашего участка, выбранных материалов и технологии строительства.</p><p>Именно этот расчёт становится основой для договора. Строительную компанию выбираете вы, а она принимает на себя обязательства по стоимости, срокам и выполнению работ.</p><a class="btn" href="/uslugi/#price-diff">Как формируется итоговая стоимость</a></article><article class="p7-card"><span class="p7-n">07</span><h3>Переходите к строительству</h3><p>После выбора подрядчика и согласования финансирования вы заключаете договор напрямую со строительной компанией. Она составляет производственный график и выполняет работы.</p><p>Мы не выступаем строительным подрядчиком и не обещаем дату новоселья. Наша задача — помочь вам подготовиться к строительству и сделать путь от эскиза до договора более понятным.</p></article></div>
<div class="p7-foot"><p>Можно пройти весь путь самостоятельно. А можно поручить нам проектирование, поиск подрядчика и сопровождение до начала строительства.</p><div class="hero-cta" style="margin-top:0"><a class="btn primary big" href="/uslugi/">Посмотреть весь путь к дому</a><a class="btn big" href="/uslugi/#finConsult">Получить бесплатную консультацию</a></div></div></div></div></section>
<section class="band band-w"><div class="home-in">
    <div class="ab-rev" style="--d:.1s">
      <h2 class="can-t">${esc(T('can.t'))}<img src="brand/logo-horizontal.svg?v=9" alt="Да! Дому"></h2>
      <p class="can-lead">${esc(T('can.lead'))}</p>
      <div class="ab-cols">
        <div><b>${ic('check', 18)}${esc(T('ab.freeT'))}</b><ul class="ab-list">${items('ab.free')}</ul></div>
        <div class="paid"><b>${ic('lock', 18)}${esc(T('ab.paidT'))}</b><ul class="ab-list paid">${items('ab.paid')}</ul></div>
      </div>
      <div class="ab-foot"><p>${esc(T('ab.foot'))}</p><div class="hero-cta"><button class="btn primary big" type="button" id="abStart">${esc(T('ab.btn1'))} ${ic('chevron-right', 16)}</button><a class="btn big" href="/uslugi/">${esc(T('ab.btn2'))}</a></div></div>
    </div>
  </div></section>`;
  $('#abStart').onclick = toWork;
  const p7s = $('#p7Start'); if (p7s) p7s.onclick = toWork;
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rev = $$('.ab-rev', a);
  if (reduced || !('IntersectionObserver' in window)) rev.forEach(el => el.classList.add('in'));
  else {
    const ro = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: 0.15 });
    rev.forEach(el => ro.observe(el));
  }
}

/* блоки после конструктора: «Дом для вашей жизни», «Что останется у вас», «Двигайтесь в своём темпе», эскиз против профпроекта */
function mid() {
  const s = $('#steps'); if (!s) return;
  const cards = (k) => [1, 2, 3, 4].map(n => `<article class="lifec ab-rev" style="--d:${n * 0.07}s"><h3>${esc(T(k + n + '.t'))}</h3><p>${esc(T(k + n + '.d'))}</p></article>`).join('');
  const head = (t, sub, lead) => `<div class="mid-head ab-rev"><h2>${esc(T(t))}</h2>${sub && T(sub) ? `<p class="can-sub">${esc(T(sub))}</p>` : '' }${lead && T(lead) ? `<p class="muted mid-lead">${esc(T(lead))}</p>` : '' }</div>`;
  const pace = (n) => `<div class="pacei ab-rev" style="--d:${n * 0.06}s"><b>${String(n).padStart(2, '0')}</b><h3>${esc(T('pace' + n + '.t'))}</h3><p>${esc(T('pace' + n + '.d'))}</p></div>`;
  const lines = (k) => DK.tList(k).map(x => `<li>${esc(x)}</li>`).join('');
  s.innerHTML = `<section class="band band-g"><div class="home-in">${head('life.t', 'life.sub', 'life.lead')}<div class="life-grid">${cards('life')}</div><div class="life-foot ab-rev"><p class="life-note">${esc(T('life.note'))}</p><button class="btn primary big" type="button" id="lifeStart">${esc(T('life.btn'))} ${ic('chevron-right', 16)}</button></div></div></section>
    <section class="band band-w"><div class="home-in">${head('keep.t', 'keep.sub', 'keep.lead')}<div class="life-grid">${cards('keep')}</div></div></section>
    <section class="band band-g"><div class="home-in">${head('pace.t', '', 'pace.lead')}<div class="pace-grid">${pace(1)}${pace(2)}${pace(3)}${pace(4)}${pace(5)}</div><p class="pace-foot ab-rev">${esc(T('pace.foot'))}</p></div></section>
    <section class="band band-w"><div class="home-in"><h2 class="ab-rev" style="max-width:860px">${esc(T('pro.t'))}</h2><div class="pro2 ab-rev" style="--d:.1s">
      <div><h3>${esc(T('proA.t'))}</h3><ul class="plist">${lines('proA')}</ul></div>
      <div><h3>${esc(T('proB.t'))}</h3><ul class="plist paid">${lines('proB')}</ul></div></div></div></section>
  `;
  const ls = $('#lifeStart'); if (ls) ls.onclick = toWork;
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rev = $$('.ab-rev', s);
  if (reduced || !('IntersectionObserver' in window)) rev.forEach(el => el.classList.add('in'));
  else {
    const ro = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: 0.15 });
    rev.forEach(el => ro.observe(el));
  }
}
async function more() {
  const m = $('#homeMore'); if (!m) return;
  const faq = [1, 2, 3, 4, 5, 6].map(n => `<details class="ab-rev" style="--d:${n * 0.05}s"><summary>${esc(T('faq' + n + '.q'))}</summary><p>${esc(T('faq' + n + '.a'))}</p></details>`).join('');
  m.innerHTML = `<section class="band band-g"><div class="home-in"><div class="mid-head ab-rev"><h2>${esc(T('faq.t'))}</h2><p class="can-sub">${esc(T('faq.sub'))}</p><p class="muted mid-lead">${esc(T('faq.lead'))}</p></div><div class="faq-l">${faq}</div></div></section><section class="band band-w"><div class="home-in"><section class="navy-ban ab-rev" style="margin:0"><div class="hero-grid" aria-hidden="true"></div><span class="node nd-cyan b1"></span><span class="node nd-orange b2"></span><span class="node nd-blue b3"></span><span class="node nd-coral b4"></span>
      <div><h2>${esc(T('fin.t'))}</h2><p>${esc(T('fin.lead'))}</p>
      <div class="hero-cta"><button class="btn big" type="button" id="finStart">${esc(T('fin.btn'))} ${ic('chevron-right', 16)}</button></div><p class="fin-note">${esc(T('fin.note'))}</p></div></section></div></section>`;
  $('#finStart').onclick = toWork;
  $$('[data-go]', m).forEach(b => b.onclick = () => DK.goPage(b.dataset.go));
  // плавное появление
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rev = $$('.ab-rev', m);
  if (reduced || !('IntersectionObserver' in window)) rev.forEach(el => el.classList.add('in'));
  else { const ro = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: 0.12 }); rev.forEach(el => ro.observe(el)); }
}
DK.howInit = function () {
  hero(); about(); mid(); more();
  try { DK.Market.renderProjects(); } catch (e) { /* каталог заполнится, когда откроется */ }
  const hp = $('#howPage'); if (hp) { hp.innerHTML = DK.HOW_STEPS.map(stepHtml).join(''); }
  $$('[data-act="how"]').forEach(b => b.onclick = (e) => { e.preventDefault(); DK.openHow(0); });
  // окно «Как это работает» при первом открытии — по настройке (на главной шаги уже видны)
  let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) { /* приватный режим */ }
  const q = new URLSearchParams(location.search);
  if (C.howPopup && !seen && !q.get('crm') && !q.get('crmp') && !q.get('company') && !location.hash) setTimeout(() => DK.openHow(0), 700);
};
})();
