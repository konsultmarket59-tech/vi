/* Кабинет строительной компании: запросы на расчёт, эскиз и ТЗ, единая форма расчёта. */
(function () {
'use strict';
const DK = window.DK;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rub = (v) => Math.round(+v || 0).toLocaleString('ru-RU') + ' ₽';
const dt = (s) => s ? new Date(s).toLocaleDateString('ru-RU') : '';
const tok = () => { try { return localStorage.getItem('dk-token') || ''; } catch (e) { return ''; } };

async function render(openId, cid) {
  await (DK.Market.ready || Promise.resolve());
  const box = $('#compBody'), u = DK.Market.user();
  if (u && u.staffRole && !cid) {
    let list = [];
    try { list = (await DK.Market.api('/api/company/me')).list || []; } catch (e) { /* список недоступен */ }
    box.innerHTML = `<div class="card" style="max-width:720px"><b>Кабинет строительной компании — просмотр для сотрудника</b>
      <p class="muted">Вы вошли как сотрудник (${esc(u.staffRole)}). Выберите компанию — кабинет откроется так, как его видит компания: профиль с реквизитами, карточки возможностей, обращения к менеджеру, лента для партнёров, запросы на расчёт.</p>
      <div class="row" style="flex-wrap:wrap"><select id="pvCo" style="max-width:360px">${list.map(c => `<option value="${esc(c.id)}">${esc(c.name)} — ${esc(c.city || '')} (${{ pending: 'на проверке', approved: 'одобрена', rejected: 'отклонена' }[c.status] || c.status})</option>`).join('')}</select>
      <button class="btn primary" id="pvGo" ${list.length ? '' : 'disabled'}>Открыть кабинет</button><a class="btn" href="/crm.html">CRM</a></div>
      ${list.length ? '' : '<p class="muted" style="margin:8px 0 0">Компаний пока нет — появятся после регистрации или заявок на подключение.</p>'}</div>`;
    if (list.length) $('#pvGo').onclick = () => render(null, $('#pvCo').value);
    return;
  }
  const staffView = !!(u && u.staffRole);
  if (!u || (u.role !== 'company' && !staffView)) {
    box.innerHTML = `<div class="card" style="max-width:640px"><p>Кабинет для строительных компаний: запросы на расчёт по готовым эскизным проектам, техзадание и единая форма расчёта. Регистрация бесплатная, платите только за горячий лид — 2 % от стоимости домовладения.</p>
      <div class="row"><button class="btn primary" id="cLogin">Войти</button><button class="btn" id="cReg">Зарегистрировать компанию</button></div></div>`;
    $('#cLogin').onclick = () => DK.Market.openCabinet('company');
    $('#cReg').onclick = () => { DK.Market.openCabinet('company'); setTimeout(() => { const b = $('#authTabs [data-t="reg"]'); if (b) b.click(); }, 0); };
    return;
  }
  let d;
  try { d = await DK.Market.api('/api/company/me' + (cid ? '?id=' + encodeURIComponent(cid) : '')); } catch (e) { box.innerHTML = `<p class="err-t">${esc(e.message)}</p>`; return; }
  const c = d.company;
  if (!c) { box.innerHTML = '<p>Карточка компании не найдена — напишите нам.</p>'; return; }
  const st = { pending: 'на проверке — запросы начнут приходить после одобрения', approved: 'проверена — запросы приходят на почту и сюда', rejected: 'отклонена — свяжитесь с нами' }[c.status];
  box.innerHTML = `<div class="card">${staffView ? '<span class="badge" title="Кабинет открыт сотрудником для просмотра">просмотр сотрудника</span> ' : ''}<b>${esc(c.name)}</b>${c.city ? ' · ' + esc(c.city) : ''} · статус: ${esc(st)}<div class="muted">Цена лида: холодный — ${d.grid.cold} %, тёплый — ${d.grid.warm} %, горячий (${Object.values(d.qual).join(', ').toLowerCase()}) — ${d.grid.hot} % от стоимости домовладения.</div></div>
    <details class="card"><summary><b>Профиль: где строите, банки, эскроу</b> <span class="muted">— ${esc((c.cities || c.regions || []).join(', ') || 'города не указаны')}${(c.banks || []).length ? ' · банки: ' + esc(c.banks.join(', ')) : ''}${c.escrow ? ' · эскроу' : ''}</span></summary>
      <form id="cProf" class="q" style="margin-top:10px"><div class="row2" style="margin-top:6px"><label class="fld" style="flex:1">Название компании<input name="cname" value="${esc(c.name || '')}" maxlength="160"></label><label class="fld">ИНН<input name="inn" value="${esc(c.inn || '')}" maxlength="12" placeholder="10 или 12 цифр"></label></div>
      <div class="row2"><label class="fld">Телефон<input name="phone" value="${esc(c.phone || '')}" maxlength="40"></label><label class="fld">Сайт<input name="site" value="${esc(c.site || '')}" maxlength="200" placeholder="https://"></label></div>
      <label class="fld">О компании<textarea name="about" rows="2" maxlength="2000">${esc(c.about || '')}</textarea></label>
      <div class="fld">Города и районы, где строите<div class="chips">${Array.from(new Set(DK.CITIES.concat(c.cities || []))).map(x => `<label><input type="checkbox" name="cw" value="${esc(x)}"${(c.cities || []).includes(x) ? ' checked' : ''}>${esc(x)}</label>`).join('')}</div><input name="more" placeholder="Ещё города через запятую"></div>
      <div class="fld">Аккредитация в банках<div class="chips">${DK.BANKS.map(b => `<label><input type="checkbox" name="bk" value="${esc(b)}"${(c.banks || []).includes(b) ? ' checked' : ''}>${esc(b)}</label>`).join('')}</div></div>
      <label class="chk"><input type="checkbox" name="escrow"${c.escrow ? ' checked' : ''}>Готовы строить по эскроу-счёту</label>
      <div><button class="btn primary">Сохранить профиль</button></div></form></details>
    <h2>Возможности для партнёров</h2>
    <div id="capList" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin-bottom:8px">
      ${[
        { k: 'widget', t: 'Виджет конструктора на ваш сайт', d: 'Кнопка «Спроектируй дом с нами» ведёт в конструктор с вашей меткой — заявки и проекты клиентов попадают вам.' },
        { k: 'viewer', t: '3D-просмотрщик планировок', d: 'Публикуем ваши проекты с прогулкой по дому — виджет встраивается на ваш сайт, как раньше делали для застройщиков.' },
        { k: 'calc', t: 'Калькулятор ипотеки', d: 'Готовый расчёт платежа на вашем сайте с кнопкой «Получить одобрение» — заявка приходит вам.' },
        { k: 'sketch', t: 'Эскизные проекты под ваш бренд', d: 'Разработаем пакет эскизов домов для вашего сайта и каталога: планировки, 3D, эскизный проект PDF.' },
      ].map(x => `<div class="card" style="margin:0"><b>${esc(x.t)}</b><p class="muted" style="margin:8px 0 12px">${esc(x.d)}</p><button class="btn sm" data-ask="${x.k}">Обратиться к менеджеру</button><div class="askForm" hidden style="margin-top:10px"><textarea rows="2" placeholder="Вопрос или пожелание (необязательно)"></textarea><div class="row" style="margin-top:8px"><button class="btn sm primary" data-ask-send="${x.k}">Отправить</button><span class="muted askRes" style="font-size:12.5px"></span></div></div></div>`).join('')}
    </div>
    <div id="askThread"></div>
    <h2>Виджеты для вашего сайта</h2>
    <div class="card" style="margin:0 0 16px" id="wWrap"><p class="muted">Загружаем…</p></div>
    <h2>Полезное для партнёров</h2><div id="compBlog"><p class="muted">Загружаем…</p></div>
    <h2>Запросы на расчёт</h2><div id="compList">${d.requests.length ? d.requests.map(r => `<div class="card" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;cursor:pointer" data-id="${esc(r.id)}">
      <b>№ ${esc(r.id)}</b><span>${dt(r.at)}</span><span>${esc(r.city)}</span><span>${r.area ? Math.round(r.area) + ' м²' : ''}</span><span>${esc((DK.MATS && DK.MATS[r.material]) || ({ any: 'материал не важен' })[r.material] || r.material || '')}</span>
      <span style="flex:1"></span>${r.deal ? '<span class="badge ok">вас выбрали для сделки</span>' : ''}${r.myBid ? `<span class="badge">ваш расчёт ${rub(r.myBid.total)}</span>` : '<span class="badge warn">ждёт расчёта</span>'}</div>`).join('') : '<p class="muted">Запросов пока нет.</p>'}</div><div id="compReq"></div>`;
    const KINDS = { widget: 'Виджет конструктора', viewer: '3D-просмотрщик', calc: 'Калькулятор ипотеки', sketch: 'Эскизные проекты' };
  $$('#capList [data-ask]').forEach(b => b.onclick = () => { const f = b.parentNode.querySelector('.askForm'); f.hidden = !f.hidden; });
  $$('#capList [data-ask-send]').forEach(b => b.onclick = async () => {
    const card = b.closest('.card'), ta = card.querySelector('textarea'), res = card.querySelector('.askRes');
    res.textContent = 'Отправляю…';
    try { await DK.Market.api('/api/company/ask' + (cid ? '?id=' + encodeURIComponent(cid) : ''), { kind: b.dataset.askSend, message: ta.value.trim() }); res.textContent = 'Принято — менеджер свяжется'; res.style.color = '#2FB35A'; ta.value = ''; card.querySelector('.askForm').hidden = true; paintAsks(); }
    catch (er) { res.textContent = er.message; res.style.color = '#C0392B'; }
  });
  const paintAsks = () => {
    const asks = (d.company.asks || []).slice().reverse();
    $('#askThread').innerHTML = asks.length ? `<details class="card" style="margin:0 0 14px"><summary><b>Ваши обращения к менеджеру — ${asks.length}</b> <span class="muted">ответ появится здесь</span></summary><div style="margin-top:10px">${asks.map(a => `<div style="border-top:1px solid var(--line);padding:8px 0"><b>${esc(KINDS[a.kind] || a.kind)}</b> <small class="muted">${dt(a.at)}${a.bxId ? ' · передано в CRM' : ''}</small><div class="muted">${esc(a.message || '—')}</div>${(a.replies || []).map(r => `<div style="margin-top:6px;padding:8px 10px;background:var(--ld-navy-50,#E7F4FD);border-radius:10px"><b>Менеджер:</b> ${esc(r.text)} <small class="muted">${dt(r.at)}</small></div>`).join('')}</div>`).join('')}</div></details>` : '';
  };
  paintAsks();
  (async () => {
    const w = $('#wWrap'); if (!w) return;
    try {
      const r = await DK.Market.api('/api/company/widgets' + (cid ? '?id=' + encodeURIComponent(cid) : ''));
      const base = r.base || location.origin;
      const projSel = r.projects.length ? `<select id="wProj" style="max-width:340px">${r.projects.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select>` : '<span class="muted">У компании пока нет опубликованных проектов — опубликуйте проект в каталоге, затем выберите его здесь.</span>';
      w.innerHTML = `<b>Виджеты для вашего сайта</b>
        <p class="muted" style="margin:6px 0 12px">Скопируйте код и вставьте на свой сайт. Заявки с виджетов приходят с вашей меткой партнёра.</p>
        <div class="fld">3D-планировка и прогулка по дому — проект:${projSel}
          <textarea id="wViewer" rows="3" readonly style="width:100%;font-family:monospace;font-size:12px"></textarea>
          <button class="btn sm" data-copy="wViewer">Скопировать код</button></div>
        <div class="fld" style="margin-top:10px">Калькулятор ипотеки:
          <textarea id="wCalc" rows="3" readonly style="width:100%;font-family:monospace;font-size:12px"></textarea>
          <button class="btn sm" data-copy="wCalc">Скопировать код</button></div>
        <div class="fld" style="margin-top:10px">Кнопка «Спроектируй дом с нами»:
          <textarea id="wBtn" rows="3" readonly style="width:100%;font-family:monospace;font-size:12px"></textarea>
          <button class="btn sm" data-copy="wBtn">Скопировать код</button></div>
        <div class="fld" style="margin-top:10px">Полный конструктор на вашем сайте (с логотипом, без нашей шапки):
          <textarea id="wCtor" rows="3" readonly style="width:100%;font-family:monospace;font-size:12px"></textarea>
          <button class="btn sm" data-copy="wCtor">Скопировать код</button></div>
        <p class="muted" style="margin:10px 0 0;font-size:12.5px">Ваш домен нужно добавить в разрешённые (CRM → Интеграции → «Домены для виджетов»), иначе браузер заблокирует вставку фрейма.</p>`;
      const fill = () => {
        const pid = r.projects.length ? $('#wProj').value : 'ID_ПРОЕКТА';
        $('#wViewer').value = '<iframe src="' + base + '/?embed=1&partner=' + r.partner + '#view=' + pid + '" style="width:100%;aspect-ratio:4/3;border:0;border-radius:16px" loading="lazy" title="Планировка и 3D дома"></iframe>';
        $('#wCalc').value = '<iframe src="' + base + '/?embed=1&partner=' + r.partner + '#calc" style="width:100%;max-width:560px;height:660px;border:0" loading="lazy" title="Калькулятор ипотеки"></iframe>';
        $('#wBtn').value = '<a href="' + base + '/?partner=' + r.partner + '" target="_blank" style="display:inline-block;background:#1099E5;color:#fff;padding:14px 26px;border-radius:999px;font:600 16px system-ui,sans-serif;text-decoration:none">Спроектируй дом с нами — бесплатно</a>';
        $('#wCtor').value = '<iframe src="' + base + '/?embed=constructor&partner=' + r.partner + '#project" style="width:100%;aspect-ratio:4/3;min-height:660px;border:0;border-radius:16px" loading="lazy" title="Конструктор дома"></iframe>';
      };
      fill();
      if (r.projects.length) $('#wProj').onchange = fill;
      $$('#wWrap [data-copy]').forEach(b => b.onclick = async () => {
        try { await navigator.clipboard.writeText($('#' + b.dataset.copy).value); b.textContent = 'Скопировано'; setTimeout(() => b.textContent = 'Скопировать код', 1600); }
        catch (e) { $('#' + b.dataset.copy).select(); document.execCommand && document.execCommand('copy'); }
      });
    } catch (e) { w.innerHTML = '<p class="muted">Виджеты появятся после одобрения компании.</p>'; }
  })();
  (async () => {
    const bx = $('#compBlog');
    try {
      const r = await DK.Market.api('/api/company/blog');
      const vid = (b) => { const u = String(b.url || ''); const m = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/.exec(u); return m ? `<iframe src="https://www.youtube.com/embed/${m[1]}" style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px" allowfullscreen loading="lazy"></iframe>` : (b.file ? `<video src="${esc(b.file)}" controls style="width:100%;border-radius:12px"></video>` : ''); };
      bx.innerHTML = r.items.length ? r.items.map(it => `<details class="card" style="margin:0 0 10px"><summary><b>${esc(it.title)}</b> <small class="muted">${esc(it.date || '')}</small></summary><div style="margin-top:10px;display:grid;gap:10px">${it.lead ? `<p class="muted" style="margin:0">${esc(it.lead)}</p>` : ''}${it.blocks.map(b => b.t === 'video' ? vid(b) : b.t === 'image' ? (b.src ? `<img src="${esc(b.src)}" alt="${esc(b.alt || '')}" style="max-width:100%;border-radius:12px">` : '') : b.t === 'quote' ? `<blockquote style="margin:0;padding:8px 12px;border-left:3px solid #1099E5">${esc(b.text || '')}</blockquote>` : `<div>${b.html || ''}</div>`).join('')}</div></details>`).join('') : '<p class="muted">Материалы для партнёров появятся здесь — разборы, инструкции, видео.</p>';
    } catch (e) { bx.innerHTML = '<p class="muted">Лента для партнёров скоро появится.</p>'; }
  })();
  $$('#compList [data-id]').forEach(el => el.onclick = () => openReq(el.dataset.id));
  $('#cProf').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target, cities = $$('[name=cw]:checked', f).map(i => i.value).concat(f.more.value.split(',').map(x => x.trim()).filter(Boolean));
    try { await DK.Market.api('/api/company/me' + (cid ? '?id=' + encodeURIComponent(cid) : ''), { name: f.cname.value, inn: f.inn.value, phone: f.phone.value, site: f.site.value, about: f.about.value, cities, banks: $$('[name=bk]:checked', f).map(i => i.value), escrow: f.escrow.checked }); DK.toast('Профиль сохранён'); render(); } catch (er) { DK.toast(er.message); }
  };
  if (openId) openReq(openId);
}
async function openReq(id) {
  const r = await DK.Market.api('/api/company/lead/' + encodeURIComponent(id)), box = $('#compReq'), b = r.myBid || { rows: {} };
  box.innerHTML = `<div class="card"><h2 style="margin-top:0">Запрос № ${esc(r.id)} — ${esc(r.city)}${r.area ? ', ' + Math.round(r.area) + ' м²' : ''}</h2>
    <div class="muted">Участок: ${esc(r.plot)} · уклон: ${esc(r.slope)} · срок: ${esc(r.term)} · класс: ${esc(r.cls)}${r.range ? ` · предварительная оценка ${r.range[0]}–${r.range[1]} млн ₽` : ''}</div>
    ${r.deal ? '<p class="card" style="background:#E6F6EB"><b>Клиент готов к сделке с вашей компанией.</b> Менеджер «Да, дому 3D» свяжется с вами, чтобы согласовать встречу.</p>' : ''}
    ${r.contacts ? `<p><b>Контакты клиента:</b> ${esc(r.contacts.name)}, ${esc(r.contacts.phone)}</p>` : '<p class="muted">Контакты клиента откроются, когда клиент выберет вашу компанию.</p>'}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0">${r.files.map(f => `<img data-src="/api/company/lead/${encodeURIComponent(r.id)}/file/${encodeURIComponent(f)}" alt="${esc(f)}" style="height:140px;border:1px solid #D9DEE8;border-radius:8px;background:#fff">`).join('')}</div>
    ${r.project ? `<p><a class="btn" href="/?company=${encodeURIComponent(r.id)}" target="_blank">Открыть эскиз в конструкторе — размеры, 3D, рулетка</a></p>` : ''}
    <div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><div><h3>Описание</h3><ul>${r.brief.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div><div><h3>Техзадание</h3><ul>${(r.tz.length ? r.tz : ['Уточняется после созвона с клиентом']).map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></div>
    <h3>Ваш расчёт — единая форма</h3><form id="bidF"><table class="tbl" style="width:100%;max-width:640px">${Object.entries(r.rows).map(([k, n]) => `<tr><td>${esc(n)}</td><td><input name="${k}" type="number" min="0" step="1000" value="${b.rows[k] || ''}" style="width:160px;text-align:right"> ₽</td></tr>`).join('')}
      <tr><td><b>Итого</b></td><td><b id="bidSum">${rub(b.total)}</b></td></tr><tr><td>Срок строительства, мес.</td><td><input name="term" type="number" min="0" step="0.5" value="${b.term || ''}" style="width:100px"></td></tr></table>
      <label class="fld" style="max-width:640px">Комментарий: что входит, что нет, условия оплаты<textarea name="comment" rows="3">${esc(b.comment || '')}</textarea></label>
      <button class="btn primary" type="submit">${r.myBid ? 'Обновить расчёт' : 'Отправить расчёт'}</button> <span class="muted">${r.myBid ? 'Отправлено ' + dt(r.myBid.at) : ''}</span></form></div>`;
  $$('#compReq img[data-src]').forEach(async (img) => { try { const x = await fetch(img.dataset.src, { headers: { Authorization: 'Bearer ' + tok() } }); const bl = await x.blob(); img.src = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(bl); }); img.onclick = () => window.open(img.src, '_blank'); } catch (e) { /* нет */ } });
  const f = $('#bidF'), keys = Object.keys(r.rows);
  const sum = () => keys.reduce((s, k) => s + (+f[k].value || 0), 0);
  keys.forEach(k => f[k].oninput = () => { $('#bidSum').textContent = rub(sum()); });
  f.onsubmit = async (e) => {
    e.preventDefault(); const rows = {}; keys.forEach(k => rows[k] = +f[k].value || 0);
    if (!sum()) return DK.toast('Заполните расчёт');
    try { await DK.Market.api(`/api/company/lead/${encodeURIComponent(r.id)}/bid`, { rows, term: +f.term.value || 0, comment: f.comment.value }); DK.toast('Расчёт отправлен'); render(r.id); }
    catch (er) { DK.toast(er.message); }
  };
  box.scrollIntoView({ behavior: 'smooth' });
}
DK.Company = { render };
})();
