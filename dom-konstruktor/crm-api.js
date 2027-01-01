/* CRM и кабинет строительной компании.
   Сотрудники (role: staff; staffRole: admin — всё, estimator — сметчик, manager — менеджер) ведут заявки: карточка клиента, статус,
   квалификация и цена лида, тело расчёта с ручной правкой, рассылка эскизного проекта компаниям и сравнение их ответов.
   Компании (role: company) регистрируются, после проверки получают запросы на почту, видят эскиз и ТЗ в кабинете и подают
   расчёт по единой форме. Первый администратор: CRM_ADMIN_EMAIL и CRM_ADMIN_PASSWORD при запуске или POST /api/admin/staff с ключом. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

module.exports = function crm(ctx) {
  const { send, body, readJSON, writeJSON, str, DATA, ADMIN_KEY, PUBLIC_URL, mail, limited, quality, cms, preview, VERIFY_PRICE, credits, demo, integrations, formSettings } = ctx;
  const guard = ctx.guard || (async () => null);
  const MEDIA = path.join(DATA, 'media');
  const USERS = path.join(DATA, 'users.json'), SESS = path.join(DATA, 'sessions.json'), LEADS = path.join(DATA, 'leads');
  const PROJ = path.join(DATA, 'projects'), COMP = path.join(DATA, 'companies.json'), PRICES = path.join(DATA, 'prices.json'), SETTINGS = path.join(DATA, 'settings.json'), OUTBOX = path.join(DATA, 'outbox.json');
  const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf' };
  const hash = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');
  const users = () => readJSON(USERS, []);
  const now = () => new Date().toISOString();
  const site = () => PUBLIC_URL || '';

  /* роли и сетка цены лида */
  const BID_ROWS = { found: 'Фундамент', walls: 'Стены и перегородки', slabs: 'Перекрытия', roof: 'Кровля', windows: 'Окна и двери', facade: 'Утепление и фасад', ext: 'Гараж, террасы, постройки', other: 'Прочее' };
  const QUAL = { plot: 'Есть участок', now: 'Готов строиться сейчас', cash: 'Деньги в наличии (наличные / одобренная ипотека)', price: 'Согласовал предварительную цену', meet: 'Готов к встрече' };
  const settings = () => Object.assign({ grid: { cold: 0, warm: 0.5, hot: 2 } }, readJSON(SETTINGS, {}));
  function grade(l) {
    const q = l.qual || {};
    if (Object.keys(QUAL).every(k => q[k])) return 'hot';
    if (q.plot && (q.now || q.cash)) return 'warm';
    return 'cold';
  }
  const homeValue = (l) => +l.agreed || (l.est && l.est.total) || (l.estimate && l.estimate.to ? (l.estimate.from + l.estimate.to) / 2 * 1e6 : 0);
  const leadPrice = (l) => Math.round(homeValue(l) * (settings().grid[grade(l)] || 0) / 100);

  // первый администратор из переменных окружения; пароль сбрасывается на заданный при каждом запуске — это и восстановление доступа
  (function bootstrap() {
    const e = (process.env.CRM_ADMIN_EMAIL || '').toLowerCase(), pw = process.env.CRM_ADMIN_PASSWORD || '';
    if (!e || pw.length < 8) return;
    const list = users(); let u = list.find(x => x.email === e);
    if (!u) { u = { id: 'u' + Date.now().toString(36), email: e, name: 'Администратор', at: now() }; list.push(u); }
    u.salt = crypto.randomBytes(16).toString('hex'); u.pass = hash(pw, u.salt);
    u.role = 'staff'; u.staffRole = 'admin'; writeJSON(USERS, list);
  })();

  function me(req) {
    const t = String(req.headers.authorization || '').replace(/^Bearer\s+/, ''); if (!t) return null;
    const s = readJSON(SESS, {})[t]; if (!s) return null;
    return users().find(u => u.id === s) || null;
  }
  function session(uid) { const t = crypto.randomBytes(24).toString('hex'), s = readJSON(SESS, {}); s[t] = uid; writeJSON(SESS, s); return t; }
  const adminKey = (req) => { const k = req.headers['x-admin-key'] || ''; return ADMIN_KEY && k.length === ADMIN_KEY.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(ADMIN_KEY)); };
  const leadFile = (id) => /^[\w-]+$/.test(id) ? path.join(LEADS, id, 'lead.json') : null;
  const allLeads = () => { try { return fs.readdirSync(LEADS).map(id => readJSON(path.join(LEADS, id, 'lead.json'), null)).filter(Boolean); } catch (e) { return []; } };
  const allProjects = () => { try { return fs.readdirSync(PROJ).map(id => readJSON(path.join(PROJ, id, 'project.json'), null)).filter(Boolean); } catch (e) { return []; } };
  const companies = () => readJSON(COMP, []);
  const allProj = () => { try { return fs.readdirSync(PROJ).map(id => readJSON(path.join(PROJ, id, 'project.json'), null)).filter(Boolean); } catch (e) { return []; } };
  const projFile = (id) => /^[\w-]+$/.test(id) ? path.join(PROJ, id, 'project.json') : null;
  function projCard(pr, us) {
    const o = us.find(x => x.id === pr.owner) || {}, v = Object.values(pr.votes || {});
    return { id: pr.id, title: pr.title, about: pr.about, area: pr.area, floors: pr.floors, size: pr.size, price: pr.price, license: pr.license, status: pr.status, boost: !!pr.boost, demo: !!pr.demo, blockReason: pr.blockReason || '', verify: pr.verify || null,
      at: pr.at, updatedAt: pr.updatedAt || pr.at, files: pr.files || [], cover: (pr.files || []).find(f => f.startsWith('exterior')) || (pr.files || [])[0] || null, quality: pr.quality || null,
      rating: { avg: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : 0, n: v.length }, requests: (pr.requests || []).length, unlock: { ep: !!(pr.unlock || {}).ep, cad: !!(pr.unlock || {}).cad },
      owner: { id: o.id, name: o.name || '—', email: o.email || '', phone: o.phone || '', city: o.city || '', role: o.role || 'user', archStatus: o.archStatus || 'none' } };
  }
  const staffPub = (u) => ({ id: u.id, name: u.name, email: u.email, staffRole: u.staffRole });
  /* доступ компании в личный кабинет: создаёт пользователя (или новый пароль) и высылает на почту */
  function companyAccess(companyId) {
    const cs = companies(), c = cs.find(x => x.id === companyId);
    if (!c) return { ok: false, error: 'Компания не найдена' };
    const email = str(c.email, 120).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'У компании нет почты — укажите email в карточке' };
    const us = users();
    let u = us.find(x => x.email === email);
    const pass = crypto.randomBytes(4).toString('hex');
    const salt = crypto.randomBytes(16).toString('hex');
    if (!u) {
      u = { id: 'u' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), email, name: c.name, phone: c.phone, city: c.city, salt, pass: hash(pass, salt), role: 'company', companyId: c.id, at: now() };
      us.push(u);
    } else { u.salt = salt; u.pass = hash(pass, salt); u.role = 'company'; u.companyId = c.id; }
    writeJSON(USERS, us);
    mail(email, 'Доступ в личный кабинет «Да, дому 3D»',
      `Здравствуйте!\n\nКомпания «${c.name}» подключена к платформе «Да, дому 3D».\nЛичный кабинет: ${site()}/#company\nВход: ${email}\nПароль: ${pass}\n\nВ кабинете: заявки на расчёт с готовыми эскизами, профиль компании, возможности для партнёров (виджеты, 3D-вьювер, калькулятор ипотеки), полезные материалы. Пароль после первого входа храните в надёжном месте — смена пароля по запросу менеджеру.\n\nС уважением, команда «Да, дому 3D»`);
    return { ok: true, email, sent: true };
  }
  const fileOut = (res, l, fn) => { fn = path.basename(fn || ''); if (!(l.files || []).includes(fn)) return send(res, 404, { ok: false }); send(res, 200, fs.readFileSync(path.join(LEADS, l.id, fn)), TYPES[path.extname(fn)] || 'application/octet-stream'); };
  function summary(l) {
    const a = l.answers || {}, c = l.client || {};
    return { id: l.id, at: l.at, status: l.status, name: c.name || a.name, phone: c.phone || a.phone, city: c.city || a.city, cls: a.cls, area: l.estimate && l.estimate.area,
      est: l.est && l.est.total || null, range: l.estimate ? [l.estimate.from, l.estimate.to] : null, grade: grade(l), leadPrice: leadPrice(l), bids: (l.bids || []).length, rfq: (l.rfq || []).length, manager: l.manager || null,
      deal: (l.deal || []).map(id => ((l.bids || []).find(b => b.company === id) || {}).name || id) };
  }
  // для компании: без контактов клиента, пока клиент не выбрал компанию
  function forCompany(l, cid) {
    // полное сопровождение (и прежний тариф «контакты закрыты»): данные клиента — только компании, с которой он готов встретиться (выбрана для сделки);
    // рассылка и отчёт: после отчёта менеджер раскрывает данные компаниям по их запросу (shareWith)
    const a = l.answers || {}, c = l.client || {}, closed = a.service === 'full' || a.service === 'closed';
    const shared = closed ? (l.deal || []).includes(cid) : (l.shareWith || []).includes(cid);
    return { id: l.id, at: l.at, city: c.city || a.city, area: l.estimate && l.estimate.area, cls: a.cls, material: a.material, term: a.term, plot: a.plot, slope: a.slope,
      brief: l.brief || [], tz: l.tz || [], changes: l.changes || [], files: l.files || [], project: l.project || null, range: l.estimate ? [l.estimate.from, l.estimate.to] : null,
      grade: grade(l), leadPrice: leadPrice(l), myBid: (l.bids || []).find(b => b.company === cid) || null, rows: BID_ROWS, deal: (l.deal || []).includes(cid),
      contacts: shared ? { name: c.name || a.name, phone: c.phone || a.phone } : null };
  }
  const json = (res, v) => send(res, 200, v);
  // профиль компании: города работы, аккредитация в банках, эскроу
  function profile(d) {
    const list = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map(s => str(s, 80)).filter(Boolean);
    const cities = Array.from(new Set(list(d.cities != null ? d.cities : d.regions))).slice(0, 40);
    const banks = Array.from(new Set(list(d.banks))).slice(0, 20);
    return { cities, regions: cities, banks, escrow: !!d.escrow };
  }

  return async function handle(req, res, url) {
    const p = url.pathname, M = req.method, parts = p.split('/').filter(Boolean);
    try {
      if (p === '/api/prices' && M === 'GET') { const pr = readJSON(PRICES, {}); return json(res, { prices: pr.prices || {}, updatedAt: pr.updatedAt || null }), true; }

      // первый сотрудник по ключу администратора (admin.html)
      if (p === '/api/admin/staff' && M === 'POST') {
        if (!adminKey(req)) return send(res, 401, { ok: false }), true;
        return createStaff(await body(req, 20e3), res), true;
      }

      /* ---------- регистрация и кабинет компании ---------- */
      if (p === '/api/company/register' && M === 'POST') {
        if (limited(req)) return send(res, 429, { ok: false, error: 'Слишком много попыток' }), true;
        const d = await body(req, 100e3), email = str(d.email, 120).toLowerCase();
        const gErr = await guard(req, d); if (gErr) return send(res, 400, { ok: false, error: gErr }), true;
        if (d.agree !== true) return send(res, 400, { ok: false, error: 'Нужно согласие на обработку персональных данных — отметьте галочку у политики' }), true;
        if (!str(d.name) || !str(d.city) || !str(d.phone)) return send(res, 400, { ok: false, error: 'Заполните название, город и телефон' }), true;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { ok: false, error: 'Проверьте почту' }), true;
        if (String(d.password || '').length < 8) return send(res, 400, { ok: false, error: 'Пароль — от 8 символов' }), true;
        if (d.inn && !/^\d{10}(\d{2})?$/.test(String(d.inn))) return send(res, 400, { ok: false, error: 'ИНН — 10 или 12 цифр' }), true;
        const list = users(); if (list.some(u => u.email === email)) return send(res, 409, { ok: false, error: 'Почта уже зарегистрирована — войдите' }), true;
        const cs = companies(), cid = 'c' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
        const prof = profile(d);
        if (!prof.cities.length) prof.cities = [str(d.city, 80)];
        cs.push(Object.assign({ id: cid, status: 'pending', at: now(), type: 'builder', name: str(d.name), inn: str(d.inn, 12), city: str(d.city, 80),
          materials: (Array.isArray(d.materials) ? d.materials : []).slice(0, 10).map(s => str(s, 20)), phone: str(d.phone, 40), email, site: str(d.site, 200), about: str(d.about, 2000), classes: [], rating: null, reviews: 0 }, prof));
        writeJSON(COMP, cs);
        const salt = crypto.randomBytes(16).toString('hex'), u = { id: 'u' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), email, name: str(d.contact || d.name, 100), phone: str(d.phone, 40), city: str(d.city, 80), salt, pass: hash(d.password, salt), role: 'company', companyId: cid, at: now() };
        list.push(u); writeJSON(USERS, list);
        users().filter(x => x.role === 'staff' && x.staffRole !== 'estimator').forEach(s => mail(s.email, `Новая компания: ${str(d.name)}`, `Зарегистрировалась компания «${str(d.name)}» (${str(d.city)}), ${str(d.phone)}, ИНН ${str(d.inn) || '—'}.\nПроверьте и одобрите в CRM: ${site()}/crm.html`));
        return json(res, { ok: true, token: session(u.id), user: { id: u.id, name: u.name, email, role: 'company', companyId: cid } }), true;
      }
      if (p.startsWith('/api/company/')) {
        const u = me(req); if (!u || (u.role !== 'company' && !u.staffRole)) return send(res, 401, { ok: false, error: 'Войдите как строительная компания' }), true;
        const qid = str(url.searchParams.get('id') || '', 40);
        const comp = companies().find(c => c.id === (u.role === 'company' ? u.companyId : qid)) || null;
        if (p === '/api/company/me' && M === 'GET' && u.staffRole && !qid) {
          return json(res, { list: companies().map(c => ({ id: c.id, name: c.name, city: c.city, status: c.status })) }), true;
        }
        if (p === '/api/company/me' && M === 'GET') {
          const reqs = comp && comp.status === 'approved' ? allLeads().filter(l => (l.rfq || []).some(r => r.companies.includes(comp.id))).map(l => { const v = forCompany(l, comp.id); delete v.project; return v; }).sort((a, b) => b.at.localeCompare(a.at)) : [];
          return json(res, { company: comp, requests: reqs, grid: settings().grid, qual: QUAL }), true;
        }
        if (p === '/api/company/me' && M === 'POST') {
          const d = await body(req, 50e3), cs = companies(), c = cs.find(x => x.id === (u.role === 'company' ? u.companyId : qid)); if (!c) return send(res, 404, { ok: false }), true;
          Object.assign(c, profile(d));
          if (d.name != null) c.name = str(d.name, 160);
          if (d.inn != null) { if (d.inn && !/^\d{10}(\d{2})?$/.test(String(d.inn))) return send(res, 400, { ok: false, error: 'ИНН — 10 или 12 цифр' }), true; c.inn = str(d.inn, 12); }
          if (d.phone != null) c.phone = str(d.phone, 40); if (d.site != null) c.site = str(d.site, 200); if (d.tg != null) c.tg = str(d.tg, 60); if (d.about != null) c.about = str(d.about, 2000);
          if (!c.cities.length) return send(res, 400, { ok: false, error: 'Укажите хотя бы один город' }), true;
          writeJSON(COMP, cs); return json(res, c), true;
        }
        if (p === '/api/company/ask' && M === 'POST') {
          const d = await body(req, 50e3);
          const kind = ['widget', 'viewer', 'calc', 'sketch'].includes(d.kind) ? d.kind : 'widget';
          if (!comp) return send(res, 404, { ok: false }), true;
          const ask = { id: 'a' + Date.now().toString(36), at: now(), kind, message: str(d.message, 2000), replies: [], bxId: null };
          const K = { widget: 'Виджет конструктора', viewer: '3D-просмотрщик планировок', calc: 'Калькулятор ипотеки', sketch: 'Эскизные проекты под бренд' };
          const res2 = await integrations.notify('ask', { kind, title: K[kind], name: comp.name, phone: comp.phone, email: comp.email || '', city: comp.city, comment: ask.message });
          if (res2 && res2.bitrix24 && res2.bitrix24.ok && res2.bitrix24.id) ask.bxId = res2.bitrix24.id;
          const cs2 = companies(), c2 = cs2.find(x => x.id === comp.id); c2.asks = (c2.asks || []).concat(ask); writeJSON(COMP, cs2);
          return json(res, { ok: true, ask }), true;
        }
        if (p === '/api/company/widgets' && M === 'GET') {
          return json(res, { ok: true, base: PUBLIC_URL || '', partner: comp ? comp.id : '', projects: allProjects().filter(pr => pr.owner === (comp && comp.id) && pr.status === 'published').map(pr => ({ id: pr.id, title: pr.title })) }), true;
        }
        if (p === '/api/company/blog' && M === 'GET') {
          const items = (cms.all() || []).filter(r => r.kind === 'post' && r.lk && r.status === 'published').slice(0, 30)
            .map(r => ({ title: r.title, date: r.date || String(r.updatedAt || '').slice(0, 10), lead: r.lead || '', cover: r.cover || '', blocks: (r.blocks || []).filter(b => ['text', 'video', 'image', 'quote'].includes(b.t)).slice(0, 12) }));
          return json(res, { ok: true, items }), true;
        }
        const l = parts[2] === 'lead' && parts[3] ? readJSON(leadFile(parts[3]) || '', null) : null;
        if (!l || !comp || !(l.rfq || []).some(r => r.companies.includes(comp.id))) return send(res, 404, { ok: false }), true;
        if (M === 'GET' && parts[4] === 'file') return fileOut(res, l, parts[5]), true;
        if (M === 'GET') return json(res, forCompany(l, comp.id)), true;
        if (M === 'POST' && parts[4] === 'bid') {
          const d = await body(req, 50e3), rows = {};
          Object.keys(BID_ROWS).forEach(k => { rows[k] = Math.max(0, Math.round(+((d.rows || {})[k]) || 0)); });
          const bid = { company: comp.id, name: comp.name, at: now(), rows, total: Object.values(rows).reduce((a, b) => a + b, 0), term: Math.max(0, +d.term || 0), comment: str(d.comment, 3000) };
          l.bids = (l.bids || []).filter(b => b.company !== comp.id).concat(bid);
          (l.log = l.log || []).push({ at: now(), text: `Расчёт от «${comp.name}»: ${bid.total.toLocaleString('ru-RU')} ₽, срок ${bid.term} мес.` });
          writeJSON(leadFile(l.id), l);
          users().filter(x => x.role === 'staff').forEach(s => mail(s.email, `Расчёт по заявке ${l.id} от «${comp.name}»`, `«${comp.name}» прислала расчёт по заявке ${l.id}: ${bid.total.toLocaleString('ru-RU')} ₽, срок ${bid.term} мес.\n${site()}/crm.html#${l.id}`));
          return json(res, { ok: true, bid }), true;
        }
        return send(res, 404, { ok: false }), true;
      }

      /* ---------- CRM: только сотрудники ---------- */
      if (!p.startsWith('/api/crm/')) return false;
      if (p === '/api/crm/login' && M === 'POST') {
        if (limited(req)) return send(res, 429, { ok: false, error: 'Слишком много попыток' }), true;
        const d = await body(req, 20e3), u = users().find(x => x.email === str(d.email, 120).toLowerCase());
        if (!u || u.role !== 'staff' || !crypto.timingSafeEqual(Buffer.from(hash(d.password || '', u.salt), 'hex'), Buffer.from(u.pass, 'hex'))) return send(res, 401, { ok: false, error: 'Неверная почта или пароль сотрудника' }), true;
        return json(res, { ok: true, token: session(u.id), user: staffPub(u) }), true;
      }
      const u = me(req); if (!u || u.role !== 'staff') return send(res, 401, { ok: false, error: 'Вход для сотрудников' }), true;
      const can = (...roles) => u.staffRole === 'admin' || roles.includes(u.staffRole);
      // маркетолог видит только контент сайта и проекты пользователей
      if (u.staffRole === 'marketer' && !/^\/api\/crm\/(me|cms|media|projects?)(\/|$)/.test(p)) return send(res, 403, { ok: false, error: 'Раздел недоступен для роли «маркетолог»' }), true;
      /* ---------- интеграции форм (Bitrix24, VK, Telegram, MAX, UniSender, webhook, email) + общие настройки форм ---------- */
      const SECRETS = ['token', 'apiKey', 'secret'];
      const maskCfg = (cfg) => JSON.parse(JSON.stringify(cfg, (k, v) => SECRETS.includes(k) && typeof v === 'string' && v ? v.slice(0, 2) + '•••' + v.slice(-4) : v));
      if (p === '/api/crm/integrations' && M === 'GET') {
        return send(res, 200, { ok: true, cfg: maskCfg(integrations.get()), settings: formSettings(), log: readJSON(path.join(DATA, 'integrations-log.json'), []).slice(0, 30) }), true;
      }
      if (p === '/api/crm/integrations' && (M === 'POST' || M === 'PUT')) {
        if (u.staffRole !== 'admin') return send(res, 403, { ok: false, error: 'Только администратор может менять интеграции' }), true;
        const d = await body(req, 100e3), cur = integrations.get(), inc = d.cfg || {};
        for (const k of Object.keys(cur)) {
          if (k === 'chat') { if (inc.chat && typeof inc.chat === 'object') cur.chat.code = String(inc.chat.code || '').slice(0, 6000); continue; }
          const s = inc[k]; if (!s || typeof s !== 'object') continue;
          cur[k].enabled = !!s.enabled;
          cur[k].on = Object.assign({ lead: true, register: true, request: true, arch: true, partner: true }, s.on || {});
          for (const f of Object.keys(cur[k])) {
            if (f === 'enabled' || f === 'on' || typeof cur[k][f] !== 'string') continue;
            const nv = String(s[f] == null ? '' : s[f]);
            if (SECRETS.includes(f)) { if (nv && nv.indexOf('•') < 0) cur[k][f] = nv.slice(0, 500); }
            else cur[k][f] = nv.slice(0, 500);
          }
        }
        integrations.set(cur);
        if (d.settings && typeof d.settings === 'object') {
          const S = formSettings();
          for (const f of ['spamText', 'failText', 'tz']) if (typeof d.settings[f] === 'string') S[f] = d.settings[f].slice(0, 300);
          S.retentionDays = Math.max(0, Math.min(3650, Math.round(+d.settings.retentionDays || 0)));
          S.spamLevel = d.settings.spamLevel === 'enhanced' ? 'enhanced' : 'normal';
          S.partnersMode = d.settings.partnersMode === 'invite' ? 'invite' : 'catalog';
          if (typeof d.settings.embedDomains === 'string') S.embedDomains = d.settings.embedDomains.slice(0, 500);
          writeJSON(path.join(DATA, 'form-settings.json'), S);
        }
        return send(res, 200, { ok: true }), true;
      }
      if (p === '/api/crm/integrations/test' && M === 'POST') {
        if (u.staffRole !== 'admin') return send(res, 403, { ok: false, error: 'Только администратор' }), true;
        const d = await body(req, 5e3), r = await integrations.test(str(d.service, 20));
        return send(res, 200, { ok: !!r.ok, detail: r.detail || '' }), true;
      }
      /* ---------- контент сайта (CMS): страницы, статьи, SEO, настройки, медиатека ---------- */
      if (p.startsWith('/api/crm/cms') || p.startsWith('/api/crm/media')) {
        if (!cms) return send(res, 501, { ok: false, error: 'CMS не подключена' }), true;
        if (!can('marketer')) return send(res, 403, { ok: false, error: 'Контент правят маркетолог и администратор' }), true;
        const q = url.searchParams.get('path') || '';
        if (p === '/api/crm/cms' && M === 'GET') return json(res, cms.all()), true;
        if (p === '/api/crm/cms/page' && M === 'GET') { const r = cms.get(q); return r ? json(res, r) : send(res, 404, { ok: false }), true; }
        if (p === '/api/crm/cms/page' && M === 'PUT') {
          const d = await body(req, 2e6);
          try { return json(res, cms.save(str(d.path || q, 300), d.rec || {}, u.name)), true; } catch (e) { return send(res, 400, { ok: false, error: e.message }), true; }
        }
        if (p === '/api/crm/cms/page' && M === 'DELETE') { try { cms.remove(q); return json(res, { ok: true }), true; } catch (e) { return send(res, 400, { ok: false, error: e.message }), true; } }
        if (p === '/api/crm/cms/reset' && M === 'POST') { const d = await body(req, 5e3); return json(res, cms.reset(str(d.path, 300))), true; }
        if (p === '/api/crm/cms/preview' && M === 'POST') { const d = await body(req, 2e6); return json(res, { html: preview ? preview(req, Object.assign({ path: str(d.path, 300) || '/' }, d.rec || {})) : '' }), true; }
        if (p === '/api/crm/cms/texts') {
          if (M === 'GET') return json(res, cms.texts ? cms.texts() : {}), true;
          if (M === 'PUT') return json(res, cms.saveTexts(await body(req, 400e3))), true;
        }
        if (p === '/api/crm/cms/site') {
          if (M === 'GET') return json(res, cms.site()), true;
          if (M === 'PUT') return json(res, cms.saveSite(await body(req, 50e3))), true;
        }
        if (p === '/api/crm/media' && M === 'GET') {
          let list = []; try { list = fs.readdirSync(MEDIA).filter(f => /\.(png|jpe?g|webp|gif|mp3|m4a|ogg|mp4|webm)$/.test(f)).map(f => ({ name: f, url: '/media/' + f, size: fs.statSync(path.join(MEDIA, f)).size, at: fs.statSync(path.join(MEDIA, f)).mtime })); } catch (e) { /* пусто */ }
          return json(res, list.sort((a, b) => String(b.at).localeCompare(String(a.at)))), true;
        }
        if (p === '/api/crm/media' && M === 'POST') {
          const d = await body(req, 60e6), m = /^data:(image|audio|video)\/(png|jpeg|webp|gif|mpeg|mp3|mp4|x-m4a|ogg|webm);base64,(.+)$/.exec(String(d.data || ''));
          if (!m || (m[1] === 'image') !== ['png', 'jpeg', 'webp', 'gif'].includes(m[2])) return send(res, 400, { ok: false, error: 'Нужна картинка (PNG, JPG, WebP, GIF), аудио (MP3, M4A, OGG) или видео (MP4, WebM)' }), true;
          const buf = Buffer.from(m[3], 'base64'), lim = m[1] === 'image' ? 8e6 : 40e6; if (buf.length > lim) return send(res, 400, { ok: false, error: `Файл больше ${lim / 1e6} МБ` }), true;
          const ext = { jpeg: 'jpg', mpeg: 'mp3', 'x-m4a': 'm4a' }[m[2]] || (m[1] === 'audio' && m[2] === 'mp4' ? 'm4a' : m[2]);
          const nm = (str(d.name, 60).toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || m[1]) + '-' + crypto.randomBytes(3).toString('hex') + '.' + ext;
          fs.mkdirSync(MEDIA, { recursive: true }); fs.writeFileSync(path.join(MEDIA, nm), buf);
          return json(res, { ok: true, name: nm, url: '/media/' + nm }), true;
        }
        if (parts[2] === 'media' && parts[3] && M === 'DELETE') { try { fs.unlinkSync(path.join(MEDIA, path.basename(parts[3]))); } catch (e) { /* уже нет */ } return json(res, { ok: true }), true; }
        return send(res, 404, { ok: false }), true;
      }
      if (p === '/api/crm/me') return json(res, { user: staffPub(u), qual: QUAL, rows: BID_ROWS, settings: settings() }), true;
      if (p === '/api/crm/leads' && M === 'GET') return json(res, allLeads().map(summary).sort((a, b) => b.at.localeCompare(a.at))), true;
      if (parts[2] === 'lead' && parts[3]) {
        const f = leadFile(parts[3]), l = f && readJSON(f, null); if (!l) return send(res, 404, { ok: false }), true;
        if (M === 'GET' && parts[4] === 'file') return fileOut(res, l, parts[5]), true;
        if (M === 'GET') return json(res, Object.assign({}, l, { grade: grade(l), leadPrice: leadPrice(l), homeValue: homeValue(l) })), true;
        if (M === 'POST' && parts[4] === 'rfq') {
          // рассылка эскизного проекта выбранным компаниям: письмо на почту аккаунта и в кабинет
          const d = await body(req, 50e3), cs = companies().filter(c => c.status === 'approved' && (d.companies || []).includes(c.id));
          if (!cs.length) return send(res, 400, { ok: false, error: 'Выберите проверенные компании' }), true;
          const r = { at: now(), by: u.name, companies: cs.map(c => c.id), message: str(d.message, 3000) };
          if (Array.isArray(d.tz) && !(l.tz && l.tz.length)) l.tz = d.tz.slice(0, 60).map(x => str(x, 500));
          l.rfq = (l.rfq || []).concat(r); if (!['calc', 'report', 'meeting', 'paid', 'closed'].includes(l.status)) l.status = 'calc';
          (l.log = l.log || []).push({ at: now(), text: `${u.name}: отправлено на расчёт — ${cs.map(c => c.name).join(', ')}` });
          writeJSON(f, l);
          const accs = users().filter(x => x.role === 'company');
          const area = l.estimate ? Math.round(l.estimate.area) + ' м²' : '';
          for (const c of cs) {
            const to = new Set([c.email].concat(accs.filter(a => a.companyId === c.id).map(a => a.email)).filter(Boolean));
            for (const addr of to) await mail(addr, `Запрос расчёта: дом ${area}, ${(l.client || {}).city || l.answers.city}`,
              `Здравствуйте!\n\nНовый запрос на расчёт стоимости дома ${area} (${(l.client || {}).city || l.answers.city}).\n${(l.brief || []).slice(0, 4).join('\n')}\n${r.message ? '\nКомментарий: ' + r.message + '\n' : ''}\nЭскизный проект, техзадание и форма расчёта — в личном кабинете: ${site()}/#company\n\nДа, дому 3D`);
          }
          return json(res, Object.assign({}, l, { grade: grade(l), leadPrice: leadPrice(l), homeValue: homeValue(l) })), true;
        }
        if (M === 'POST') {
          const d = await body(req, 400e3);
          if (d.status && ['new', 'call', 'tz', 'calc', 'report', 'meeting', 'paid', 'closed'].includes(d.status) && d.status !== l.status) { (l.log = l.log || []).push({ at: now(), text: `${u.name}: статус → ${d.status}` }); l.status = d.status; }
          if (d.client) { l.client = Object.assign({}, l.client || {}, ['name', 'phone', 'email', 'city', 'address', 'plotNo', 'source'].reduce((o, k) => (d.client[k] != null && (o[k] = str(d.client[k], 300)), o), {})); }
          if (d.qual) { l.qual = {}; Object.keys(QUAL).forEach(k => { l.qual[k] = !!d.qual[k]; }); }
          if (d.agreed != null) l.agreed = Math.max(0, +d.agreed || 0);
          if (d.manager != null) l.manager = str(d.manager, 100);
          if (Array.isArray(d.shareWith)) l.shareWith = d.shareWith.filter(x => /^c\w+$/.test(x));
          if (Array.isArray(d.deal)) {
            const nd = d.deal.filter(x => /^c\w+$/.test(x)), was = l.deal || [], cn = (id) => ((l.bids || []).find(b => b.company === id) || {}).name || id;
            nd.filter(x => !was.includes(x)).forEach(x => (l.log = l.log || []).push({ at: now(), text: `${u.name}: готовы к сделке с «${cn(x)}»` }));
            was.filter(x => !nd.includes(x)).forEach(x => (l.log = l.log || []).push({ at: now(), text: `${u.name}: сделка с «${cn(x)}» снята` }));
            l.deal = nd;
          }
          if (d.tz && Array.isArray(d.tz)) l.tz = d.tz.slice(0, 60).map(s => str(s, 500));
          if (d.est && can('estimator')) l.est = { ov: d.est.ov || {}, cls: str(d.est.cls, 20), total: +d.est.total || 0, min: +d.est.min || 0, max: +d.est.max || 0, by: u.name, at: now() };
          if (str(d.note, 4000)) (l.notes = l.notes || []).push({ at: now(), by: u.name, text: str(d.note, 4000) });
          writeJSON(f, l);
          return json(res, Object.assign({}, l, { grade: grade(l), leadPrice: leadPrice(l), homeValue: homeValue(l) })), true;
        }
      }
      /* проекты пользователей: модерация — блокировка мусора, «поднять» удачные */
      if (p === '/api/crm/projects' && M === 'GET') { const us = users(); return json(res, allProj().map(x => projCard(x, us)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))), true; }
      if (parts[2] === 'project' && parts[3]) {
        const f = projFile(parts[3]), pr = f && readJSON(f, null); if (!pr) return send(res, 404, { ok: false }), true;
        if (M === 'GET' && parts[4] === 'file') { const fn = path.basename(parts[5] || ''); if (!(pr.files || []).includes(fn)) return send(res, 404, { ok: false }), true; return send(res, 200, fs.readFileSync(path.join(PROJ, pr.id, fn)), TYPES[path.extname(fn)] || 'application/octet-stream'), true; }
        if (M === 'GET') return json(res, Object.assign(projCard(pr, users()), { project: pr.project, requestsList: pr.requests || [], modLog: pr.modLog || [], seo: pr.seo || {}, qualityNow: quality ? quality(pr.project) : null })), true;
        if (M === 'DELETE') {
          if (!can()) return send(res, 403, { ok: false, error: 'Удаляет администратор' }), true;
          fs.rmSync(path.join(PROJ, pr.id), { recursive: true, force: true });
          return json(res, { ok: true }), true;
        }
        if (M === 'POST') {
          if (!can('manager', 'marketer')) return send(res, 403, { ok: false, error: 'Нет прав' }), true;
          const d = await body(req, 5e6), log = (t) => (pr.modLog = pr.modLog || []).push({ at: now(), by: u.name, text: t });
          if (['published', 'hidden', 'blocked', 'private'].includes(d.status) && d.status !== pr.status) {
            if (d.status === 'blocked') { pr.blockReason = str(d.reason, 500) || 'Не соответствует правилам площадки'; pr.boost = false; }
            else pr.blockReason = '';
            log({ published: 'опубликован', hidden: 'скрыт', blocked: 'заблокирован: ' + pr.blockReason, private: 'только в кабинете автора' }[d.status]);
            pr.status = d.status;
            const ow = users().find(x => x.id === pr.owner);
            if (ow && d.status === 'blocked') mail(ow.email, `Проект «${pr.title}» снят с публикации`, `Здравствуйте!\n\nПроект «${pr.title}» снят модератором: ${pr.blockReason}.\nИсправьте проект в конструкторе и напишите нам — мы проверим ещё раз.\n\nДа, дому 3D`);
          }
          // верификация: оплачено → в работе (архитектор правит в конструкторе) → проверено или отклонено
          const VST = { requested: 'заявка', paid: 'оплачено', in_work: 'в работе', verified: 'проверено', rejected: 'отклонено', none: 'снята' };
          if (d.verify && VST[d.verify] && (!pr.verify || pr.verify.status !== d.verify)) {
            if (!can('manager')) return send(res, 403, { ok: false, error: 'Верификацию ведёт менеджер или администратор' }), true;
            if (d.verify === 'verified' && quality && !quality(pr.project).ok) return send(res, 422, { ok: false, error: 'В проекте остались ошибки — исправьте их перед отметкой «Проверено»' }), true;
            const v = pr.verify = pr.verify || { price: VERIFY_PRICE || 15000, requestedAt: now(), log: [] }, note = str(d.note, 1000);
            v.status = d.verify; v.at = now(); v.by = u.name; if (note) v.note = note;
            if (d.price != null && +d.price >= 0) v.price = Math.round(+d.price);
            v.log = (v.log || []).concat({ at: now(), by: u.name, text: VST[d.verify] + (note ? ': ' + note : '') });
            log('верификация: ' + VST[d.verify] + (note ? ' — ' + note : ''));
            const ow = users().find(x => x.id === pr.owner);
            if (ow && d.verify === 'verified') mail(ow.email, `Проект «${pr.title}» проверен`, `Здравствуйте!\n\nАрхитектор и инженер «Да, дому 3D» проверили проект «${pr.title}»${v.fixed ? ' и внесли исправления' : ''}. В каталоге у него теперь отметка «Проверено».${note ? '\n\nКомментарий: ' + note : ''}\n\nЕсли вы измените проект, отметка снимется — верификацию можно будет заказать снова.\n\nДа, дому 3D`);
            if (ow && d.verify === 'rejected') mail(ow.email, `Верификация проекта «${pr.title}»`, `Здравствуйте!\n\nПроект «${pr.title}» не прошёл верификацию${note ? ': ' + note : ''}.\nМенеджер свяжется с вами и расскажет, что поправить.\n\nДа, дому 3D`);
          }
          // исправления архитектора платформы: сохраняются в проект автора, пока идёт верификация
          if (d.project && d.project.poly) {
            if (!can('manager')) return send(res, 403, { ok: false, error: 'Нет прав' }), true;
            if (!pr.verify || !['paid', 'in_work'].includes(pr.verify.status)) return send(res, 409, { ok: false, error: 'Исправлять можно проект, который в работе на верификации' }), true;
            const q = quality ? quality(d.project) : { ok: true, score: 100, errs: [], warns: [] };
            if (!q.ok) return send(res, 422, { ok: false, error: 'Исправления содержат ошибки: ' + (q.errs[0] ? q.errs[0].txt : 'много замечаний'), quality: q }), true;
            pr.project = d.project; pr.updatedAt = now(); pr.quality = { score: q.score, errs: q.errs.length, warns: q.warns.length };
            pr.verify.status = 'in_work'; pr.verify.fixed = true; pr.verify.log = (pr.verify.log || []).concat({ at: now(), by: u.name, text: 'исправления сохранены в проект' });
            log('исправлен архитектором платформы');
          }
          // выгрузки ЭП и ArchiCAD: открыть вручную (оплата по счёту, компенсация) или закрыть
          if (d.unlock && typeof d.unlock === 'object') {
            if (!can('manager')) return send(res, 403, { ok: false, error: 'Выгрузки открывает менеджер или администратор' }), true;
            pr.unlock = pr.unlock || {};
            for (const k of ['ep', 'cad']) if (d.unlock[k] != null && !!d.unlock[k] !== !!pr.unlock[k]) {
              if (d.unlock[k]) pr.unlock[k] = { at: now(), by: u.name, manual: true }; else delete pr.unlock[k];
              log((d.unlock[k] ? 'открыта выгрузка: ' : 'закрыта выгрузка: ') + (k === 'ep' ? 'эскизный проект PDF' : 'файлы для ArchiCAD'));
            }
          }
          if (d.boost != null && !!d.boost !== !!pr.boost) { pr.boost = !!d.boost && pr.status !== 'blocked'; log(pr.boost ? 'поднят вверх каталога' : 'снят с поднятия'); }
          if (d.seo && typeof d.seo === 'object') { pr.seo = { title: str(d.seo.title, 120), desc: str(d.seo.desc, 300), keywords: str(d.seo.keywords, 300), noindex: !!d.seo.noindex }; log('SEO страницы обновлено'); }
          if (!d.verify && str(d.note, 1000)) log('заметка: ' + str(d.note, 1000));
          writeJSON(f, pr); return json(res, projCard(pr, users())), true;
        }
      }
      /* реалистичные визуализации: коды активации, баланс, ручные начисления, цены пакетов */
      if (p.startsWith('/api/crm/viz')) {
        if (!credits) return send(res, 501, { ok: false }), true;
        if (!can('manager')) return send(res, 403, { ok: false, error: 'Раздел для менеджера и администратора' }), true;
        if (p === '/api/crm/viz' && M === 'GET') {
          const bal = credits.balances(), us = users();
          const people = us.filter(x => x.role !== 'staff' && bal[x.id] != null).map(x => ({ id: x.id, name: x.name, email: x.email, balance: bal[x.id] }));
          const nameOf = (id) => { const x = us.find(q => q.id === id); return x ? x.name + ' · ' + x.email : id; };
          return json(res, { report: credits.report(), settings: credits.settings(), codes: credits.codes().reverse().slice(0, 1000).map(c => Object.assign(c, { usedName: c.usedBy ? nameOf(c.usedBy) : '' })), people }), true;
        }
        const d = await body(req, 50e3);
        if (p === '/api/crm/viz/codes' && M === 'POST') return json(res, { ok: true, codes: credits.make(+d.n, +d.count, str(d.note, 200), u.name, d.kind) }), true;
        if (p === '/api/crm/viz/issue' && M === 'POST') {
          const email = str(d.email, 120).toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { ok: false, error: 'Укажите почту покупателя' }), true;
          const kind = credits.KINDS[d.kind] ? d.kind : '', c = credits.issue(+d.n, email, u.name, str(d.note, 200), kind);
          if (!c) return send(res, 409, { ok: false, error: kind ? `Свободных кодов на ${credits.KINDS[kind]} нет — выпустите новые` : `Свободных кодов на ${+d.n} нет — выпустите новые` }), true;
          if (kind) {
            const sent = await mail(email, `Код на ${credits.KINDS[kind]} — Да, дому 3D`, `Здравствуйте!\n\nСпасибо за оплату. Ваш код: ${c.code}\n\nВ личном кабинете на сайте «Да, дому 3D» у вашего проекта нажмите «${kind === 'ep' ? 'Эскизный проект PDF' : 'Файлы для ArchiCAD'}» и введите код — выгрузка откроется для этого проекта, повторные выгрузки после правок — без доплаты.\n\n${PUBLIC_URL}/#cab\n\nДа, дому 3D`);
            return json(res, { ok: true, code: c, sent: !!sent }), true;
          }
          const sent = await mail(email, `Код на ${c.n} визуализаций — Да, дому 3D`, `Здравствуйте!\n\nСпасибо за покупку. Ваш код: ${c.code}\n\nВведите его в личном кабинете на сайте «Да, дому 3D» (раздел «Реалистичные визуализации») — на баланс начислится ${c.n} визуализаций.\n${PUBLIC_URL ? PUBLIC_URL + '/#cab' : ''}\n\nДа, дому 3D`);
          return json(res, { ok: true, code: c, sent: !!sent }), true;
        }
        if (p === '/api/crm/viz/void' && M === 'POST') return credits.voidCode(d.code) ? json(res, { ok: true }) : send(res, 409, { ok: false, error: 'Код уже активирован или не найден' }), true;
        if (p === '/api/crm/viz/grant' && M === 'POST') {
          const x = users().find(q => q.email === str(d.email, 120).toLowerCase() && q.role !== 'staff'), n = Math.round(+d.n || 0);
          if (!x) return send(res, 404, { ok: false, error: 'Пользователь с такой почтой не найден' }), true;
          if (!n || Math.abs(n) > 1000) return send(res, 400, { ok: false, error: 'Укажите количество' }), true;
          credits.add(x.id, n, 'grant', '', u.name, str(d.note, 200) || (n > 0 ? 'Начислено менеджером' : 'Списано менеджером'));
          return json(res, { ok: true, balance: credits.balance(x.id) }), true;
        }
        if (p === '/api/crm/viz/settings' && M === 'PUT') { if (!can()) return send(res, 403, { ok: false, error: 'Цены меняет администратор' }), true; return json(res, credits.saveSettings(d)), true; }
        return send(res, 404, { ok: false }), true;
      }
      /* демо-наполнение каталога: сколько карточек, добавить, удалить все */
      if (p.startsWith('/api/crm/demo')) {
        if (!demo) return send(res, 501, { ok: false }), true;
        if (p === '/api/crm/demo' && M === 'GET') return json(res, demo.counts()), true;
        if (!can()) return send(res, 403, { ok: false, error: 'Демо-карточки добавляет и удаляет администратор' }), true;
        if (p === '/api/crm/demo/seed' && M === 'POST') return json(res, demo.seed()), true;
        if (p === '/api/crm/demo/purge' && M === 'POST') return json(res, demo.purge()), true;
        return send(res, 404, { ok: false }), true;
      }
      // удалить карточку компании или архитектора; учётные записи компании становятся обычными
      if (parts[2] === 'company' && parts[3] && M === 'DELETE') {
        if (!can()) return send(res, 403, { ok: false, error: 'Удаляет администратор' }), true;
        const cs = companies(), c = cs.find(x => x.id === parts[3]); if (!c) return send(res, 404, { ok: false }), true;
        writeJSON(COMP, cs.filter(x => x.id !== c.id));
        const us = users(); let ch = false;
        us.forEach(x => { if (x.companyId === c.id) { delete x.companyId; if (x.role === 'company') x.role = 'user'; ch = true; } });
        const keep = us.filter(x => !(x.demo && x.id === c.id));
        if (ch || keep.length !== us.length) writeJSON(USERS, keep);
        return json(res, { ok: true }), true;
      }
      if (p === '/api/crm/company-asks' && M === 'GET') {
        const out = [];
        for (const c of companies()) for (const a of (c.asks || [])) out.push({ companyId: c.id, company: c.name, city: c.city, phone: c.phone, ask: a });
        return send(res, 200, out.sort((x, y) => String(y.ask.at).localeCompare(String(x.ask.at))).slice(0, 100)), true;
      }
      if (p === '/api/crm/company-ask' && M === 'POST') {
        const d = await body(req, 20e3), cs = companies(), c = cs.find(x => x.id === str(d.companyId, 40));
        const a = c && (c.asks || []).find(x => x.id === str(d.askId, 40));
        if (!c || !a) return send(res, 404, { ok: false }), true;
        const text = str(d.reply, 2000); if (!text) return send(res, 400, { ok: false, error: 'Пустой ответ' }), true;
        a.replies = (a.replies || []).concat({ from: 'manager', text, at: now() });
        writeJSON(COMP, cs);
        if (a.bxId) await integrations.bxComment(a.bxId, 'Ответ платформы «Да, дому 3D»: ' + text);
        integrations.notify('askreply', { name: c.name, phone: c.phone, comment: text });
        return send(res, 200, { ok: true }), true;
      }
      if (p === '/api/crm/company-access' && M === 'POST') {
        const d = await body(req, 10e3);
        return send(res, 200, companyAccess(str(d.companyId, 40))), true;
      }
      if (p === '/api/crm/partner-requests' && M === 'GET') return send(res, 200, readJSON(path.join(DATA, 'partner-requests.json'), [])), true;
      if (p.startsWith('/api/crm/partner-request/') && M === 'POST') {
        const id = str(p.split('/').pop(), 40), d = await body(req, 10e3), f = path.join(DATA, 'partner-requests.json'), list = readJSON(f, []);
        const it = list.find(x => x.id === id); if (!it) return send(res, 404, { ok: false }), true;
        if (d.action === 'approve') {
          const cl = readJSON(path.join(DATA, 'companies.json'), []);
          const cid = 'c' + Date.now().toString(36);
          cl.push({ id: cid, status: 'pending', at: new Date().toISOString(), type: it.type, name: it.name, city: it.city, regions: [it.city], materials: [], classes: [], rating: null, reviews: 0, phone: it.phone, email: it.email, about: it.about || '', site: '', tg: '', inn: '', priceFrom: null, since: null, escrow: false, banks: [], accounts: [] });
          writeJSON(path.join(DATA, 'companies.json'), cl);
          const acc = companyAccess(cid);
          return send(res, 200, { ok: true, access: acc }), true;
        }
        writeJSON(f, list.filter(x => x.id !== id));
        return send(res, 200, { ok: true }), true;
      }
      if (p === '/api/crm/companies' && M === 'GET') {
        const accs = users().filter(x => x.role === 'company');
        return json(res, companies().map(c => Object.assign({}, c, { accounts: accs.filter(a => a.companyId === c.id).map(a => a.email) }))), true;
      }
      if (parts[2] === 'company' && parts[3] && M === 'POST') {
        if (!can('manager')) return send(res, 403, { ok: false }), true;
        const d = await body(req, 20e3), cs = companies(), c = cs.find(x => x.id === parts[3]); if (!c) return send(res, 404, { ok: false }), true;
        const was = c.status;
        if (['pending', 'approved', 'rejected'].includes(d.status)) c.status = d.status;
        if (d.rating != null) c.rating = Math.max(0, Math.min(5, +d.rating)) || null;
        if (Array.isArray(d.classes)) c.classes = d.classes.filter(k => ['eco', 'comfort', 'premium'].includes(k));
        if (d.cities != null || d.banks != null || d.escrow != null) Object.assign(c, profile(Object.assign({ cities: c.cities || c.regions, banks: c.banks, escrow: c.escrow }, d)));
        writeJSON(COMP, cs);
        if (was !== 'approved' && c.status === 'approved') users().filter(a => a.companyId === c.id).forEach(a => mail(a.email, 'Компания проверена — заявки открыты', `«${c.name}» прошла проверку. Запросы на расчёт будут приходить на эту почту и в кабинет: ${site()}/#company`));
        return json(res, c), true;
      }
      if (p === '/api/crm/prices') {
        if (M === 'GET') return json(res, readJSON(PRICES, { prices: {} })), true;
        if (M === 'PUT') {
          if (!can('estimator')) return send(res, 403, { ok: false, error: 'Цены правит сметчик' }), true;
          const d = await body(req, 200e3), out = {};
          Object.entries(d.prices || {}).forEach(([k, v]) => { if (/^\w+$/.test(k) && v) out[k] = { m: Math.max(0, +v.m || 0), w: Math.max(0, +v.w || 0) }; });
          writeJSON(PRICES, { prices: out, updatedAt: now(), by: u.name });
          return json(res, { ok: true }), true;
        }
      }
      if (p === '/api/crm/settings') {
        if (M === 'GET') return json(res, settings()), true;
        if (M === 'PUT') { if (!can()) return send(res, 403, { ok: false }), true; const d = await body(req, 20e3), g = d.grid || {}; writeJSON(SETTINGS, { grid: { cold: +g.cold || 0, warm: +g.warm || 0, hot: +g.hot || 0 } }); return json(res, settings()), true; }
      }
      if (p === '/api/crm/outbox') return json(res, readJSON(OUTBOX, [])), true;
      if (p === '/api/crm/staff') {
        if (M === 'GET') return json(res, users().filter(x => x.role === 'staff').map(staffPub)), true;
        if (M === 'POST') { if (!can()) return send(res, 403, { ok: false }), true; return createStaff(await body(req, 20e3), res), true; }
      }
      return send(res, 404, { ok: false }), true;
    } catch (e) { console.error(e); send(res, 400, { ok: false, error: 'Ошибка запроса' }); return true; }
  };

  function createStaff(d, res) {
    const email = str(d.email, 120).toLowerCase(), role = ['admin', 'estimator', 'manager', 'marketer'].includes(d.staffRole) ? d.staffRole : 'manager';
    if (!/@/.test(email) || String(d.password || '').length < 8) return send(res, 400, { ok: false, error: 'Почта и пароль от 8 символов' });
    const list = users(); let u = list.find(x => x.email === email);
    if (!u) { const salt = crypto.randomBytes(16).toString('hex'); u = { id: 'u' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), email, salt, pass: hash(d.password, salt), at: now() }; list.push(u); }
    u.name = str(d.name || u.name || email, 100); u.role = 'staff'; u.staffRole = role;
    writeJSON(USERS, list); send(res, 200, { ok: true, user: staffPub(u) });
  }
};
