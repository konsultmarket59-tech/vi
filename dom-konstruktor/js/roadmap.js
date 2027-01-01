/* Дорожная карта клиента с диаграммой Ганта для страницы «Услуги»: от планировочного решения до дома.
   Учитывает регион/климат (температурный режим для материалов), распутицу, сезонные окна работ,
   время на проектирование, подбор подрядчика, одобрение ипотеки и строительство (метраж, этажность).
   Чистая функция compute(opts) — можно тестировать отдельно; init() рисует интерфейс на странице. */
(function (root) {
'use strict';

/* Климатические профили: среднемесячные температуры °C, месяцы распутицы (0=янв),
   минимальные пороги: бетон/нулевой цикл ≥ 0°C без распутицы, кладка/мокрые работы ≥ +5°C. */
const ZONES = {
  centre: { name: 'Центральная Россия', t: [-9, -8, -3, 6, 13, 17, 19, 17, 11, 4, -3, -7], rasput: [2, 3], rainLate: [8, 9] },
  nw: { name: 'Северо-Запад (с Влажным климатом)', t: [-7, -7, -2, 5, 11, 15, 17, 15, 10, 4, -1, -5], rasput: [2, 3, 10], rainLate: [8, 9, 10] },
  volga: { name: 'Поволжье', t: [-12, -11, -4, 6, 13, 18, 20, 18, 11, 4, -3, -9], rasput: [2, 3], rainLate: [8, 9] },
  ural: { name: 'Урал и Прикамье', t: [-15, -14, -8, 3, 11, 16, 18, 15, 9, 2, -7, -13], rasput: [2, 3], rainLate: [8, 9] },
  siberia: { name: 'Сибирь', t: [-19, -18, -10, 1, 10, 17, 19, 16, 9, 1, -11, -17], rasput: [3, 4], rainLate: [7, 8] },
  north: { name: 'Север и Заполярье', t: [-20, -19, -14, -5, 2, 10, 14, 12, 5, -2, -11, -17], rasput: [3, 4, 5], rainLate: [7, 8] },
  south: { name: 'Юг России и Крым', t: [-1, 0, 5, 12, 17, 22, 25, 24, 19, 12, 5, 1], rasput: [1, 2], rainLate: [10, 11] },
  fareast: { name: 'Дальний Восток (муссоны)', t: [-14, -11, -3, 6, 13, 17, 20, 21, 15, 6, -5, -12], rasput: [6, 7], rainLate: [7, 8] },
  chernozem: { name: 'Черноземье', t: [-8, -7, -2, 8, 14, 19, 21, 20, 13, 6, -1, -6], rasput: [2, 3], rainLate: [8, 9] },
};

const REGIONS = [
  ['Центральный ФО', [
    ['Москва и Московская область', 'centre'], ['Тульская область', 'centre'], ['Владимирская область', 'centre'],
    ['Рязанская область', 'centre'], ['Калужская область', 'centre'], ['Ярославская область', 'centre'],
    ['Ивановская область', 'centre'], ['Смоленская область', 'centre'], ['Орловская область', 'chernozem'],
    ['Тверская область', 'nw'], ['Брянская область', 'centre'], ['Костромская область', 'volga'],
  ]],
  ['Поволжский ФО', [
    ['Нижегородская область', 'volga'], ['Татарстан', 'volga'], ['Самарская область', 'volga'],
    ['Чувашия', 'volga'], ['Марий Эл', 'volga'], ['Ульяновская область', 'volga'], ['Саратовская область', 'volga'],
    ['Пензенская область', 'volga'], ['Мордовия', 'volga'], ['Кировская область', 'volga'],
  ]],
  ['Уральский ФО', [
    ['Пермский край', 'ural'], ['Свердловская область (Екатеринбург)', 'ural'], ['Башкортостан', 'volga'],
    ['Челябинская область', 'ural'], ['Удмуртия', 'ural'], ['Курганская область', 'siberia'], ['Тюменская область', 'ural'],
  ]],
  ['Северо-Западный ФО', [
    ['Санкт-Петербург и Ленобласть', 'nw'], ['Псковская область', 'nw'], ['Новгородская область', 'nw'],
    ['Вологодская область', 'north'], ['Республика Карелия', 'nw'], ['Мурманская область', 'north'], ['Архангельская область', 'north'],
  ]],
  ['Сибирский и Дальневосточный ФО', [
    ['Новосибирская область', 'siberia'], ['Красноярский край', 'siberia'], ['Омская область', 'siberia'],
    ['Иркутская область', 'siberia'], ['Томская область', 'siberia'], ['Кемеровская область', 'siberia'],
    ['Республика Алтай и Алтайский край', 'siberia'], ['Хабаровский край', 'fareast'], ['Приморский край', 'fareast'],
    ['Амурская область', 'siberia'], ['Камчатский и Сахалинский', 'fareast'],
  ]],
  ['Юг России', [
    ['Краснодарский край', 'south'], ['Ростовская область', 'south'], ['Ставропольский край', 'south'],
    ['Крым и Севастополь', 'south'], ['Воронежская область', 'chernozem'], ['Белгородская область', 'chernozem'],
    ['Курская область', 'chernozem'], ['Липецкая область', 'chernozem'], ['Тамбовская область', 'chernozem'], ['Волгоградская область', 'chernozem'],
  ]],
];

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const DAY = 864e5;
const addD = (t, n) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n, 12);
const fmtD = (t) => String(t.getDate()).padStart(2, '0') + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getFullYear()).slice(2);
const fmtShort = (t) => t.getDate() + ' ' + MONTHS_SHORT[t.getMonth()];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function monthIndexInfo(y, m, z) {
  const t = z.t[m], ras = z.rasput.includes(m), lateRain = z.rainLate.includes(m);
  return { y, m, t, ras, lateRain, fOk: t >= 0 && !ras, mOk: t >= 5 && !ras, label: MONTHS_SHORT[m] + ' ' + String(y).slice(2) };
}

/* кроем интервал [s, e] месяцами: все ли месяцы удовлетворяют предикату */
function spanOk(s, e, pred, zone, base) {
  // идём по дням начала месяцев, пересекающихся с интервалом
  let cur = new Date(base.getFullYear(), base.getMonth(), 1, 12);
  while (cur.getTime() <= s + (e - s)) {
    const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12);
    if (cur.getTime() < e && next.getTime() > s) {
      if (!pred(cur.getFullYear(), cur.getMonth())) return false;
    }
    cur = next;
  }
  return true;
}

function compute(opts) {
  opts = opts || {};
  const zKey = ZONES[opts.zone] ? opts.zone : 'ural';
  const z = ZONES[zKey];
  const area = Math.min(350, Math.max(40, +opts.area || 100));
  const floors = Math.min(3, Math.max(1, +opts.floors || 1));
  const seasonal = opts.seasonal !== false;
  const scope = opts.scope === 'full' ? 'full' : 'contour';
  const now = opts.today ? new Date(opts.today) : new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);

  const projDays = Math.round(21 + area * 0.16 + (floors - 1) * 6);
  const contractorDays = Math.round(21 + (area > 150 ? 7 : 0));
  const mortgageDays = 14;
  const prepDays = 14 + (seasonal && z.rasput.includes(new Date(base.getTime() + 0).getMonth()) ? 0 : 0);

  const contractorStart = Math.round(projDays * 0.3); // с первого готового эскиза уже запрашиваем КП
  const mortgageStart = Math.round(projDays * 0.4);   // банк работает параллельно
  const mortgageEnd = mortgageStart + mortgageDays;
  const contractorEnd = contractorStart + contractorDays;
  const projEnd = projDays;
  const prepEnd = Math.round(Math.max(projEnd, contractorEnd, mortgageEnd)) + prepDays;

  const fdDays = 28 + Math.round(area / 25); // нулевой цикл с набором прочности бетона
  const warmDays = Math.round(area * (floors > 1 ? 0.8 : 0.85)) + 21; // коробка, перекрытия, кровля, окна
  const inDays = scope === 'full' ? Math.round(area * 0.85) + 35 : 0;

  // сезонное окно: сдвигаем старт работ к дате, когда весь период работ приходится на благоприятные месяцы
  const findWindow = (fromDay, days, pred) => {
    if (!seasonal) return fromDay;
    for (let s = fromDay; s <= fromDay + 540; s++) {
      const st = addD(base, s), en = addD(base, s + days);
      if (spanOk(st.getTime(), en.getTime(), pred, z, base)) return s;
    }
    return fromDay;
  };
  const fStart = findWindow(prepEnd, fdDays, (y, m) => monthIndexInfo(y, m, z).fOk);
  const fEnd = fStart + fdDays;
  const wStart = findWindow(fEnd, warmDays, (y, m) => monthIndexInfo(y, m, z).mOk);
  const wEnd = wStart + warmDays;
  const inStart = wEnd, inEnd = wEnd + inDays;
  const horizonEnd = Math.max(wEnd, inEnd || wEnd) + 10;

  const months = [];
  let cur = new Date(base.getFullYear(), base.getMonth(), 1, 12);
  while (cur.getTime() < addD(base, horizonEnd).getTime()) {
    const nx = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12);
    const info = monthIndexInfo(cur.getFullYear(), cur.getMonth(), z);
    info.sDay = Math.max(0, Math.round((cur.getTime() - base.getTime()) / DAY));
    info.eDay = Math.max(info.sDay, Math.min(horizonEnd, Math.round((nx.getTime() - base.getTime()) / DAY)));
    info.days = Math.max(1, info.eDay - info.sDay);
    months.push(info);
    cur = nx;
  }

  const phases = [
    { key: 'proj', title: 'Проект и участок', short: 'Прораб. проект (АР/КР, участок)', start: 0, end: projEnd, color: '#1099E5', note: 'Учитываем геологию, посадку на участок, нормативы' },
    { key: 'contractor', title: 'Подбор подрядчика', short: 'Поиск и сравнение подрядчиков', start: contractorStart, end: contractorEnd, color: '#26B8C4', note: 'Рассылка КП, отчёт и сравнение цен' },
    { key: 'mortgage', title: 'Одобрение ипотеки', short: 'Одобрение ипотеки', start: mortgageStart, end: mortgageEnd, color: '#7B61D1', note: 'Заёмщик и объект проверяются параллельно' },
    { key: 'prep', title: 'Договор и подготовка', short: 'Договор, смета, подготовка площадки', start: prepEnd - prepDays, end: prepEnd, color: '#E6A23C', note: 'Смета, график, подъезд и материалы' },
  ];
  if (fStart > prepEnd) phases.push({ key: 'wait', title: 'Окно сезона', short: 'Пауза до благоприятного окна', start: prepEnd, end: fStart, color: '#C4CBD8', muted: true, note: 'Сезонность: не запускаем нулевой цикл в холод/распутицу' });
  phases.push({ key: 'found', title: 'Нулевой цикл', short: 'Фундамент (нулевой цикл)', start: fStart, end: fEnd, color: '#2F6FB3', note: 'Земляные работы, фундамент и набор прочности' });
  if (wStart > fEnd) phases.push({ key: 'waitw', title: 'Окно для кладки', short: 'Пауза до тёплого окна для кладки', start: fEnd, end: wStart, color: '#C4CBD8', muted: true, note: 'Мокрые работы — при среднемесячной температуре от +5 °C' });
  phases.push({ key: 'warm', title: 'Тёплый контур', short: 'Стены, перекрытия, кровля — тёплый контур', start: wStart, end: wEnd, color: '#2FA96B', note: 'Стены и кладка при T ≥ +5 °C, кровля и окна' });
  if (inDays) phases.push({ key: 'in', title: 'Инженерия и отделка', short: 'Инженерные сети и отделка', start: inStart, end: inEnd, color: '#6BBF8A', note: 'Внутренние работы идут круглый год' });

  const wk = (d) => Math.max(1, Math.round(d / 7)) + ' нед.';
  const shiftedWeeks = Math.round((fStart - prepEnd) / 7);
  const seasonNotes = [];
  if (fStart > prepEnd) seasonNotes.push({ type: 'season', text: `По календарю вы были бы готовы начать стройку ${fmtD(addD(base, prepEnd))}, но этот период попадает на холод или распутицу. Мы переносим закладку фундамента на ${fmtD(addD(base, fStart))} — окно подходящих условий.` });
  else seasonNotes.push({ type: 'ok', text: `Нулевой цикл можно начинать сразу после подготовки — около ${fmtD(addD(base, fStart))}: условия для работ с грунтом и бетоном подходящие.` });
  if (wStart > fEnd) seasonNotes.push({ type: 'season', text: `Для кладки и наружных работ (нужна температура от +5 °C) ближайшее благоприятное окно открывается ${fmtD(addD(base, wStart))}. До него фундамент набирает прочность, а время уходит на подготовку материалов.` });
  if (!seasonal) seasonNotes.push({ type: 'warn', text: 'Сезонность отключена: часть работ попадает на холод или распутицу. Реальные сроки могут растянуться на 4–10 недель из-за простоев и зимних технологий.' });
  if (z.rasput.length && z.rasput.includes(base.getMonth())) seasonNotes.push({ type: 'now', text: `Сейчас в регионе «${z.name}» сезон распутицы (${MONTHS_FULL[base.getMonth()]}): самое время проектировать, считать сметы и оформлять ипотеку — грунт и погода работам не мешают.` });
  else if (z.t[base.getMonth()] < 3) seasonNotes.push({ type: 'now', text: `Сейчас в регионе зима (${MONTHS_FULL[base.getMonth()]}, около ${z.t[base.getMonth()]} °C). Зимой удобно сделать проект, получить ипотеку и зафиксировать цены подрядчиков до весеннего ажиотажа.` });

  const axEnd = Math.max(...phases.map(p => p.end), addD ? (horizonEnd) : 0);
  return {
    base, zoneName: z.name, months, phases,
    horizonDays: Math.max(...phases.map(p => p.end), 1) + 14,
    metrics: {
      projEnd: fmtD(addD(base, projEnd)), contractorEnd: fmtD(addD(base, contractorEnd)), mortgageEnd: fmtD(addD(base, mortgageEnd)),
      fStart: fmtD(addD(base, fStart)), wEnd: fmtD(addD(base, wEnd)), inEnd: inDays ? fmtD(addD(base, inEnd)) : null,
      totalMonths: (Math.round(horizonEnd / 30.4 * 10) / 10),
      startToday: fmtShort(base), wk,
    },
    seasonNotes, shiftedWeeks, projEnd, contractorEnd, mortgageEnd, prepEnd, fStart, fEnd, wStart, wEnd, inStart, inEnd, scope, area, floors,
  };
}

/* ---------------- UI на странице «Услуги» ---------------- */
function init() {
  const box = document.getElementById('rmRoot');
  if (!box) return;
  const DATA = window.__RM || { steps: [], services: [] };
  const slugOf = (p) => String(p || '').split('/').filter(Boolean).pop() || '';
  const sBySlug = (slug) => DATA.services.find(s => slugOf(s.path) === slug) || null;
  const st = (i) => DATA.steps[i] || { t: '', d: '', more: '', price: [] };
  const priceRows = (p) => p && p.length ? `<table class="rm-p">${p.map(([a, v]) => `<tr><td>${esc(a)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>` : '';

  let state = { zone: 'ural', regionLabel: 'Пермский край', area: 100, floors: 1, scope: 'contour', seasonal: true };

  box.innerHTML = `
  <style>
    .rm-card{background:#fff;border-radius:18px;padding:24px;box-shadow:0 2px 6px rgba(16,24,40,.05),0 16px 36px -20px rgba(16,24,40,.15);margin-bottom:24px}
    .rm-h{font-size:clamp(24px,2.8vw,36px);margin:0 0 10px;line-height:1.2}
    .rm-sub{color:#3B4150;font-size:16px;line-height:1.6;margin:0 0 22px;max-width:820px}
    .rm-ctrl{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}
    .rm-fld{display:flex;flex-direction:column;gap:6px;font-size:13px;color:#5B6272}
    .rm-fld select,.rm-fld input{font:500 15px 'Segoe UI',system-ui,sans-serif;padding:10px 12px;border:1px solid #D8DEE8;border-radius:10px;background:#fff;color:#101828;width:100%;box-sizing:border-box}
    .rm-fld b{color:#101828;font-size:16px}
    .rm-chk{display:flex;align-items:center;gap:8px;font-size:14px;color:#3B4150;cursor:pointer}
    .rm-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:18px 0 26px}
    .rm-kpi{background:#F5F9FE;border-radius:14px;padding:14px}
    .rm-kpi small{display:block;color:#5B6272;font-size:12px;margin-bottom:4px}
    .rm-kpi b{font-size:19px;color:#101828;display:block}
    .rm-kpi span{font-size:12px;color:#1099E5}
    .rm-gantt-scroll{overflow-x:auto;padding-bottom:6px}
    .rm-gantt{min-width:760px}
    .rm-g-row{display:grid;grid-template-columns:205px 1fr;align-items:center;gap:10px;padding:5px 0}
    .rm-g-lab{font-size:13.5px;font-weight:600;color:#101828;line-height:1.3}
    .rm-g-lab small{display:block;font-weight:400;color:#5B6272;font-size:12px}
    .rm-g-head{display:grid;grid-template-columns:205px 1fr;gap:10px;align-items:stretch}
    .rm-m-wrap{display:flex;position:relative}
    .rm-m{text-align:center;font-size:11px;color:#5B6272;border-left:1px solid #EDF0F5;padding:3px 0;box-sizing:border-box}
    .rm-clim{display:flex;border-bottom:2px solid #E4E8EF;margin-bottom:6px}
    .rm-clim div{box-sizing:border-box;font-size:10.5px;text-align:center;padding:4px 2px;border-left:1px solid rgba(255,255,255,.7);line-height:1.25}
    .rm-track{position:relative;height:34px;background:#F7F9FC;border-radius:8px}
    .rm-bar{position:absolute;top:4px;height:26px;border-radius:8px;color:#fff;font:600 11.5px 'Segoe UI',sans-serif;display:flex;align-items:center;padding:0 8px;white-space:nowrap;overflow:hidden;box-sizing:border-box}
    .rm-legend{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:#5B6272;margin:14px 0 0}
    .rm-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}
    .rm-notes{display:grid;gap:8px;margin:14px 0 0}
    .rm-note{padding:11px 14px;border-radius:12px;font-size:14px;line-height:1.5;background:#F5F6F8;color:#101828}
    .rm-note.ok{background:#ECF8F2}.rm-note.season{background:#FFF6E8}
    .rm-next{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:26px 0}
    .rm-nc{background:#fff;border-radius:16px;padding:20px;box-shadow:0 1px 2px rgba(16,24,40,.05),0 12px 28px -20px rgba(16,24,40,.14)}
    .rm-nc small{color:#1099E5;font-weight:600;font-size:12px;letter-spacing:.05em;text-transform:uppercase}
    .rm-nc h3{margin:8px 0;font-size:18px;line-height:1.3}
    .rm-nc p{font-size:13.5px;line-height:1.55;color:#3B4150;margin:0 0 10px}
    .rm-nc .rm-dt{font-size:12px;color:#101828;background:#EEF6FE;padding:5px 10px;border-radius:8px;display:inline-block;margin-bottom:8px}
    .rm-steps{display:grid;gap:12px;margin:14px 0 24px}
    .rm-step{background:#fff;border-radius:14px;padding:18px 20px;display:grid;grid-template-columns:44px 1fr;gap:14px;box-shadow:0 1px 2px rgba(16,24,40,.05)}
    .rm-step .n{width:40px;height:40px;border-radius:12px;background:#EEF6FE;color:#1099E5;font-weight:700;display:flex;align-items:center;justify-content:center}
    .rm-step h3{margin:0 0 4px;font-size:18px}
    .rm-step p{margin:0 0 8px;color:#3B4150;font-size:14.5px;line-height:1.6}
    .rm-tag{display:inline-block;background:#1099E5;color:#fff;font-size:11px;font-weight:600;padding:3px 10px;border-radius:99px;margin-left:8px;vertical-align:2px}
    .rm-done{background:#ECF8F2;color:#177245}
    .rm-p{border-collapse:collapse;width:100%;font-size:13px;margin-top:6px}.rm-p td{padding:5px 8px;border-bottom:1px solid #F0F2F6}.rm-p td:last-child{text-align:right;white-space:nowrap}
    .rm-lead-form{background:linear-gradient(135deg,#1099E5,#0C7EC6);color:#fff;border-radius:22px;padding:32px;margin:30px 0}
    .rm-lead-form h2{color:#fff;margin:0 0 8px;font-size:clamp(24px,2.8vw,34px)}
    .rm-lead-form p{color:rgba(255,255,255,.9);margin:0 0 20px;line-height:1.6;max-width:720px}
    .rm-lf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .rm-lead-form label{font-size:12.5px;color:rgba(255,255,255,.92);display:block}
    .rm-lead-form input{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:0;font-size:15px;margin-top:5px}
    .rm-lf-foot{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-top:16px}
    .rm-lead-form .btn{border-radius:128px!important;padding:14px 28px;border:0;font-weight:600}
    .rm-okmsg{margin-top:12px;background:#fff;color:#177245;border-radius:12px;padding:12px 16px;font-weight:600}
    .rm-svc-rec{display:inline-block;background:#1099E5;color:#fff;border-radius:99px;padding:3px 10px;font-size:11px;font-weight:600;margin-bottom:8px}
    @media (max-width:980px){.rm-ctrl,.rm-next{grid-template-columns:1fr 1fr}.rm-kpis{grid-template-columns:repeat(3,1fr)}.rm-lf-grid{grid-template-columns:1fr}}
    @media (max-width:640px){.rm-ctrl,.rm-next,.rm-kpis{grid-template-columns:1fr}.rm-g-row{grid-template-columns:145px 1fr}.rm-g-head{grid-template-columns:145px 1fr}}
  </style>

  <section id="rmRoadmap">
    <h2 class="rm-h">Дорожная карта: от планировки до новоселья</h2>
    <p class="rm-sub">Планировочное решение у вас уже есть — дальше его нужно превратить в проработанный проект, найти подрядчика и согласовать ипотеку. Считаем путь <b>от сегодняшней даты</b> под ваш регион и метраж — с учётом температурного режима материалов и распутицы.</p>

    <div class="rm-card">
      <div class="rm-ctrl">
        <label class="rm-fld">Регион строительства
          <select id="rmRegion">${REGIONS.map(([g, arr]) => `<optgroup label="${esc(g)}">${arr.map(([n, z], i) => `<option value="${esc(z)}" data-label="${esc(n)}" ${n.indexOf('Пермский') === 0 ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>
        </label>
        <label class="rm-fld">Метраж дома — <b id="rmAreaV">100 м²</b>
          <input id="rmArea" type="range" min="40" max="250" step="5" value="100">
        </label>
        <label class="rm-fld">Этажность
          <select id="rmFloors"><option value="1">1 этаж</option><option value="2">2 этажа</option><option value="3">3 этажа</option></select>
        </label>
        <label class="rm-fld">Объём строительства
          <select id="rmScope"><option value="contour">Дом в тёплом контуре</option><option value="full">Под ключ (с инженерией и отделкой)</option></select>
        </label>
      </div>
      <label class="rm-chk" style="margin-bottom:6px"><input type="checkbox" id="rmSeas" checked> Учитывать сезонные окна: температурный режим материалов и распутицу (рекомендуем)</label>

      <div class="rm-kpis" id="rmKpis"></div>

      <div class="rm-gantt-scroll"><div class="rm-gantt">
        <div class="rm-g-head"><div></div><div><div class="rm-m-wrap" id="rmMHead"></div><div class="rm-clim" id="rmClim"></div></div></div>
        <div id="rmBars"></div>
      </div></div>
      <div class="rm-legend">
        <span><i style="background:#1099E5"></i>Проектирование</span>
        <span><i style="background:#26B8C4"></i>Поиск подрядчика</span>
        <span><i style="background:#7B61D1"></i>Ипотека</span>
        <span><i style="background:#E6A23C"></i>Подготовка</span>
        <span><i style="background:#2F6FB3"></i>Фундамент</span>
        <span><i style="background:#2FA96B"></i>Тёплый контур</span>
        <span><i style="background:#6BBF8A"></i>Инженерия и отделка</span>
        <span><i style="background:#C4CBD8"></i>Ожидание сезона</span>
      </div>
      <div class="rm-notes" id="rmNotes"></div>
    </div>

    <h2 class="rm-h" id="rmNextH">Что дальше с вашей планировкой?</h2>
    <p class="rm-sub" id="rmNextSub"></p>
    <div class="rm-next" id="rmNextCards"></div>

    <h2 class="rm-h">Что мы делаем для вас на этом пути</h2>
    <p class="rm-sub">Это услуги и шаги платформы (цены и состав — как в блоке ниже) привязанные к вашему графику. Первые два шага с планировкой вы уже сделали.</p>
    <div class="rm-steps" id="rmSteps"></div>

    <div class="rm-lead-form" id="rmConsult">
      <h2>Мы не оставляем вас один на один с этой проблемой</h2>
      <p>Получите бесплатную консультацию: разберём вашу планировку, проверим посадку на участок в вашем регионе, подскажем сроки проектирования, сопровождение подрядчика и варианты ипотеки. Разговор ни к чему не обязывает.</p>
      <form id="rmForm" data-guard novalidate>
        <label class="hp" aria-hidden="true">Сайт<input name="website" tabindex="-1" autocomplete="off"></label>
        <div class="rm-lf-grid">
          <label>Ваше имя<input name="name" required placeholder="Например, Игорь"></label>
          <label>Телефон<input name="phone" type="tel" required placeholder="+7 (___) ___-__-__"></label>
          <label>Город строительства<input name="city" id="rmCity" placeholder="Город"></label>
        </div>
        <label class="rm-chk" style="margin-top:12px;color:#fff"><input type="checkbox" name="agree" checked style="width:auto"> Согласен с <a href="/politika/" target="_blank" style="color:#fff">политикой обработки персональных данных</a></label>
        <div class="rm-lf-foot">
          <button class="btn primary" type="submit">Получить бесплатную консультацию</button>
          <span id="rmFormErr" style="font-size:13px;color:#FFF3CD"></span>
        </div>
        <div class="rm-okmsg" id="rmFormOk" hidden></div>
      </form>
    </div>
  </section>`;

  const $ = (s) => box.querySelector(s);
  const area = $('#rmArea'), areaV = $('#rmAreaV'), region = $('#rmRegion'), floors = $('#rmFloors'), scope = $('#rmScope'), seas = $('#rmSeas');

  const focusSlugs = (focus) => focus === 'design' ? ['eskiznyj-proekt', 'dorabotka-eskiza-arhitektorom', 'raschet-stoimosti-doma']
    : focus === 'contractor' ? ['podbor-stroitelnoj-kompanii', 'raschet-stoimosti-doma', 'dorabotka-eskiza-arhitektorom']
    : ['podbor-stroitelnoj-kompanii', 'dlya-stroitelnyh-kompanij'];

  function render() {
    const zone = region.value, z = ZONES[zone], areaN = +area.value, fl = +floors.value;
    state.zone = zone; state.area = areaN; state.floors = fl;
    areaV.textContent = areaN + ' м²';
    const selOpt = region.options[region.selectedIndex];
    state.regionLabel = selOpt.dataset.label || z.name;

    const r = compute({ zone, area: areaN, floors: fl, scope: scope.value, seasonal: seas.checked });
    const H = r.horizonDays;

    // KPI
    $('#rmKpis').innerHTML = [
      ['Проект готов', r.metrics.projEnd, st(2).t ? '' : ''],
      ['Подрядчик выбран', r.metrics.contractorEnd, 'ипотека до ' + r.metrics.mortgageEnd],
      ['Старт фундамента', r.metrics.fStart, r.fStart > r.prepEnd ? 'сдвиг на ' + r.shiftedWeeks + ' нед. из-за сезона' : 'без потери сезона'],
      ['Тёплый контур', r.metrics.wEnd, scope.value === 'full' ? 'инженерия и отделка до ' + r.metrics.inEnd : 'коробка и кровля'],
    ].map(([s, b, c]) => `<div class="rm-kpi"><small>${esc(s)}</small><b>${esc(b)}</b><span>${esc(c || '')}</span></div>`).join('');

    // шкала месяцев и климат
    $('#rmMHead').innerHTML = r.months.map(m => `<div class="rm-m" style="flex:${m.days}">${esc(m.label)}</div>`).join('');
    $('#rmClim').innerHTML = r.months.map(m => {
      const bg = m.t >= 15 ? '#E5F6EE' : m.t >= 5 ? '#FFF8E5' : m.t >= 0 ? '#FDEEDC' : '#EEF3FA';
      const txt = m.ras ? '<span title="Распутица — мокрые работы ограничены">💧</span> ' + m.t + '°' : m.t + '°';
      return `<div style="flex:${m.days};background:${bg};color:${m.t < 5 || m.ras ? '#A3541A' : '#177245'}" title="${esc(MONTHS_FULL[m.m])} ${m.y}: средняя температура ${m.t} °C${m.ras ? ' · распутица' : ''}${m.mOk ? ' · подходит для кладки' : ''}">${txt}</div>`;
    }).join('');

    // полосы Ганта
    $('#rmBars').innerHTML = r.phases.map(p => {
      const left = Math.max(0, p.start / H * 100), width = Math.min(100 - left, (p.end - p.start) / H * 100);
      const dates = fmtD(new Date(r.base.getFullYear(), r.base.getMonth(), r.base.getDate() + p.start, 12)) + ' – ' + fmtD(new Date(r.base.getFullYear(), r.base.getMonth(), r.base.getDate() + p.end, 12));
      return `<div class="rm-g-row"><div class="rm-g-lab">${esc(p.title)}<small>${dates} · ${r.metrics.wk(p.end - p.start)}</small></div>
        <div class="rm-track"><div class="rm-bar" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%;background:${p.color};${p.muted ? 'color:#4B5565;' : ''}" title="${esc(p.note)}">${width > 11 ? esc(p.short) : ''}</div></div></div>`;
    }).join('');

    $('#rmNotes').innerHTML = r.seasonNotes.map(n => `<div class="rm-note ${n.type === 'ok' ? 'ok' : n.type === 'season' ? 'season' : ''}">${esc(n.text)}</div>`).join('');

    // динамический контент «Что дальше»
    const nowFocus = r.fStart > r.prepEnd ? (r.prepEnd > 35 ? 'contractor' : 'design') : (r.fStart <= 25 ? 'site' : 'contractor');
    $('#rmNextSub').textContent = `Для дома ${areaN} м² в ${fl} эт., регион «${r.zoneName}»: проект готов ориентировочно к ${r.metrics.projEnd}, подрядчик и ипотека — к ${r.metrics.contractorEnd}, фундамент — к ${r.metrics.fStart}, тёплый контур — к ${r.metrics.wEnd}. Мы ведём вас по этим четырём направлениям.`;
    const s3 = st(2), s4 = st(3), s5 = st(4);
    const pProj = (s3.price.find(x => /АКР/i.test(x[0])) || s3.price.find(x => /Эскиз/i.test(x[0])) || ['', ''])[1];
    const pRep = (s4.price.find(x => /Рассылка/i.test(x[0])) || ['', ''])[1];
    const pFull = (s4.price.find(x => /сопровождение/i.test(x[0])) || ['', ''])[1];
    const nextCards = [
      { tag: '1 · Проект и участок', dt: 'Сейчас — до ' + r.metrics.projEnd, h: 'Превращаем план в проработанный проект', p: s3.d + ' Учитываем геологию и рельеф участка, снеговую и ветровую нагрузку вашего региона.', foot: priceRows([['АКР / проверка', pProj]]) },
      { tag: '2 · Подрядчик и смета', dt: 'Параллельно: с ' + fmtShort(new Date(r.base.getTime() + 7 * 864e5)) + ' до ' + r.metrics.contractorEnd, h: 'Находим и сравниваем подрядчиков', p: s4.d, foot: priceRows([['Рассылка и отчёт', pRep], ['Полное сопровождение', pFull]]) },
      { tag: '3 · Ипотека', dt: 'Параллельно: одобрение к ' + r.metrics.mortgageEnd, h: 'Согласовываем ипотеку под стройку', p: 'Помогаем собрать пакет документов для банков, аккредитованных на ИЖС, подобрать программу (семейная, IT, льготная) и синхронизировать сроки с договором подряда.', foot: '<a href="/#calc" target="_blank" style="color:#1099E5;font-weight:600;text-decoration:none">Открыть калькулятор ипотеки →</a>' },
      { tag: '4 · Стройка в сезон', dt: 'Фундамент с ' + r.metrics.fStart, h: 'Строим, когда погода и материалы работают на вас', p: s5.d + (r.fStart > r.prepEnd ? ` До старта сезона (N ${r.shiftedWeeks} нед.) время уходит на проект, выбор компании и подготовку участка.` : ' До подготовленного окна успеваем закрыть договор и смету.').replace('(N ', '('), foot: '' },
    ];
    $('#rmNextCards').innerHTML = nextCards.map(c => `<div class="rm-nc"><small>${esc(c.tag)}</small><div style="margin-top:8px"><span class="rm-dt">${esc(c.dt)}</span></div><h3>${esc(c.h)}</h3><p>${esc(c.p)}</p>${c.foot}</div>`).join('');

    // 5 шагов с её данными, привязанными к датам Ганта
    const datesByStep = [
      { d: 'Уже сделано — у вас есть планировка', done: true },
      { d: 'Проверено в конструкторе (3D, участок)', done: true },
      { d: 'С ' + r.metrics.startToday + ' до ' + r.metrics.projEnd, now: true },
      { d: 'До ' + r.metrics.contractorEnd, now: r.prepEnd <= 35 },
      { d: 'Договор и стройка с ' + r.metrics.fStart, now: false },
    ];
    const order = [2, 3, 4, 0, 1];
    const ordered = order.map(i => ({ s: DATA.steps[i], meta: datesByStep[i], idx: i }));
    $('#rmSteps').innerHTML = ordered.map(({ s, meta, idx }) => s ? `<div class="rm-step" id="rmSt${idx + 1}"><div class="n" style="${meta.done ? 'background:#ECF8F2;color:#177245' : ''}">${meta.done ? '✓' : String(idx + 1).padStart(2, '0')}</div>
      <div><h3>${esc(s.t)}<span class="rm-tag ${meta.done ? 'rm-done' : ''}">${esc(meta.d)}</span></h3><p>${esc(s.d)}</p>${meta.done ? '' : priceRows(s.price)}</div></div>` : '').join('');

    // Перестраиваем карточки существующих услуг под этап дорожной карты
    document.querySelectorAll('.card.svc').forEach(c => {
      const b = c.querySelector('.rm-svc-rec'); if (b) b.remove();
    });
    const targetSlugs = nowFocus === 'site' ? focusSlugs('contractor') : focusSlugs(nowFocus === 'contractor' ? 'contractor' : 'design');
    targetSlugs.forEach((sl, k) => {
      const sv = sBySlug(sl); if (!sv) return;
      const a = Array.from(document.querySelectorAll('.card.svc')).find(x => x.getAttribute('href') === sv.path);
      if (a) {
        const badge = document.createElement('div');
        badge.className = 'rm-svc-rec';
        badge.textContent = k === 0 ? 'Рекомендуем сейчас по вашей карте' : 'Подходит под ваш этап';
        a.insertBefore(badge, a.firstChild);
        a.style.boxShadow = k === 0 ? '0 0 0 2px #1099E5, 0 12px 28px -18px rgba(16,153,229,.45)' : '';
      }
    });
  }

  [area, region, floors, scope, seas].forEach(el => el.addEventListener('input', render));
  render();

  // форма бесплатной консультации → общий контур заявок сайта (/api/lead) + сводка дорожной карты
  const form = $('#rmForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#rmFormErr'), ok = $('#rmFormOk');
    err.textContent = ''; ok.hidden = true;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim(), phone = String(fd.get('phone') || '').trim();
    if (!name || phone.replace(/\D/g, '').length < 10) { err.textContent = 'Укажите имя и телефон'; return; }
    if (!fd.get('agree')) { err.textContent = 'Нужно согласие на обработку данных'; return; }
    const r = compute({ zone: state.zone, area: state.area, floors: state.floors, scope: scope.value, seasonal: seas.checked });
    const btn = form.querySelector('[type=submit]'); btn.disabled = true; const lbl = btn.textContent; btn.textContent = 'Отправляем…';
    try {
      const g = window.DK && DK.guard ? await DK.guard.data(form) : { ft: '', website: '' };
      const brief = [
        'Запрос бесплатной консультации со страницы Услуги (дорожная карта)',
        'Регион: ' + (state.regionLabel || r.zoneName) + ' · дом ' + state.area + ' м² · ' + state.floors + ' эт.',
        'Проект до ' + r.metrics.projEnd + ' · подрядчик до ' + r.metrics.contractorEnd + ' · фундамент с ' + r.metrics.fStart + ' · тёплый контур к ' + r.metrics.wEnd,
      ];
      const res = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: { name, phone, city: String(fd.get('city') || '').trim() || state.regionLabel, note: brief.join(' — ') }, brief, images: { plans: [] }, agree: true, ft: g.ft, website: fd.get('website') || '', mca: g.mca, mcs: g.mcs, captcha: g.captcha }) });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error || 'Не получилось отправить');
      form.reset(); $('#rmFormOk').hidden = false; $('#rmFormOk').textContent = 'Спасибо! Заявка № ' + j.id + ' принята — специалист свяжется с вами по дорожной карте.';
    } catch (er) { err.textContent = er.message || 'Ошибка отправки, попробуйте ещё раз'; }
    btn.disabled = false; btn.textContent = lbl;
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { compute, ZONES, REGIONS };
else { root.RoadmapCompute = compute; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
})(this);
