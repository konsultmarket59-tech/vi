/* Диспетчер интеграций форм «как в Тильде»: заявки сайта дублируются в подключённые сервисы.
   Получатели: Email, Telegram, VK, MAX (через webhook-шлюз), UniSender, Bitrix24 CRM, произвольный Webhook.
   Код онлайн-консультанта (например, из Битрикс24) — в настройке chat.code, вставляется перед </body>.
   Все токены хранятся только на сервере (DATA/integrations.json) и не отдаются в браузер (только замаскированные). */
'use strict';
const fs = require('fs'), path = require('path'), https = require('https');

module.exports = function integrations(ctx) {
  const { DATA, readJSON, writeJSON, mail, tg, TG_OWNER, ADMIN_EMAIL, PUBLIC_URL } = ctx;
  const FILE = path.join(DATA, 'integrations.json');
  const LOGF = path.join(DATA, 'integrations-log.json');

  const defaults = () => ({
    chat: { code: '' },
    email: { enabled: false, to: '', on: { lead: true, register: true, request: true, arch: true, partner: true } },
    telegram: { enabled: true, chat: '', on: { lead: true, register: true, request: true, arch: true, partner: true } }, // chat пусто — TG_OWNER
    vk: { enabled: false, token: '', peer: '', on: { lead: true, register: true, request: true, arch: true, partner: true } },
    max: { enabled: false, url: '', on: { lead: true, register: true, request: true, arch: true, partner: true } },
    unisender: { enabled: false, apiKey: '', listId: '', on: { lead: true, register: true, request: true, arch: true, partner: true } },
    bitrix24: { enabled: false, domain: '', userId: '', token: '', on: { lead: true, register: true, request: true, arch: true, partner: true } },
    webhook: { enabled: false, url: '', secret: '', on: { lead: true, register: true, request: true, arch: true, partner: true } },
  });
  const get = () => Object.assign(defaults(), readJSON(FILE, {}));
  const set = (v) => { writeJSON(FILE, v); return v; };

  const log = (rec) => { let a = readJSON(LOGF, []); a.unshift(Object.assign({ at: new Date().toISOString() }, rec)); writeJSON(LOGF, a.slice(0, 200)); };

  /* --- http helpers (без зависимостей) --- */
  const req = (opt, payload) => new Promise((resolve) => {
    const r = https.request(opt, (res) => { let b = ''; res.on('data', c => b += c); res.on('end', () => resolve({ status: res.statusCode, body: b })); });
    r.on('error', (e) => resolve({ status: 0, error: String(e && e.message || e) }));
    r.setTimeout(8000, () => { r.destroy(); resolve({ status: 0, error: 'timeout' }); });
    if (payload) r.end(payload); else r.end();
  });
  const postJSON = (host, p, obj, headers) => req(Object.assign({ host, path: p, method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(JSON.stringify(obj)) }, headers || {}) }, {}), JSON.stringify(obj));
  const getURL = (host, p) => req({ host, path: p, method: 'GET' });

  /* --- текст заявки для мессенджеров --- */
  function textOf(event, d) {
    const url = PUBLIC_URL || '';
    if (event === 'lead') return `🏠 Заявка ${d.id}\n${d.name}, ${d.phone}${d.time ? ' (' + d.time + ')' : ''}\n${d.city || ''}\n${(d.brief || []).join('\n')}${d.comment ? '\nПожелания: ' + d.comment : ''}${url ? '\n' + url + '/crm.html#' + d.id : ''}`;
    if (event === 'register') return `📝 Регистрация исполнителя\n${d.name} (${d.city}), ${d.phone}${d.email ? ', ' + d.email : ''}${d.inn ? '\nИНН ' + d.inn : ''}`;
    if (event === 'ask') return `💬 Обращение к менеджеру: ${d.title || d.kind || ''}
${d.name}${d.city ? ' (' + d.city + ')' : ''}, ${d.phone}${d.email ? ', ' + d.email : ''}
${d.comment || ''}`;
    if (event === 'askreply') return `↩️ Ответ менеджера для «${d.name}»
${d.comment || ''}
Откройте кабинет компании: ${(PUBLIC_URL || '')}/#company`;
    if (event === 'partner') return `🤝 Заявка на подключение к каталогу\n${d.name} (${d.city}), ${d.phone}${d.email ? ', ' + d.email : ''}\n${d.comment || ''}`;
    if (event === 'arch') return `🎓 Заявка архитектора\n${d.name}, ${d.email}, ${d.phone}\n${d.comment || ''}`;
    if (event === 'request') return `📦 Запрос проекта «${d.title}»\n${d.name}, ${d.phone}${d.comment ? '\n' + d.comment : ''}${d.price ? '\nЦена: ' + d.price + ' ₽' : ''}${url ? '\n' + url : ''}`;
    return JSON.stringify(d);
  }
  const subjectOf = (event, d) => event === 'lead' ? `Заявка ${d.id}: ${d.name}, ${d.city || ''}` : event === 'register' ? `Регистрация: ${d.name}` : `Запрос проекта: ${d.title}`;

  /* --- адаптеры сервисов; возвращают {ok, detail} --- */
  const adapters = {
    async email(s, event, d) {
      const to = (s.to || '').split(',').map(x => x.trim()).filter(Boolean);
      if (!to.length) return { ok: false, detail: 'не указан адрес получателя' };
      for (const t of to) await mail(t, subjectOf(event, d), textOf(event, d));
      return { ok: true, detail: to.join(', ') };
    },
    async telegram(s, event, d) { const ok = await tg(s.chat || TG_OWNER, textOf(event, d)); return ok ? { ok: true } : { ok: false, detail: 'Telegram не настроен (TG_BOT_TOKEN/TG_OWNER_CHAT на сервере или чат в настройках)' }; },
    async vk(s, event, d) {
      const q = `/method/messages.send?peer_id=${encodeURIComponent(s.peer)}&message=${encodeURIComponent(textOf(event, d))}&random_id=${Date.now()}&access_token=${encodeURIComponent(s.token)}&v=5.199`;
      const r = await getURL('api.vk.com', q);
      try { const j = JSON.parse(r.body); return j.response ? { ok: true } : { ok: false, detail: (j.error && (j.error.error_msg + ' (' + j.error.error_code + ')')) || r.body.slice(0, 200) }; }
      catch (e) { return { ok: false, detail: 'HTTP ' + r.status + ' ' + (r.error || '') }; }
    },
    async max(s, event, d) { // MAX через webhook-шлюз бота (пока у MAX нет публичного Bot API — подставьте URL шлюза)
      const u = new URL(s.url);
      const r = await postJSON(u.host, u.pathname + u.search, { event, text: textOf(event, d), data: d, at: new Date().toISOString() });
      return r.status >= 200 && r.status < 300 ? { ok: true } : { ok: false, detail: 'HTTP ' + r.status + ' ' + (r.error || (r.body || '').slice(0, 160)) };
    },
    async unisender(s, event, d) {
      const fields = { email: d.email || '', phone: d.phone || '', Name: d.name || '' };
      const q = 'https://api.unisender.com/ru/api/subscribe?format=json&api_key=' + encodeURIComponent(s.apiKey) +
        '&list_ids=' + encodeURIComponent(s.listId) + '&double_optin=0' +
        Object.keys(fields).filter(k => fields[k]).map(k => '&fields[' + k + ']=' + encodeURIComponent(fields[k])).join('');
      const u = new URL(q);
      const r = await getURL(u.host, u.pathname + u.search);
      try { const j = JSON.parse(r.body); return j.error ? { ok: false, detail: j.error } : { ok: true }; }
      catch (e) { return { ok: false, detail: 'HTTP ' + r.status + ' ' + (r.error || '') }; }
    },
    async bitrix24(s, event, d) {
      const base = `https://${s.domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/rest/${s.userId}/${s.token}/`;
      const fields = {
        TITLE: subjectOf(event, d), NAME: d.name || '', SOURCE_ID: 'WEB', SOURCE_DESCRIPTION: 'Да, дому 3D',
        COMMENTS: textOf(event, d),
      };
      if (d.phone) fields.PHONE = [{ VALUE: d.phone, VALUE_TYPE: 'WORK' }];
      if (d.email) fields.EMAIL = [{ VALUE: d.email, VALUE_TYPE: 'WORK' }];
      const r = await postJSON(new URL(base).host, new URL(base).pathname + 'crm.lead.add.json', { fields });
      try { const j = JSON.parse(r.body); return j.result ? { ok: true, id: j.result } : { ok: false, detail: (j.error_description || r.body).slice(0, 200) }; }
      catch (e) { return { ok: false, detail: 'HTTP ' + r.status + ' ' + (r.error || '') }; }
    },
    async webhook(s, event, d) {
      const u = new URL(s.url);
      const r = await postJSON(u.host, u.pathname + u.search, { event, data: d, at: new Date().toISOString(), site: PUBLIC_URL || '' }, s.secret ? { 'X-Site-Token': s.secret } : {});
      return r.status >= 200 && r.status < 300 ? { ok: true } : { ok: false, detail: 'HTTP ' + r.status + ' ' + (r.error || (r.body || '').slice(0, 160)) };
    },
  };

  /* отправить событие во все включённые сервисы; не блокирует ответ форме; возвращает результаты */
  async function notify(event, d) {
    const cfg = get(), out = {};
    for (const name of Object.keys(adapters)) {
      const s = cfg[name] || {};
      if (!s.enabled || (s.on && s.on[event] === false)) continue;
      try { const r = await adapters[name](s, event, d); out[name] = r; log({ event, service: name, ok: !!(r && r.ok), detail: (r && r.detail) || '' }); }
      catch (e) { out[name] = { ok: false, detail: String(e && e.message || e) }; log({ event, service: name, ok: false, detail: String(e && e.message || e) }); }
    }
    return out;
  }
  /* комментарий менеджера к лиду в Bitrix24 (виден в треде кабинета компании) */
  async function bxComment(leadId, text) {
    const s = get().bitrix24 || {};
    if (!s.enabled || !s.domain || !s.token) return { ok: false, detail: 'Bitrix24 не подключён' };
    const base = `https://${s.domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/rest/${s.userId}/${s.token}/`;
    const r = await postJSON(new URL(base).host, new URL(base).pathname + 'crm.timeline.comment.add.json', { fields: { ENTITY_ID: +leadId, ENTITY_TYPE: 'lead', COMMENT: text } });
    try { const j = JSON.parse(r.body); return j.result ? { ok: true } : { ok: false, detail: (j.error_description || r.body).slice(0, 160) }; }
    catch (e) { return { ok: false, detail: 'HTTP ' + r.status }; }
  }

  /* проверка подключения из CRM */
  async function test(name) {
    const cfg = get();
    const s = cfg[name] || {};
    if (!adapters[name]) return { ok: false, detail: 'неизвестный сервис' };
    if (!s.enabled) return { ok: false, detail: 'сервис выключен' };
    const probe = { id: 'TEST', name: 'Тест подключения', phone: '+7 900 000-00-00', email: ADMIN_EMAIL || 'test@example.com', city: 'Тест', brief: ['Проверка интеграции с сайта'], title: 'Тестовый проект', price: 0, comment: '' };
    try { return await adapters[name](s, 'lead', probe); }
    catch (e) { return { ok: false, detail: String(e && e.message || e) }; }
  }

  return { get, set, notify, test, bxComment, FILE };
};
