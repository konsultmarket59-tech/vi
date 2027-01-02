/* Ориентировочный график пути к дому (диаграмма Ганта) + ставки АКР по регионам.
   Требования к подаче: ориентировочный график (пример расчёта), без обещаний дат новоселья;
   сезонные окна вместо «мы переносим»; ставка АКР — региональная из js/akrates.js. */
(function (root) {
'use strict';
const A = (typeof module !== 'undefined' && module.exports) ? require('./akrates.js') : (root.AKRATES || { ZONES: {}, GROUPS: [], LIST: [] });
const ZONES = A.ZONES;
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const DAY = 864e5;
const addD = (t, n) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n, 12);
const fmtD = (t) => String(t.getDate()).padStart(2, '0') + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getFullYear()).slice(2);
const fmtShort = (t) => t.getDate() + ' ' + MONTHS_SHORT[t.getMonth()];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rub = (v) => Math.round(v).toLocaleString('ru-RU') + ' ₽';

function mInfo(y, m, z) {
  const t = z.t[m], ras = z.rasput.includes(m);
  return { y, m, t, ras, fOk: t >= 0 && !ras, mOk: t >= 5 && !ras, label: MONTHS_SHORT[m] + ' ' + String(y).slice(2) };
}
function spanOk(s, e, pred) {
  let cur = new Date(s.getFullYear(), s.getMonth(), 1, 12);
  const end = new Date(e.getTime() - 1);
  while (cur.getTime() <= end.getTime()) {
    const nx = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12);
    if (cur.getTime() < e && nx.getTime() > s) if (!pred(cur.getFullYear(), cur.getMonth())) return false;
    cur = nx;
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
  const akrRate = +opts.akrRate || 1020;
  const akrCost = Math.round(akrRate * area);

  const projDays = Math.round(21 + area * 0.16 + (floors - 1) * 6);
  const contractorDays = Math.round(21 + (area > 150 ? 7 : 0));
  const mortgageDays = 14;
  const prepDays = 14;
  const contractorStart = Math.round(projDays * 0.3), contractorEnd = contractorStart + contractorDays;
  const mortgageStart = Math.round(projDays * 0.4), mortgageEnd = mortgageStart + mortgageDays;
  const projEnd = projDays;
  const prepEnd = Math.max(projEnd, contractorEnd, mortgageEnd) + prepDays;

  const fdDays = 28 + Math.round(area / 25);
  const warmDays = Math.round(area * (floors > 1 ? 0.8 : 0.85)) + 21;
  const inDays = scope === 'full' ? Math.round(area * 0.85) + 35 : 0;

  const findWindow = (fromDay, days, pred) => {
    if (!seasonal) return fromDay;
    for (let s = fromDay; s <= fromDay + 540; s++) {
      if (spanOk(addD(base, s), addD(base, s + days), (y, m) => pred(mInfo(y, m, z)))) return s;
    }
    return fromDay;
  };
  const fStart = findWindow(prepEnd, fdDays, (i) => i.fOk), fEnd = fStart + fdDays;
  const wStart = findWindow(fEnd, warmDays, (i) => i.mOk), wEnd = wStart + warmDays;
  const inStart = wEnd, inEnd = wEnd + inDays;

  const months = [];
  let cur = new Date(base.getFullYear(), base.getMonth(), 1, 12);
  const horizonEnd = Math.max(wEnd, inDays ? inEnd : wEnd) + 10;
  while (cur.getTime() < addD(base, horizonEnd).getTime()) {
    const nx = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12);
    const info = mInfo(cur.getFullYear(), cur.getMonth(), z);
    info.sDay = Math.max(0, Math.round((cur.getTime() - base.getTime()) / DAY));
    info.eDay = Math.max(info.sDay, Math.min(horizonEnd, Math.round((nx.getTime() - base.getTime()) / DAY)));
    info.days = Math.max(1, info.eDay - info.sDay);
    months.push(info);
    cur = nx;
  }

  const phases = [
    { key: 'proj', title: 'Проект и участок', short: 'Прораб. проект (АКР, посадка)', start: 0, end: projEnd, color: '#1099E5', note: 'Учёт участка, нагрузок региона и конструктива' },
    { key: 'contractor', title: 'Поиск подрядчика', short: 'Поиск и сравнение компаний', start: contractorStart, end: contractorEnd, color: '#26B8C4', note: 'Поиск и предварительная проверка сведений компаний параллельно с проектом' },
    { key: 'mortgage', title: 'Ипотека', short: 'Документы для банка', start: mortgageStart, end: mortgageEnd, color: '#7B61D1', note: 'Сбор документов параллельно; решение принимает банк' },
    { key: 'prep', title: 'Договор и площадка', short: 'Договор, смета, площадка', start: prepEnd - prepDays, end: prepEnd, color: '#E6A23C', note: 'Расчёт подрядчика, договор и подготовка стройплощадки' },
  ];
  if (fStart > prepEnd) phases.push({ key: 'wait', title: 'Сезонное окно', short: 'Расчётное сезонное окно', start: prepEnd, end: fStart, color: '#C4CBD8', muted: true, note: 'Расчётное окно условий для нулевого цикла' });
  phases.push({ key: 'found', title: 'Нулевой цикл', short: 'Нулевой цикл (фундамент)', start: fStart, end: fEnd, color: '#2F6FB3', note: 'Ориентировочный срок нулевого цикла с набором прочности бетона' });
  if (wStart > fEnd) phases.push({ key: 'waitw', title: 'Окно для кладки', short: 'Сезонное окно для кладки', start: fEnd, end: wStart, color: '#C4CBD8', muted: true, note: 'Кладка и мокрые работы — при температуре от +5 °C' });
  phases.push({ key: 'warm', title: 'Тёплый контур', short: 'Коробка и тёплый контур', start: wStart, end: wEnd, color: '#2FA96B', note: 'Строительство начинается после договора и готовности площадки' });
  if (inDays) phases.push({ key: 'in', title: 'Инженерия и отделка', short: 'Инженерия и отделка', start: inStart, end: inEnd, color: '#6BBF8A', note: 'Внутренние работы внутри закрытого контура' });

  const wk = (d) => Math.max(1, Math.round(d / 7)) + ' нед.';
  const seasonNotes = [];
  if (fStart > prepEnd) seasonNotes.push({ type: 'season', text: `При готовности документов ориентировочно к ${fmtD(addD(base, prepEnd))} в расчёте предусмотрено возможное сезонное окно: нулевой цикл ориентировочно с ${fmtD(addD(base, fStart))} (расчётный сезонный резерв: ${wk(fStart - prepEnd)}).` });
  else seasonNotes.push({ type: 'ok', text: `По расчёту нулевой цикл можно начинать ориентировочно с ${fmtD(addD(base, fStart))} — окно условий для работ с грунтом и бетоном подходит (пример расчёта).` });
  if (wStart > fEnd) seasonNotes.push({ type: 'season', text: `Для кладки и наружных работ (нужна температура от +5 °C) в расчёте предусмотрено сезонное окно с ${fmtD(addD(base, wStart))}.` });
  if (!seasonal) seasonNotes.push({ type: 'warn', text: 'Сезонность отключена: часть работ может попасть на холод или распутицу — фактическая длительность у подрядчика может быть дольше.' });
  if (z.rasput.includes(base.getMonth())) seasonNotes.push({ type: 'now', text: `Сейчас в регионе сезон распутицы (${MONTHS_FULL[base.getMonth()]}): подходящее время для эскиза, проектирования и подготовки документов для ипотеки.` });
  else if (z.t[base.getMonth()] < 3) seasonNotes.push({ type: 'now', text: `Сейчас в регионе холодное время (${MONTHS_FULL[base.getMonth()]}). Зимой можно сделать проект и запросить условия подрядчиков и уточнить срок их действия.` });

  return {
    base, horizonDays: Math.max(...phases.map(p => p.end)) + 14, months, phases, seasonNotes, z,
    projEnd, contractorEnd, mortgageEnd, prepEnd, fStart, fEnd, wStart, wEnd, inStart, inEnd, area, floors, scope,
    akrRate, akrCost, shiftedWeeks: Math.round(Math.max(0, fStart - prepEnd) / 7),
    metrics: {
      projEnd: fmtD(addD(base, projEnd)), contractorEnd: fmtD(addD(base, contractorEnd)), mortgageEnd: fmtD(addD(base, mortgageEnd)),
      fStart: fmtD(addD(base, fStart)), wEnd: fmtD(addD(base, wEnd)), inEnd: inDays ? fmtD(addD(base, inEnd)) : null, wk,
    },
  };
}

const regOptions = () => A.GROUPS.map(g => `<optgroup label="${esc(g.grp)}">${g.items.map(it => `<option value="${esc(it.n)}" data-z="${esc(it.z)}" data-rate="${it.rate}" ${it.n === 'Пермский край' ? ' selected' : ''}>${esc(it.n)}</option>`).join('')}</optgroup>`).join('');
function findReg(name) { return A.LIST.find(r => r.n === name) || A.LIST.find(r => r.n.indexOf(String(name || '').split(' ')[0]) === 0) || A.LIST.find(r => r.n === 'Пермский край'); }

function init() {
  // Блок ставки АКР на главной (не зависит от калькулятора)
  document.querySelectorAll('.js-home-akr').forEach(boxEl => {
    const sel = boxEl.querySelector('.js-home-akr-region');
    if (!sel) return;
    sel.innerHTML = regOptions();
    const upd = () => {
      const o = sel.options[sel.selectedIndex], rate = +o.dataset.rate || 1020;
      const m2 = +boxEl.dataset.m2 || 100;
      const rEl = boxEl.querySelector('.js-home-akr-rate'), cEl = boxEl.querySelector('.js-home-akr-cost');
      if (rEl) rEl.textContent = rub(rate) + '/м²';
      if (cEl) cEl.textContent = rub(rate * m2);
    };
    sel.addEventListener('change', upd);
    upd();
  });

  const box = document.getElementById('rmRoot');
  if (!box) return;

  box.innerHTML = `
  <style>
    .rm-calc-card{background:#fff;border-radius:18px;padding:24px;box-shadow:0 2px 6px rgba(16,24,40,.05),0 16px 36px -20px rgba(16,24,40,.15);margin:14px 0 28px}
    .rm-ctrl{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:14px}
    .rm-fld{display:flex;flex-direction:column;gap:6px;font-size:13px;color:#5B6272}
    .rm-fld select,.rm-fld input{font:500 15px 'Segoe UI',system-ui,sans-serif;padding:10px 12px;border:1px solid #D8DEE8;border-radius:10px;background:#fff;color:#101828;width:100%;box-sizing:border-box}
    .rm-fld b{color:#101828;font-size:16px}
    .rm-chk{display:flex;align-items:center;gap:8px;font-size:14px;color:#3B4150;cursor:pointer}
    .rm-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:18px 0 22px}
    .rm-kpi{background:#F5F9FE;border-radius:14px;padding:14px}
    .rm-kpi small{display:block;color:#5B6272;font-size:12px;margin-bottom:4px;min-height:28px}
    .rm-kpi b{font-size:18px;color:#101828;display:block}
    .rm-kpi span{font-size:11px;color:#7A8193;display:block;margin-top:3px}
    .rm-gantt-scroll{overflow-x:auto;padding-bottom:6px}
    .rm-gantt{min-width:760px}
    .rm-g-row{display:grid;grid-template-columns:210px 1fr;align-items:center;gap:10px;padding:5px 0}
    .rm-g-lab{font-size:13.5px;font-weight:600;color:#101828;line-height:1.3}
    .rm-g-lab small{display:block;font-weight:400;color:#5B6272;font-size:12px}
    .rm-g-head{display:grid;grid-template-columns:210px 1fr;gap:10px;align-items:stretch}
    .rm-m-wrap{display:flex}.rm-m{text-align:center;font-size:11px;color:#5B6272;border-left:1px solid #EDF0F5;padding:3px 0;box-sizing:border-box}
    .rm-clim{display:flex;border-bottom:2px solid #E4E8EF;margin-bottom:6px}
    .rm-clim div{box-sizing:border-box;font-size:10.5px;text-align:center;padding:4px 2px;border-left:1px solid rgba(255,255,255,.7);line-height:1.25}
    .rm-track{position:relative;height:34px;background:#F7F9FC;border-radius:8px}
    .rm-bar{position:absolute;top:4px;height:26px;border-radius:8px;color:#fff;font:600 11.5px 'Segoe UI',sans-serif;display:flex;align-items:center;padding:0 8px;white-space:nowrap;overflow:hidden;box-sizing:border-box}
    .rm-legend{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:#5B6272;margin:14px 0 0}
    .rm-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}
    .rm-notes{display:grid;gap:8px;margin:14px 0 0}
    .rm-note{padding:11px 14px;border-radius:12px;font-size:14px;line-height:1.5;background:#F5F6F8;color:#101828}
    .rm-note.ok{background:#ECF8F2}.rm-note.season{background:#FFF6E8}
    .rm-akr-box{margin-top:16px;background:#EEF6FE;border-radius:14px;padding:18px 20px;display:flex;flex-wrap:wrap;gap:18px;align-items:center;justify-content:space-between}
    .rm-akr-box b{font-size:22px;color:#1099E5}
    .rm-akr-box small{display:block;font-size:12.5px;color:#3B4150;max-width:640px;line-height:1.5;margin-top:4px}
    .us-sec{margin:38px 0 8px}
    .us-sec h2{font-size:clamp(23px,2.4vw,31px);margin:0 0 12px;line-height:1.22}
    .us-sec h3{font-size:19px;margin:0 0 6px}
    .us-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:14px}
    .us-card{background:#fff;border-radius:16px;padding:22px;box-shadow:0 1px 2px rgba(16,24,40,.05),0 12px 28px -20px rgba(16,24,40,.14);position:relative}
    .us-card ul{margin:8px 0 0;padding-left:18px;font-size:14.5px;line-height:1.65;color:#3B4150}
    .us-card p{font-size:14.5px;line-height:1.65;color:#3B4150;margin:8px 0}
    .us-card .price{font-weight:700;color:#1099E5;font-size:17px;margin-top:8px;display:block}
    .us-badge{display:inline-block;background:#1099E5;color:#fff;font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:99px;margin-bottom:8px}
    .us-steps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:14px}
    .us-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:14px}
    .us-note-box{background:#F5F6F8;border-radius:14px;padding:16px 20px;margin-top:14px;font-size:14px;line-height:1.6;color:#3B4150}
    .fin-cta{background:linear-gradient(135deg,#1099E5,#0C7EC6);color:#fff;border-radius:24px;padding:36px;margin-top:38px}
    .fin-cta h2{color:#fff;margin:0 0 10px;font-size:clamp(25px,2.8vw,36px)}
    .fin-cta p{color:rgba(255,255,255,.92);margin:0 0 18px;line-height:1.6}
    .fin-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .fin-cta label{font-size:13px;color:#fff;display:block}
    .fin-cta input,.fin-cta select,.fin-cta textarea{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:0;font-size:15px;margin-top:6px;font-family:inherit}
    .fin-foot{margin-top:16px;display:flex;flex-wrap:wrap;gap:16px;align-items:center}
    .fin-cta .btn{border-radius:128px!important;padding:15px 28px;border:0;font-weight:600;font-size:15px;cursor:pointer}
    .fin-small{font-size:13px;color:rgba(255,255,255,.88)}
    .fin-ok{background:#fff;color:#177245;border-radius:12px;padding:14px 18px;margin-top:14px;font-weight:600}
    .hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;overflow:hidden}
    .warn-flag{color:#A3541A;font-size:12.5px;display:block;margin-top:6px}
    @media (max-width:980px){.rm-ctrl{grid-template-columns:1fr 1fr}.rm-kpis{grid-template-columns:repeat(3,1fr)}.us-grid,.us-steps,.us-cols{grid-template-columns:1fr}}
    @media (max-width:640px){.rm-ctrl,.rm-kpis,.fin-grid{grid-template-columns:1fr}.rm-g-row{grid-template-columns:145px 1fr}.rm-g-head{grid-template-columns:145px 1fr}}
  </style>

  <div class="rm-calc-card">
    <div class="rm-ctrl">
      <label class="rm-fld">Регион строительства<select id="rmRegion">${regOptions()}</select></label>
      <label class="rm-fld">Метраж дома — <b id="rmAreaV">100 м²</b><input id="rmArea" type="range" min="40" max="250" step="5" value="100"></label>
      <label class="rm-fld">Этажность<select id="rmFloors"><option value="1">1 этаж</option><option value="2">2 этажа</option><option value="3">3 этажа</option></select></label>
      <label class="rm-fld">Объём строительства<select id="rmScope"><option value="contour">Дом в тёплом контуре</option><option value="full">Под ключ (с инженерией и отделкой)</option></select></label>
    </div>
    <label class="rm-chk" style="margin-bottom:6px"><input type="checkbox" id="rmSeas" checked> Учитывать сезонные окна (температурный режим материалов и распутицу)</label>
    <div class="rm-kpis" id="rmKpis"></div>
    <div class="rm-gantt-scroll"><div class="rm-gantt">
      <div class="rm-g-head"><div></div><div><div class="rm-m-wrap" id="rmMHead"></div><div class="rm-clim" id="rmClim"></div></div></div>
      <div id="rmBars"></div>
    </div></div>
    <div class="rm-legend">
      <span><i style="background:#1099E5"></i>Проект</span><span><i style="background:#26B8C4"></i>Поиск подрядчика</span><span><i style="background:#7B61D1"></i>Ипотека</span>
      <span><i style="background:#E6A23C"></i>Подготовка</span><span><i style="background:#2F6FB3"></i>Нулевой цикл</span><span><i style="background:#2FA96B"></i>Тёплый контур</span><span><i style="background:#6BBF8A"></i>Инженерия и отделка</span><span><i style="background:#C4CBD8"></i>Сезонное окно</span>
    </div>
    <div class="rm-notes" id="rmNotes"></div>
    <div class="rm-akr-box" id="rmAkrBox">
      <div><span style="font-size:13px;color:#3B4150">Ставка АКР в выбранном регионе</span><div><b id="rmAkrRate">—</b> <span style="font-size:13px;color:#3B4150" id="rmAkrRng"></span></div><small id="rmAkrCost"></small></div>
      <a class="btn primary" href="#finConsult">Получить расчёт АКР по моему проекту</a>
    </div>
  </div>`;

  const $ = (s) => box.querySelector(s);
  const area = $('#rmArea'), areaV = $('#rmAreaV'), region = $('#rmRegion'), floors = $('#rmFloors'), scope = $('#rmScope'), seas = $('#rmSeas');
  const finRegion = document.getElementById('finRegion');
  const stageSel = document.getElementById('finStage');
  if (finRegion) { finRegion.innerHTML = regOptions(); finRegion.value = 'Пермский край'; }

  const syncSpans = (reg, rate) => {
    document.querySelectorAll('.js-akr-rate').forEach(el => { el.textContent = reg ? rub(rate) + '/м² (' + reg.n + ')' : rub(rate) + '/м²'; });
    document.querySelectorAll('.js-akr-rate-plain').forEach(el => { el.textContent = rub(rate); });
  };

  const render = () => {
    const reg = findReg(region.value), zKey = reg ? reg.z : 'ural', zone = ZONES[zKey] || ZONES.ural;
    const areaN = +area.value, fl = +floors.value, rate = reg ? reg.rate : 1020;
    areaV.textContent = areaN + ' м²';
    const r = compute({ zone: zKey, area: areaN, floors: fl, scope: scope.value, seasonal: seas.checked, akrRate: rate });
    if (finRegion) finRegion.value = reg.n;

    $('#rmKpis').innerHTML = [
      ['Ориентировочный срок проекта', r.metrics.projEnd, 'пример расчёта'],
      ['Предложения подрядчиков', 'к ' + r.metrics.contractorEnd, 'ипотека (банк) ≈ ' + r.metrics.mortgageEnd],
      ['Ориентировочное начало нулевого цикла', r.metrics.fStart, r.shiftedWeeks ? 'сезонный резерв: ' + r.shiftedWeeks + ' нед.' : 'пример расчёта'],
      ['Ориентировочный тёплый контур', r.metrics.wEnd, 'не дата новоселья'],
      [scope.value === 'full' ? 'Полный цикл (пример)' : 'Сезонный режим', scope.value === 'full' ? r.metrics.inEnd : (r.z.name), 'пример расчёта'],
    ].map(([s, b, c]) => `<div class="rm-kpi"><small>${esc(s)}</small><b>${esc(b)}</b><span>${esc(c)}</span></div>`).join('');

    $('#rmMHead').innerHTML = r.months.map(m => `<div class="rm-m" style="flex:${m.days}">${esc(m.label)}</div>`).join('');
    $('#rmClim').innerHTML = r.months.map(m => {
      const bg = m.t >= 15 ? '#E5F6EE' : m.t >= 5 ? '#FFF8E5' : m.t >= 0 ? '#FDEEDC' : '#EEF3FA';
      return `<div style="flex:${m.days};background:${bg};color:${m.t < 5 || m.ras ? '#A3541A' : '#177245'}" title="${esc(MONTHS_FULL[m.m])} ${m.y}: ${m.t} °C${m.ras ? ' · распутица' : ''}">${m.ras ? '💧 ' : ''}${m.t}°</div>`;
    }).join('');

    const H = r.horizonDays;
    $('#rmBars').innerHTML = r.phases.map(p => {
      const left = Math.max(0, p.start / H * 100), width = Math.min(100 - left, (p.end - p.start) / H * 100);
      const d0 = new Date(r.base.getFullYear(), r.base.getMonth(), r.base.getDate() + p.start, 12), d1 = new Date(r.base.getFullYear(), r.base.getMonth(), r.base.getDate() + p.end, 12);
      return `<div class="rm-g-row"><div class="rm-g-lab">${esc(p.title)}<small>≈ ${fmtD(d0)} – ${fmtD(d1)} · ${r.metrics.wk(p.end - p.start)}</small></div>
        <div class="rm-track"><div class="rm-bar" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%;background:${p.color};${p.muted ? 'color:#4B5565;' : ''}" title="${esc(p.note)}">${width > 10 ? esc(p.short) : ''}</div></div></div>`;
    }).join('');

    $('#rmNotes').innerHTML = r.seasonNotes.map(n => `<div class="rm-note ${n.type === 'ok' ? 'ok' : n.type === 'season' ? 'season' : ''}">${esc(n.text)}</div>`).join('');

    $('#rmAkrRate').textContent = rub(rate) + '/м²';
    const rng = reg ? reg.rng : ''; $('#rmAkrRng').textContent = rng.indexOf('–') >= 0 ? '(диапазон в открытых прайсах: ' + rng + ')' : '(' + rng + ')';
    const flagTxt = reg && reg.flag === 2 ? '<span class="warn-flag">Пометка по исследованию: ставка получена по единичному или специализированному предложению — точный состав и минимальную сумму заказа обязательно подтверждаем до старта.</span>' : '';
    $('#rmAkrCost').innerHTML = `Ориентир на дом ${areaN} м²: <b style="font-size:18px;color:#101828">${rub(r.akrCost)}</b> (ставка × площадь). Стоимость зависит от сложности и исходных данных; точный объём работ фиксируется до начала проектирования.${flagTxt}`;
    syncSpans(reg, rate);

    // подсветка ближайшего этапа в списке «Дорожная карта: Этап 1–6»
    const stageIdx = (r.fStart - r.prepEnd > 21) ? 3 : 1; // при длинном сезонном резерве активнее идёт поиск компаний, иначе проект
    for (let i = 1; i <= 6; i++) {
      const el = document.getElementById('etap-' + i); if (!el) continue;
      const old = el.querySelector('.us-stage-tag'); if (old) old.remove();
      el.style.boxShadow = i === stageIdx ? '0 0 0 2px #1099E5, 0 14px 30px -20px rgba(16,153,229,.4)' : '';
      if (i === stageIdx) { const tag = document.createElement('span'); tag.className = 'us-badge us-stage-tag'; tag.textContent = 'Рекомендуемое направление сейчас по вашей карте'; el.insertBefore(tag, el.firstChild); }
    }
  };

  [area, region, floors, scope, seas].forEach(el => el.addEventListener('input', render));
  if (finRegion) finRegion.addEventListener('change', () => { region.value = finRegion.value; render(); });
  render();

  // Финальная форма консультации по спеку
  const form = document.getElementById('finForm');
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('finErr'), ok = document.getElementById('finOk');
    err.textContent = ''; ok.hidden = true;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim(), phone = String(fd.get('phone') || '').trim();
    if (!name || phone.replace(/\D/g, '').length < 10) { err.textContent = 'Укажите имя и телефон'; return; }
    if (!fd.get('agree')) { err.textContent = 'Нужно согласие с политикой'; return; }
    const btn = form.querySelector('[type=submit]'); btn.disabled = true; const lbl = btn.textContent; btn.textContent = 'Отправляем…';
    try {
      const g = window.DK && DK.guard ? await DK.guard.data(form) : { ft: '', website: '' };
      const reg = findReg(String(fd.get('region') || '')) || findReg('Пермский край');
      const stage = String(fd.get('stage') || '');
      const comment = String(fd.get('comment') || '').trim();
      const brief = [
        'Бесплатная консультация (страница Услуги): этап — ' + stage,
        'Регион: ' + reg.n + ' · ставка АКР по региону ' + rub(reg.rate) + '/м²',
        comment ? 'Комментарий: ' + comment : '',
      ].filter(Boolean);
      const res = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: { name, phone, city: reg.n, note: comment }, brief, stage, images: { plans: [] }, agree: true, ft: g.ft, website: fd.get('website') || '', mca: g.mca, mcs: g.mcs, captcha: g.captcha }) });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error || 'Ошибка отправки');
      ok.hidden = false; ok.textContent = 'Спасибо! Заявка № ' + j.id + ' принята — менеджер свяжется для бесплатной консультации.';
      form.querySelectorAll('input[type="text"],input[type="tel"],textarea').forEach(i => i.value = '');
    } catch (er) { err.textContent = er.message || 'Ошибка отправки'; }
    btn.disabled = false; btn.textContent = lbl;
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { compute };
else {
  root.RoadmapCompute = compute;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}
})(this);
