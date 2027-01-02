/* Публичные страницы для поиска и нейросетей: услуги, блог, «О нас», контакты, политика и любые страницы из CMS.
   Сервер отдаёт готовый HTML (без JS) с микроразметкой schema.org (JSON-LD), хлебными крошками, canonical и Open Graph,
   а также sitemap.xml, robots.txt (поисковые и ИИ-боты разрешены) и llms.txt — краткое описание сайта для языковых моделей.
   Тексты и SEO правит маркетолог в CRM (раздел «Контент»), исходные — в content.js. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

const PUB = require('./project-public.js'), CT = require('./js/clean-text.js');
module.exports = function pages(ctx) {
  const { send, PUBLIC_URL, ROOT, DATA } = ctx;
  const C = require('./content.js');
  // настройки бренда — те же, что у конструктора (js/config.js)
  const cfg = (() => { const sb = { window: {} }; sb.DK = sb.window.DK = {}; try { vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8'), sb); } catch (e) { /* по умолчанию */ } return sb.window.DK.CONFIG || { brand: 'Да! Дому', owner: {} }; })();
  const store = ctx.cms || require('./cms-store.js')(DATA, C, cfg);
  const BRAND = cfg.brand || 'Да! Дому';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const base = (req) => { const h = req && req.headers || {}, host = h['x-forwarded-host'] || h.host || 'localhost'; const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host); const proto = (h['x-forwarded-proto'] || (local ? 'http' : 'https')).split(',')[0].trim(); return PUBLIC_URL || (proto + '://' + host); };
  const fmtDate = (d) => new Date(String(d).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
  /* код онлайн-консультанта (например, Битрикс24) из CRM → Интеграции; только <script> и <iframe>, без javascript: */
  const chatCode = () => { const c = String((((readJ(path.join(DATA, 'integrations.json'), {}).chat) || {}).code) || '').slice(0, 6000); if (!c || /javascript:/i.test(c.replace(/[\s"']/g, ''))) return ''; const keep = []; const re = /<(script|iframe)\b[^>]*>([\s\S]*?<\/\1>)?/gi; let m; while ((m = re.exec(c)) && keep.length < 6) keep.push(m[0]); return keep.join('\n'); };
  const pub = (r) => r.status === 'published';
  const day = (r) => String(r.updatedAt || C.UPDATED).slice(0, 10);

  /* разметка из редактора: только безопасные теги и атрибуты */
  const TAGS = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'b', 'strong', 'i', 'em', 'u', 's', 'a', 'br', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'img', 'figure', 'figcaption', 'span', 'code', 'pre', 'hr', 'sub', 'sup', 'mark', 'div']);
  const ATTR = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'target', 'rel', 'loading', 'width', 'height']);
  function clean(html) {
    return String(html || '').replace(/<(script|style|iframe|object|embed|form)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag, attrs) => {
        tag = tag.toLowerCase(); if (!TAGS.has(tag)) return '';
        if (m[1] === '/') return `</${tag}>`;
        const out = []; attrs.replace(/([a-z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi, (q, n, _v, a, b, c) => {
          n = n.toLowerCase(); const v = a != null ? a : b != null ? b : c; if (!ATTR.has(n)) return q;
          if ((n === 'href' || n === 'src') && /^\s*(javascript|vbscript):/i.test(v)) return q;
          if (/^\s*data:/i.test(v) && !(n === 'src' && /^\s*data:image\/(png|jpe?g|webp|gif);/i.test(v))) return q;
          out.push(`${n}="${esc(v)}"`); return q;
        });
        return `<${tag}${out.length ? ' ' + out.join(' ') : ''}>`;
      });
  }
  const url = (u) => /^(https?:\/\/|\/|#|mailto:|tel:|data:(image\/(png|jpe?g|webp|gif)|audio\/|video\/))/i.test(String(u || '')) ? esc(u) : '#';
  function video(u) {
    u = String(u || ''); let m;
    if ((m = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/.exec(u))) return `https://www.youtube.com/embed/${m[1]}`;
    if ((m = /rutube\.ru\/video\/([\w]+)/.exec(u))) return `https://rutube.ru/play/embed/${m[1]}`;
    if ((m = /vk(?:video)?\.(?:com|ru)\/video(-?\d+)_(\d+)/.exec(u))) return `https://vk.com/video_ext.php?oid=${m[1]}&id=${m[2]}`;
    return '';
  }

  /* ---------- иконки и логотип бренда «Да! Дому» ---------- */
  const ICONS = {};
  try { fs.readdirSync(path.join(ROOT, 'brand', 'icons')).filter(f => f.endsWith('.svg')).forEach(f => { const m = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(fs.readFileSync(path.join(ROOT, 'brand', 'icons', f), 'utf8')); if (m) ICONS[f.slice(0, -4)] = m[1].replace(/\s*\n\s*/g, ''); }); } catch (e) { /* без иконок */ }
  const ic = (n, s) => `<svg class="ic" width="${s || 20}" height="${s || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const LOGO = (h) => `<img src="/brand/logo-horizontal.svg?v=9" alt="${esc(BRAND)}" height="${h}" class="logo-img">`;
  // фон «сетка и узлы»: узел — точка Ø 10 на пересечении сетки 64 px
  const nodes = (list) => list.map(([x, y, c]) => `<i class="node" style="left:${x * 64 - 5}px;top:${y * 64 - 5}px;background:var(--ld-${c})"></i>`).join('');
  const SERVICE_ICON = { 'konstruktor-doma': 'layout-grid', 'podbor-stroitelnoj-kompanii': 'users', 'eskiznyj-proekt': 'file-text', 'raschet-stoimosti-doma': 'calculator', 'dlya-stroitelnyh-kompanij': 'building-2', 'dorabotka-eskiza-arhitektorom': 'compass' };
  const navA = (href, key, cur, t) => `<a href="${href}"${cur === key ? ' aria-current="page"' : ''}>${t}</a>`;
  const header = (cur) => { const S = store.site();
    const phoneHtml = S.phone ? `<a class="top-phone" href="tel:${esc(String(S.phone).replace(/[^\d+]/g, ''))}">${esc(S.phone)}</a>` : `<a class="top-phone" href="/uslugi/#finConsult">Консультация</a>`;
    return `<header class="site-top"><div class="wrap">
  <div class="top-l"><a class="logo" href="/" aria-label="${esc(BRAND)} — на главную">${LOGO(38)}</a>${phoneHtml}</div>
  <nav class="site-nav" id="siteNav" aria-label="Разделы">${navA('/#project', 'project', cur, 'Конструктор')}${navA('/proekty/', 'proekty', cur, 'Готовые проекты')}${navA('/uslugi/', 'uslugi', cur, 'Услуги и цены')}${navA('/#how', 'how', cur, 'Как это работает')}${navA('/blog/', 'blog', cur, 'Блог')}<a href="/uslugi/dlya-stroitelnyh-kompanij/" class="only-mobile">Строителям и архитекторам</a></nav>
  <div class="top-r"><details class="cab"><summary class="btn ghost sm">${ic('user', 16)}Кабинет</summary><div class="cab-menu"><a href="/#cab">Для клиентов</a><a href="/#company">Для строительных компаний</a><a href="/#cab">Для архитекторов</a><a href="/crm.html">Вход для сотрудников</a></div></details>
  <a class="btn primary sm hdr-cta-link" href="/#project">Собрать дом бесплатно</a>
  <button class="nav-burger" type="button" data-burger aria-controls="siteNav" aria-expanded="false" aria-label="Открыть меню"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>
</div></header>`; };

  function footer() {
    const S = store.site(), extra = store.all().filter(r => r.custom && r.inMenu && pub(r));
    const soc = [['vk', 'ВКонтакте'], ['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['max', 'MAX'], ['youtube', 'YouTube'], ['dzen', 'Дзен']].filter(([k]) => S[k]).map(([k, n]) => `<a href="${url(S[k])}" rel="noopener" target="_blank">${n}</a>`).join('');
    const legalLine = S.legal && S.legal !== 'Служба подбора' ? S.legal : '';
    return `<footer class="site-foot"><div class="foot-grid">
  <div><a class="logo" href="/">${LOGO(32)}</a>
    <p>${esc(S.footerNote || '— бесплатный онлайн-конструктор эскиза частного дома с 3D, ориентиром стоимости тёплого контура и сопровождением до выбора строителя.')}</p>${soc ? `<div class="soc">${soc}</div>` : ''}</div>
  <div><h4>Сервис</h4><a href="/#project">Конструктор дома</a><a href="/uslugi/">Услуги и цены</a><a href="/uslugi/podbor-stroitelnoj-kompanii/">Подбор подрядчика</a><a href="/uslugi/eskiznyj-proekt/">Эскизный проект</a><a href="/uslugi/raschet-stoimosti-doma/">Расчёт стоимости</a><a href="/proekty/">Каталог проектов</a></div>
  <div><h4>Партнёрам</h4><a href="/uslugi/dlya-stroitelnyh-kompanij/">Строительным компаниям</a><a href="/#company">Кабинет компании</a><a href="/#join">Регистрация исполнителя</a><a href="/#cab">Архитекторам</a></div>
  <div><h4>Информация</h4><a href="/blog/">Блог</a><a href="/#how">Как это работает</a><a href="/o-nas/">О нас</a><a href="/dokumenty/">Документы и реквизиты</a><a href="/kontakty/">Контакты</a>${extra.map(r => `<a href="${r.path}">${esc(r.name || r.title)}</a>`).join('')}<a href="/politika/">Политика обработки персональных данных</a><a href="/dokumenty/oferta-programma-rekomendacij/">Публичная оферта — Программа рекомендаций</a></div>
  <div><h4>Контакты</h4>${S.phone ? `<a href="tel:${esc(S.phone.replace(/[^\d+]/g, ''))}">${esc(S.phone)}</a>` : ''}${S.email ? `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>` : ''}<span>${esc(S.city)}</span>${S.address ? `<span>${esc(S.address)}</span>` : ''}${S.hours ? `<span>${esc(S.hours)}</span>` : ''}${legalLine ? `<span>${esc(legalLine)}${S.inn ? ', ИНН ' + esc(S.inn) : ''}</span>` : ''}${!S.phone && !S.email ? '<a href="/uslugi/#finConsult">Оставить заявку</a>' : ''}</div>
</div><div class="foot-legal">© ${new Date().getFullYear()} ${esc(legalLine && legalLine !== BRAND ? legalLine + ' · ' + BRAND : BRAND)}${!legalLine && S.inn ? ', ИНН ' + esc(S.inn) : ''}. Расчёты на сайте — предварительные и не заменяют проект. Пролёты, котельная и отступы проверяются упрощённо.</div></footer>`;
  }

  /* ---------- микроразметка ---------- */
  function org(b) {
    const S = store.site(), o = { '@type': 'Organization', '@id': b + '/#org', name: BRAND, url: b + '/', logo: b + '/brand/icon-512.png', slogan: cfg.slogan, description: C.about.desc };
    if (S.phone) o.telephone = S.phone; if (S.email) o.email = S.email;
    if (S.address || S.city) o.address = { '@type': 'PostalAddress', addressLocality: S.city, streetAddress: S.address || undefined, addressCountry: 'RU' };
    const same = ['vk', 'telegram', 'youtube', 'dzen'].map(k => S[k]).filter(Boolean); if (same.length) o.sameAs = same;
    return o;
  }
  const crumbs = (b, items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: b + it[1] })) });
  const crumbHtml = (items) => `<nav class="crumbs" aria-label="Хлебные крошки">${items.map((it, i) => i < items.length - 1 ? `<a href="${it[1]}">${esc(it[0])}</a>` : `<span>${esc(it[0])}</span>`).join(ic('chevron-right', 14))}</nav>`;
  const faqsOf = (r) => (r.blocks || []).filter(b => b.t === 'faq').flatMap(b => b.items || []).filter(x => x.q && x.a);
  const faqLd = (r) => { const f = faqsOf(r); return f.length ? { '@type': 'FAQPage', mainEntity: f.map(x => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: String(x.a).replace(/<[^>]+>/g, '') } })) } : null; };
  const banner = (title, text, btn, href, btn2, href2) => `<aside class="cta-box"><div class="grid-bg">${nodes([[11, 1, 'cyan'], [14, 2, 'blue'], [16, 1, 'orange'], [13, 3, 'coral']])}</div><div class="cta-in"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}<div class="row">${btn ? `<a class="btn secondary" href="${url(href || '/')}">${esc(btn)}</a>` : ''}${btn2 ? `<a class="btn link-inv" href="${url(href2 || '/')}">${esc(btn2)} ${ic('arrow-right', 16)}</a>` : ''}</div></div></aside>`;
  const cta = banner('Найдите проект или создайте свой', 'Настройте планировку в конструкторе — оценка стоимости тёплого контура пересчитается автоматически.', 'Открыть конструктор', '/', 'Подобрать подрядчика', '/#lead');

  /* ---------- блоки ---------- */
  // {{контакты}}, {{телефон}}, {{почта}}, {{адрес}} в тексте — из настроек сайта
  function vars(html) {
    const S = store.site(), tel = S.phone ? `<a href="tel:${esc(S.phone.replace(/[^\d+]/g, ''))}">${esc(S.phone)}</a>` : '', mail = S.email ? `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>` : '';
    return html.replace(/<p>\s*\{\{контакты\}\}\s*<\/p>/g, () => contactsHtml()).replace(/\{\{контакты\}\}/g, () => contactsHtml())
      .replace(/\{\{телефон\}\}/g, tel).replace(/\{\{почта\}\}/g, mail).replace(/\{\{адрес\}\}/g, esc([S.city, S.address].filter(Boolean).join(', ')));
  }
  function contactsHtml(title) {
    const S = store.site();
    return `${title ? `<h2>${esc(title)}</h2>` : ''}<ul class="contacts">${S.phone ? `<li>Телефон: <a href="tel:${esc(S.phone.replace(/[^\d+]/g, ''))}">${esc(S.phone)}</a></li>` : ''}${S.email ? `<li>Почта: <a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li>` : ''}<li>Город: ${esc(S.city)}</li>${S.address ? `<li>Адрес: ${esc(S.address)}</li>` : ''}${S.hours ? `<li>Часы работы: ${esc(S.hours)}</li>` : ''}<li>Заявка на подбор строителя: <a href="/#lead">форма на сайте</a></li></ul>`;
  }
  function block(b) {
    const h = (t) => t ? `<h2>${esc(t)}</h2>` : '';
    switch (b.t) {
      case 'text': return `<div class="b-text">${vars(clean(b.html))}</div>`;
      case 'audio': return b.src ? `<figure class="b-audio"><audio controls preload="none" src="${url(b.src)}"></audio>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>` : '';
      case 'code': return b.code ? `<pre class="b-code"><code>${esc(b.code)}</code></pre>` : '';
      case 'links': { const it = (b.items || []).map(x => store.get(x.path)).filter(r => r && pub(r)); return it.length ? `${h(b.title || 'Читайте также')}<div class="cards">${it.map(r => `<a class="card" href="${r.path}"><h3>${esc(r.name || r.title)}</h3>${r.desc ? `<p>${esc(r.desc)}</p>` : ''}</a>`).join('')}</div>` : ''; }
      case 'hero': return `<section class="b-hero"${b.img ? ` style="--img:url('${url(b.img)}')"` : ''}><div><h2>${esc(b.title)}</h2>${b.text ? `<p>${esc(b.text)}</p>` : ''}${b.btn ? `<a class="btn secondary" href="${url(b.href || '/')}">${esc(b.btn)}</a>` : ''}</div></section>`;
      case 'image': return b.src ? `<figure class="b-img"><img src="${url(b.src)}" alt="${esc(b.alt)}" loading="lazy">${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>` : '';
      case 'gallery': return `<div class="b-gal">${(b.items || []).filter(x => x.src).map(x => `<figure><img src="${url(x.src)}" alt="${esc(x.alt)}" loading="lazy">${x.alt ? `<figcaption>${esc(x.alt)}</figcaption>` : ''}</figure>`).join('')}</div>`;
      case 'cards': return `${h(b.title)}<div class="cards">${(b.items || []).map(x => `<${x.href ? `a href="${url(x.href)}"` : 'div'} class="card">${x.title ? `<h3>${esc(x.title)}</h3>` : ''}${x.text ? `<p>${esc(x.text)}</p>` : ''}</${x.href ? 'a' : 'div'}>`).join('')}</div>`;
      case 'steps': return `${h(b.title)}<ol class="b-steps">${(b.items || []).map(x => `<li><b>${esc(x.title)}</b>${x.text ? `<span>${esc(x.text)}</span>` : ''}</li>`).join('')}</ol>`;
      case 'faq': return (b.items || []).length ? `<section class="faq">${h(b.title || 'Частые вопросы')}${b.items.map(x => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}</section>` : '';
      case 'cta': return banner(b.title, b.text, b.btn, b.href, b.btn2, b.href2);
      case 'quote': return `<blockquote class="b-quote"><p>${esc(b.text)}</p>${b.author ? `<cite>${esc(b.author)}</cite>` : ''}</blockquote>`;
      case 'video': { if (b.file) return `<figure class="b-video"><video controls preload="metadata" src="${url(b.file)}"></video>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`; const v = video(b.url); return v ? `<figure class="b-video"><iframe src="${esc(v)}" title="${esc(b.caption || 'Видео')}" loading="lazy" allowfullscreen></iframe>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>` : ''; }
      case 'table': { const rows = String(b.rows || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(r => r.some(Boolean)); if (!rows.length) return '';
        return `${h(b.title)}<div class="b-table"><table><thead><tr>${rows[0].map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
      case 'columns': return `<div class="b-cols"><div>${vars(clean(b.left))}</div><div>${vars(clean(b.right))}</div></div>`;
      case 'button': return `<p class="b-btn"><a class="btn ${b.style === 'gold' ? 'primary' : 'secondary'}" href="${url(b.href || '/')}">${esc(b.text || 'Подробнее')}</a></p>`;
      case 'divider': return '<hr class="b-hr">';
      case 'contacts': return contactsHtml(b.title);
      case 'html': return String(b.code || '');
      case 'constructor': return cta;
      default: return '';
    }
  }
  const blocksHtml = (r) => (r.blocks || []).map(block).join('\n');
  // стандартный призыв — только если в странице нет своего
  const ctaOf = (r) => (r.blocks || []).some(b => b.t === 'cta' || b.t === 'constructor') ? '' : cta;
  const words = (r) => (r.lead + ' ' + (r.blocks || []).map(b => b.html || b.text || b.left || '').join(' ')).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

  /* ---------- страница ---------- */
  function page(req, r, o) {
    const b = base(req), canon = b + r.path, S = store.site();
    const title = r.seoTitle || `${r.title} — ${BRAND}`, desc = r.desc || r.lead || '';
    const og = r.ogImage || r.cover || '/img/og.jpg';
    const ld = { '@context': 'https://schema.org', '@graph': [org(b), { '@type': 'WebSite', '@id': b + '/#site', url: b + '/', name: BRAND, inLanguage: 'ru-RU', publisher: { '@id': b + '/#org' } }].concat(o.ld || [], [faqLd(r)]).filter(Boolean) };
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${r.keywords ? `<meta name="keywords" content="${esc(r.keywords)}">` : ''}<link rel="canonical" href="${esc(canon)}">
<meta property="og:type" content="${r.kind === 'post' ? 'article' : 'website'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canon)}"><meta property="og:site_name" content="${esc(BRAND)}"><meta property="og:locale" content="ru_RU"><meta property="og:image" content="${esc(/^https?:/.test(og) ? og : b + og)}">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="${r.noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large, noai, noimageai'}">
${S.yandexVerify ? `<meta name="yandex-verification" content="${esc(S.yandexVerify)}">` : ''}${S.gsc ? `<meta name="google-site-verification" content="${esc(S.gsc)}">` : ''}
<link rel="icon" href="/brand/favicon-32.png?v=9" type="image/png"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png?v=9"><meta name="theme-color" content="#1099E5">
<link rel="stylesheet" href="/brand/ld.css?v=3">
<link rel="stylesheet" href="/css/pages.css"><link rel="stylesheet" href="/css/ux-base.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>${metrika(S)}${social(S, true)}</head>
<body>${o.draft ? '<div class="draft-bar">Предпросмотр — страница ещё не опубликована</div>' : ''}${header(o.cur)}<main class="page${o.wide ? ' wide' : ''}">${o.hero || ''}<div class="wrap">${o.body}</div></main>${footer()}${chatCode()}<script src="/js/clean-text.js"></script><script src="/js/analytics.js"></script><script src="/js/site-menu.js"></script></body></html>`;
  }
  // окно подписки на соцсети: ссылки и тексты из «Настроек сайта»
  const SOC = [['vk', 'ВКонтакте'], ['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['max', 'MAX'], ['youtube', 'YouTube'], ['dzen', 'Дзен']];
  const social = (S, withJs) => {
    const links = SOC.filter(([k]) => /^https?:\/\//i.test(S[k] || '')).map(([k, n]) => ({ k, n, u: S[k] }));
    if (!links.length || S.socialPopup === '0') return '';
    const cfg = { on: true, links, title: S.socialTitle || '', text: S.socialText || '', delay: +S.socialDelay || 30 };
    return `<script>window.__SOCIAL=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script>` + (withJs ? '<script src="/js/social.js" defer></script>' : '');
  };
  const metrika = (S) => /^\d{5,12}$/.test(String(S.metrika || '')) ? `<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");window.__YM_ID=${S.metrika};ym(${S.metrika},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});</script>` : '';

  const list = (kind) => store.all().filter(r => r.kind === kind && pub(r));
  const posts = () => list('post').filter(r => !r.lk).sort((a, c) => String(c.date || '').localeCompare(String(a.date || '')));
  /* hero: градиент белый → soft поверх сетки с узлами */
  const HERO_NODES = [[2, 1, 'cyan'], [9, 1, 'blue'], [5, 2, 'navy'], [1, 3, 'orange'], [12, 2, 'coral'], [16, 1, 'cool-gray'], [18, 3, 'cyan']];
  const hero = (items, title, lead) => `<section class="hero"><div class="grid-bg">${nodes(HERO_NODES)}</div><div class="wrap">${crumbHtml(items)}<h1>${esc(title)}</h1>${lead ? `<p class="sub">${esc(lead)}</p>` : ''}</div></section>`;
  const head = (items, r) => `${crumbHtml(items)}<h1>${esc(r.title)}</h1><span class="accent-line" aria-hidden="true"></span>${r.lead ? `<p class="lead">${esc(r.lead)}</p>` : ''}`;
  const more = (t) => `<span class="more">${t || 'Подробнее'} ${ic('arrow-right', 16)}</span>`;
  const postCard = (p) => `<a class="card post" href="${p.path}"><div class="thumb">${p.cover ? `<img src="${url(p.cover)}" alt="" loading="lazy">` : `<span class="thumb-grid">${ic('file-text', 28)}</span>`}</div><div class="card-body">${p.date ? `<time datetime="${esc(p.date)}">${fmtDate(p.date)}</time>` : ''}<h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>${more('Читать')}</div></a>`;

  function render(req, r, draft) {
    const b = base(req);
    if (r.path === '/uslugi/') {
      const A = require('./js/akrates.js'), R6 = require('./js/roadmap6.js').STAGES;
      const U = r.path.slice(0, -1);
      const svcUrl = (pref) => { const s = (C.services || []).find(x => x.slug.indexOf(pref) === 0); return U + '/' + (s ? s.slug : '') + '/'; };
      const optsReg = A.GROUPS.map(g => '<optgroup label="' + esc(g.grp) + '">' + g.items.map(x => '<option value="' + esc(x.n) + '"' + (x.n === 'Пермский край' ? ' selected' : '') + '>' + esc(x.n) + '</option>').join('') + '</optgroup>').join('');
      const rateRows = A.GROUPS.map(g => '<tr><td colspan="3" style="background:#EEF1F9;color:#19317B"><b>' + esc(g.grp) + '</b></td></tr>' + g.items.map(it => '<tr><td>' + esc(it.n) + '</td><td><b>' + it.rate.toLocaleString('ru-RU') + ' ₽/м²</b></td><td>' + esc(it.rng) + (it.flag === 2 ? ' · не типичная ставка' : '') + '</td></tr>').join('')).join('');
      const heroTitle = 'Услуги и цены для подготовки к строительству';
      const heroLead = 'Понятные цены и конкретный результат каждой услуги. Можно сделать самому бесплатно или выбрать помощь на нужном этапе.';

      const cards = [
        { t: 'Эскизный проект дома в PDF', price: '2 990 ₽', sub: 'просмотр онлайн бесплатно', res: 'Комплект 13 листов А3: планы с размерами и экспликацией, фасады, разрез и 3D-виды.', who: 'Показать дом архитектору или строителям до сметы', href: svcUrl('eskiz') },
        { t: 'Проверка эскиза архитектором', price: '14 900 ₽', sub: 'правки по отдельному объёму', res: 'Письменные замечания и рекомендации специалиста по вашему эскизу.', who: 'Когда план готов и нужна экспертная проверка', href: svcUrl('dor') },
        { t: 'Подбор строительной компании', price: '2 990 / 25 870 ₽', sub: 'рассылка и отчёт или сопровождение', res: 'Несколько предложений в единой таблице: состав работ, сроки, исключения и договоры.', who: 'Найти подрядчика в вашем регионе без хаоса в звонках', href: svcUrl('pod') },
        { t: 'Расчёт стоимости строительства', price: '0 ₽ в конструкторе', sub: 'предварительный ориентир', res: 'Вилка цены тёплого контура по вашей планировке с прозрачным перечнем того, что входит.', who: 'Оценить бюджет до коммерческих предложений', href: svcUrl('raschet') },
        { t: 'Проект для строительства (АКР)', price: 'Ставка по региону', sub: 'зависит от региона и сложности', res: 'Рабочие архитектурно-конструктивные решения под условия вашего участка.', who: 'Подготовить дом к стройке у подрядчика', href: '#orient-plot' },
      ];
      const hubGrid = `<section class="us-sec" style="margin-top:20px" aria-label="Услуги и цены"><div class="hub-grid">${cards.map(c => `<article class="hub-card"><h3>${esc(c.t)}</h3><div class="hub-price">${esc(c.price)}</div><div class="hub-for">${esc(c.sub)}</div><p>${esc(c.res)}</p><p class="hub-for"><b>Кому подходит:</b> ${esc(c.who)}</p><div class="hub-act"><a class="btn primary sm" href="${c.href}">Подробнее и заказать</a></div></article>`).join('')}</div></section>`;

      const tarify = `<section class="us-sec" id="tarify"><h2>Сравнение способов работы</h2><p>Переключатель подсвечивает нужный путь: что вы делаете сами бесплатно и где подключается сервис.</p>
        <div class="seg-switch" data-help-switch data-help-target="hubCmp" role="group" aria-label="Что подсветить в таблице"><button type="button" data-mode="self" aria-pressed="false">Сделать самому</button><button type="button" data-mode="help" aria-pressed="true">Нужна помощь</button></div>
        <div class="cmp-wrap"><table class="cmp-tbl" id="hubCmp"><thead><tr><th>Этап работы</th><th data-col-self>Сделать самому</th><th data-col-help>С помощью сервиса</th></tr></thead><tbody>
          <tr><td><b>1. Эскиз и планировка</b></td><td data-col-self class="dimmed">Конструктор — 0 ₽, без регистрации</td><td data-col-help>Бесплатная консультация менеджера на старте — 0 ₽</td></tr>
          <tr><td><b>2. Бюджет и участок</b></td><td data-col-self class="dimmed">3D, посадка на участок и ориентир тёплого контура — 0 ₽</td><td data-col-help>Консультация по исходным данным участка — 0 ₽</td></tr>
          <tr><td><b>3. Проверка и материалы</b></td><td data-col-self class="dimmed">Просмотр эскиза и PNG — 0 ₽ · выгрузка PDF — 2 990 ₽</td><td data-col-help>PDF — 2 990 ₽ · проверка архитектором (замечания и рекомендации) — 14 900 ₽</td></tr>
          <tr><td><b>4. Проект для стройки</b></td><td data-col-self class="dimmed">Свой архитектор или проектировщик — цена по вашему договору</td><td data-col-help>АКР по ставке региона (ориентир по открытым прайсам: от 700 ₽/м²; выберите свой регион в калькуляторе ниже)</td></tr>
          <tr><td><b>5. Выбор строителя</b></td><td data-col-self class="dimmed">Самостоятельные запросы расчётов — 0 ₽</td><td data-col-help>Рассылка проекта и отчёт — 2 990 ₽ · сопровождение выбора — 25 870 ₽</td></tr>
          <tr><td><b>6. Договор и стройка</b></td><td data-col-self class="dimmed">Договор напрямую с выбранным подрядчиком</td><td data-col-help>Содействие по документам и ипотечной последовательности — состав и цена фиксируются до заказа</td></tr>
        </tbody></table></div></section>`;

      const roadCards = R6.map(st => `<article class="us-card" id="etap-${st.n}"><span style="font:700 12px Montserrat,sans-serif;color:#006BB6">ЭТАП ${String(st.n).padStart(2, '0')}</span><h3 style="margin:4px 0 6px">${esc(st.t)}</h3><p><b>Результат:</b> ${esc(st.result)}</p><p style="font-size:13.5px;color:#3B4150">Самостоятельно: ${esc(st.priceSelf)}<br>С сервисом: ${esc(st.priceHelp)}</p>${st.n === 4 ? '<p class="price">Ставка проекта: <span class="js-akr-rate">1 020 ₽/м² (Пермский край)</span></p>' : ''}</article>`).join('');
      const roadmapSec = `<section class="us-sec" id="roadmap-steps"><h2>Единая дорожная карта — 6 этапов</h2><p class="muted">Одна и та же модель этапов на главной, в окне «Как это работает» и здесь. Результат эскизного этапа — не рабочая документация.</p><div class="us-steps">${roadCards}</div></section>`;

      const calcSec = `<section class="us-sec" id="orient-plot"><h2>Ориентир сроков проектирования и ставки проекта по региону</h2>
        <p>Выберите регион, метраж и этажность — калькулятор покажет последовательность работ с учётом климатического окна и отдельно ставку проектирования выбранного региона.</p>
        <p><b>Это пример расчёта, а не обещание конкретных дат.</b> Окончательный график и договорные сроки составляет выбранная строительная компания после изучения проекта и участка.</p></section><div id="rmRoot"></div>`;

      const detailsHtml = `<section class="us-sec"><h2>Подробные условия и методика — в сворачиваемых разделах</h2>
        <details class="us-details" id="lk-features"><summary>Что доступно в личном кабинете после регистрации</summary><ul><li>Эскизный проект PDF — 13 листов А3: просмотр онлайн бесплатно, выгрузка 2 990 ₽.</li><li>Файлы для передачи архитектору: IFC и DXF — 2 990 ₽.</li><li>Проверка эскиза архитектором — 14 900 ₽ (замечания и рекомендации).</li><li>Реалистичные визуализации — первая бесплатно при регистрации.</li><li>Расчёт условий ипотеки, консультация менеджера и приватное хранение проекта: в каталог он попадает только с вашего согласия.</li></ul></details>
        <details class="us-details" id="why-check"><summary>Почему эскиз проверяют специалисты: 9 направлений проверки</summary><p>Конструктор проверяет базовые правила, но не видит геологию и все нюансы участка. Архитектору и инженеру важно проверить:</p><ul style="columns:2;column-gap:32px"><li>соответствие планировки задачам семьи;</li><li>несущие стены, пролёты и лестницу;</li><li>размеры и расположение проёмов;</li><li>мокрые зоны, вентиляцию и инсоляцию;</li><li>рельеф и посадку дома на участок;</li><li>геологию и уровень грунтовых вод;</li><li>снеговые и ветровые нагрузки региона;</li><li>фундамент, перекрытия и кровлю;</li><li>необходимые инженерные решения.</li></ul><p><b>Проверка эскиза снижает риск ошибок на следующих этапах, но не превращает его в документацию для строительства.</b></p></details>
        <details class="us-details" id="price-diff"><summary>Предварительный ориентир и итоговая смета подрядчика — в чём разница</summary><p>В конструкторе считается ориентир стоимости тёплого контура: фундамент, стены, перекрытия, кровля, окна, входная дверь и утепление. Это удобно для сравнения планировок, но это не коммерческое предложение.</p><p>Итоговую цену называет строительная компания после расчёта по подготовленному проекту и условиям участка. Договор на строительство вы заключаете с ней напрямую.</p></details>
        <details class="us-details" id="self-or-us"><summary>Самостоятельно или с сопровождением</summary><p>Весь путь можно пройти самостоятельно: сделать эскиз в конструкторе, обратиться к своему рассчитанному архитектору и самостоятельно запросить КП у строителей. Помощь сервиса нужна точечно — на проверке эскиза, проектировании или выборе подрядчика. Каждую услугу и её цену мы фиксируем до начала работ.</p></details>
        <details class="us-details" id="all-russia"><summary>География работы и отличия регионов</summary><p>Конструктор и первичная консультация доступны по всей России. Состав специалистов, ставки проектирования, климат и логистика строительства зависят от региона, поэтому доступность конкретного сопровождения и стоимость проекта мы подтверждаем по вашему региону до заказа.</p></details>
      </section>
      <details class="us-details" id="rates-table"><summary>Таблица ориентировочных ставок АКР по регионам (${A.LIST.length} регионов)</summary><p class="muted" style="font-size:13.5px">Ориентиры по открытым публичным прайсам проектировщиков (проверка источников: 13.12.2026–02.01.2027). Это статистика публичных ставок, а не фиксированный прайс наших проектировщиков — состав работ, сложность и стоимость заказа фиксируются до начала проектирования.</p><div style="overflow:auto;background:#fff;border-radius:12px"><table style="width:100%;border-collapse:collapse;font-size:13.5px"><thead><tr style="background:#F5F6F8;text-align:left"><th style="padding:8px">Регион</th><th style="padding:8px">Ориентир ставки</th><th style="padding:8px">Диапазон / комментарий</th></tr></thead><tbody>${rateRows}</tbody></table></div></details>`;

      const finCta = `<section class="fin-cta" id="finConsult"><h2>Обсудим ваш путь от эскиза к строительству</h2>
        <p>Расскажите, на каком этапе вы находитесь: создаёте идею, уже сделали эскиз, выбрали участок, ищете проектировщика или подрядчика.</p>
        <p>На бесплатной консультации поможем выбрать следующий шаг и определить, что можно сделать самостоятельно, а что поручить специалистам.</p>
        <form id="finForm" data-service-lead data-source="Услуги — финальная форма"><label class="hp" aria-hidden="true">Сайт<input name="website" tabindex="-1" autocomplete="off"></label>
          <div class="fin-grid">
            <label>Ваше имя<input name="name" type="text" required autocomplete="name"></label>
            <label>Телефон<input name="phone" type="tel" required placeholder="+7" autocomplete="tel"></label>
            <label>Регион строительства<select name="region" id="finRegion">${optsReg}</select></label>
            <label>Этап<select name="stage" id="finStage"><option value="">Не выбран (по желанию)</option><option>Есть только идея</option><option>Создан эскиз</option><option>Есть участок</option><option>Нужен проект</option><option>Ищу подрядчика</option></select></label>
            <label style="grid-column:1/-1">Комментарий (по желанию)<textarea name="comment" rows="2" placeholder="Расскажите коротко о доме, участке или вопросе"></textarea></label>
          </div>
          <div class="fin-foot"><button class="btn primary" type="submit" style="background:#fff;color:#19317B">Получить бесплатную консультацию</button>
            <label class="fin-chk" style="display:flex;gap:10px;align-items:flex-start;color:#fff;font-size:13px;cursor:pointer"><input type="checkbox" name="agree" style="width:18px;height:18px;margin-top:2px;flex:none"><span>Даю <a href="/dokumenty/soglasie-na-obrabotku-dannyh/" target="_blank" style="color:#9CD6FF">согласие</a> на обработку персональных данных и принимаю <a href="/politika/" target="_blank" style="color:#9CD6FF">политику</a></span></label>
          </div>
          <div data-sf-err id="finErr" role="alert" style="color:#FFE08A;font-weight:600;margin-top:10px"></div>
          <div data-sf-ok class="fin-ok" hidden></div>
          <div data-retry-wrap hidden style="margin-top:10px"><button type="button" class="btn" data-retry-btn style="background:#fff;color:#19317B">Повторить отправку</button></div>
        </form>
        <p class="fin-under">Консультация ни к чему не обязывает. Согласие не отмечено заранее — вы подтверждаете его сами.</p></section>`;

      const rSeo = Object.assign({}, r, { title: heroTitle, lead: heroLead, desc: heroLead, seoTitle: 'Услуги и цены для подготовки к строительству | Да! Дому' });
      const items = [['Главная', '/'], ['Услуги и цены', r.path]];
      const scripts = '<script src="/js/config.js"></scr' + 'ipt><script src="/js/guard.js"></scr' + 'ipt><script src="/js/akrates.js"></scr' + 'ipt><script src="/js/roadmap.js"></scr' + 'ipt><script src="/js/service-forms.js"></scr' + 'ipt>';
      const hashOpen = `<script>document.querySelectorAll('details.us-details').forEach(d=>{if(location.hash&&d.id===location.hash.slice(1))d.open=true;});</scr` + `ipt>`;
      const fullBody = hubGrid + tarify + roadmapSec + calcSec + detailsHtml + finCta + scripts + hashOpen;
      return page(req, rSeo, { cur: 'uslugi', draft, wide: true, hero: hero(items, heroTitle, heroLead), ld: [crumbs(b, items), { '@type': 'ItemList', itemListElement: cards.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.t, url: b + (c.href.charAt(0) === '#' ? r.path : c.href) })) }], body: fullBody });
    }

    if (r.path === '/blog/') {
      const items = [['Главная', '/'], ['Блог', '/blog/']], ps = posts();
      return page(req, r, { cur: 'blog', draft, wide: true, hero: hero(items, r.title, r.lead), ld: [crumbs(b, items), { '@type': 'Blog', name: `Блог ${BRAND}`, url: b + '/blog/', blogPost: ps.map(p => ({ '@type': 'BlogPosting', headline: p.title, url: b + p.path, datePublished: p.date })) }],
        body: `<div class="cards">${ps.map(postCard).join('')}</div>${blocksHtml(r)}${ctaOf(r)}` });
    }
    if (r.kind === 'service' && r.path.indexOf('pod') > 0) {
      const A = require('./js/akrates.js');
      const optsReg = A.GROUPS.map(g => '<optgroup label="' + esc(g.grp) + '">' + g.items.map(x => '<option value="' + esc(x.n) + '"' + (x.n === 'Пермский край' ? ' selected' : '') + '>' + esc(x.n) + '</option>').join('') + '</optgroup>').join('');
      const items = [['Главная', '/'], ['Услуги и цены', '/' + r.path.split('/')[1] + '/'], ['Подбор строительной компании', r.path]];
      const S = store.site();
      const H1 = 'Подбор строительной компании под ваш проект и регион';
      const seoTitle = 'Подбор строительной компании под проект и регион | Да! Дому';
      const rSeo = Object.assign({}, r, { seoTitle, title: H1, desc: 'Подбор строительной компании для строительства частного дома: запрос расчётов, сравнение условий и договоров, проверка банковской аккредитации. Рассылка — 2 990 ₽, сопровождение — 25 870 ₽.' });

      const heroHtml = `<section class="hero"><div class="grid-bg">${nodes([[2,1,'cyan'],[7,2,'blue'],[11,1,'orange'],[5,3,'coral'],[14,3,'navy']])}</div><div class="wrap">${crumbHtml(items)}<h1>${esc(H1)}</h1>
        <p class="sub">Найдём компании под нужную технологию, запросим расчёты и документы, приведём предложения к единой таблице и поможем разобраться в отличиях.</p>
        <div class="svc-price-row" style="max-width:920px">
          <div class="svc-price-card"><span>Самостоятельный запрос</span><b style="margin:6px 0">0 ₽</b><span>Вы сами связываетесь со строителями — наш конструктор и образец ТЗ помогут сформулировать задание.</span></div>
          <div class="svc-price-card" style="border-color:#006BB6"><span>Рассылка и отчёт</span><b style="margin:6px 0">2 990 ₽</b><span>Разошлём проект компаниям региона, соберём расчёты и передадим вам сводный отчёт.</span></div>
          <div class="svc-price-card" style="border-color:#006BB6"><span>Сопровождение выбора</span><b style="margin:6px 0">25 870 ₽</b><span>Поиск компаний, предварительная проверка сведений, сравнение расчётов и договоров.</span></div>
        </div>
        <div class="row" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px"><a class="btn primary lg" href="#avail-form">Проверить доступность в моём регионе</a><a class="btn lg" href="#sample-report">Посмотреть пример отчёта</a></div>
        <p class="muted" style="margin-top:12px;font-size:13px">Первая консультация и проверка доступности бесплатны и ни к чему не обязывают. Оплата услуги — по счёту до начала работ, условия отказа и возврата описаны в <a href="/dokumenty/dogovor-uslug/">договоре услуг</a>.</p>
      </div></section>`;

      const body = `<section class="pod-sec"><h2>Что вы получаете физически</h2>
        <p>Работа заканчивается не обещаниями менеджера, а понятным набором материалов, с которыми можно разговаривать с строителями:</p>
        <div class="cards" style="margin-top:14px">
          <div class="card"><h3>Таблица сравнения предложений</h3><p>Несколько расчётов (сколько откликнулось по вашему заданию) приведены к одинаковым строкам: фундамент, стены, кровля, фасад, инженерия, доставка.</p></div>
          <div class="card"><h3>Сведения о проверенных документах</h3><p>Перечень открытых документов и сведений, которые удалось проверить по каждой компании, с отметкой того, что подтвердить не удалось.</p></div>
          <div class="card"><h3>Уточняющие вопросы к договору</h3><p>Список того, что стоит прописать в договоре до подписания: исключения, доплаты, ответственность за сроки, порядок приёмки этапов и гарантии.</p></div>
          <div class="card"><h3>Свод по срокам, оплате и аккредитации</h3><p>Ориентировочные графики компаний, этапы платежей и сведения о банковской аккредитации — когда дом строится с ипотекой.</p></div>
        </div>
        <p style="margin-top:14px"><b>Как происходит передача контактов:</b> на этапе запросов компании получают проект и задание без вашего имени и телефона. В варианте «Рассылка и отчёт» после отчёта мы открываем контакты компаниям по их запросу только при вашем отдельном согласии. В «Сопровождении выбора» контакты передаются только компаниям, с которыми вы сами решили встретиться.</p>
      </section>

      <section class="pod-sec" id="sample-report"><h2>Демонстрационный пример отчёта: как выглядит сравнение</h2>
        <p class="muted" style="font-weight:600;color:#A3541A;background:#FFF6E8;padding:10px 14px;border-radius:10px">Демонстрационный пример — условные компании А, Б и В и условные цены. Это иллюстрация формата нашего сравнения, а не реальные коммерческие предложения и не публичная оферта.</p>
        <p>Задача для примера: одноэтажный дом 120 м², тёплый контур, средняя полоса России. Три компании прислали три разные итоговые цифры — без единой таблицы сравнить их почти невозможно.</p>
        <div class="cmp-wrap" style="margin-top:14px"><table class="cmp-tbl"><thead><tr><th>Строка сравнения</th><th>Подрядчик А (пример)</th><th>Подрядчик Б (пример)</th><th>Подрядчик В (пример)</th></tr></thead><tbody>
          <tr><td><b>Цена в заголовке КП</b></td><td><b>7,10 млн ₽</b></td><td><b>6 850 000 ₽</b></td><td><b>7,45 млн ₽</b></td></tr>
          <tr><td><b>Фундамент (плита по геологии)</b></td><td>Включён с указанием толщины</td><td>«Уточняется после геологии» — в цене нет</td><td>Включён типовой расчёт</td></tr>
          <tr><td><b>Утепление стен и кровли</b></td><td>Минвата 200/200 мм — указано</td><td>Указано только «утепление по нормам»</td><td>Минвата 200/250 мм — указано</td></tr>
          <tr><td><b>Доставка и спецтехника</b></td><td>Не включены — отдельная смета</td><td>Не указаны в составе</td><td>Указан лимит внутри региона</td></tr>
          <tr><td><b>Окна, входная дверь, отмостка</b></td><td>Окна и дверь есть, отмостка нет</td><td>Только «черновой контур»</td><td>Указано по списку</td></tr>
          <tr><td><b>Исключения в договоре</b></td><td>Есть перечень, нужна сверка</td><td>Детальный список отсутствует</td><td>Перечень подробный</td></tr>
          <tr><td><b>Этапы оплаты</b></td><td>4 авансовых этапа — без привязки к приёмке</td><td>Предоплата 70 %</td><td>Оплата по факту приёмки этапов</td></tr>
          <tr style="background:#EEF7FF"><td><b>Вывод для заказчика</b></td><td>Средняя цена, но 3 статьи требуют досчёта</td><td>Самая низкая цифра в КП, однако состав неполный</td><td>Выше на старте, зато меньше «сюрпризов» в договоре</td></tr>
        </tbody></table></div>
        <p class="pod-note-once">Смысл отчёта — показать разницу не между тремя числами, а между составом работ и рисками. Поэтому мы отдельно выписываем вопросы, которые стоит задать каждой компании до подписания договора.</p>
        <details class="us-details"><summary>Посмотреть структуру полного отчёта по предложениям</summary><ol><li>Исходные данные и что именно отправлялось компаниям (состав задания).</li><li>Единая таблица сравнения по всем позициям и исключениям.</li><li>Список проверенных документов и банковской аккредитации с датами проверки.</li><li>Сравнение этапов оплаты, сроков и ответственности по проектам договоров.</li><li>Итоговые вопросы подрядчикам и рекомендуемый порядок следующих шагов.</li></ol></details>
      </section>

      <section class="pod-sec"><h2>Как проходит работа и сколько времени занимает с вашей стороны</h2>
        <div class="svc-steps4">
          <div><b>Шаг 1 · Знакомство</b><p style="font-size:14px;margin:0">Короткая анкета или звонок: регион, участок, планировка, желаемый срок. От вас — один разговор с менеджером, решение о заказе принимаете потом.</p></div>
          <div><b>Шаг 2 · Поиск и запросы</b><p style="font-size:14px;margin:0">Находим компании с нужной технологией, связываемся и запрашиваем расчёты, проекты договоров и документы. Ваше участие не требуется.</p></div>
          <div><b>Шаг 3 · Сведение таблицы</b><p style="font-size:14px;margin:0">Сравниваем составы и исключения, проверяем аккредитацию при ипотеке, формируем единый отчёт и вопросы к договорам.</p></div>
          <div><b>Шаг 4 · Разбор и выбор</b><p style="font-size:14px;margin:0">Передаём отчёт и разбираем отличия вместе с вами. Окончательный выбор и договор остаются за вами.</p></div>
        </div>
        <p class="muted" style="margin-top:12px;font-size:13.5px">Сколько компаний направят задание и на какой срок рассчитывать по отчёту — называем честно после проверки вашего региона и фиксируем до оплаты услуги. Если откликнется меньше компаний, покажем фактические ответы и предложим варианты дальнейших действий. Банковская аккредитация проверяется по открытым спискам банков на дату проверки — её наличие может меняться.</p>
      </section>

      <section class="pod-sec"><h2>Как проверяем компании — и где заканчивается проверка</h2>
        <ul>
          <li>Запрашиваем регистрационные и разрешительные документы компании и сверяем базовые реквизиты.</li>
          <li>При ипотечном сценарии уточняем наличие актуальной банковской аккредитации по открытым данным банков.</li>
          <li>Запрашиваем примеры расчётов и проекты договоров, чтобы увидеть, как компания формулирует состав работ, сроки, этапы оплаты и ответственность.</li>
          <li>Сопоставляем условия предложений по единым критериям, а не только по итоговой сумме.</li>
        </ul>
        <p class="pod-note-once">Предварительная проверка доступных сведений не заменяет независимую юридическую экспертизу договора и не гарантирует сроки или качество строительства — строительство выполняет выбранный вами подрядчик по своему договору.</p>
      </section>

      <section class="pod-sec" id="tariffs-pod"><h2>Тарифы: три способа пройти выбор подрядчика</h2>
        <div class="cmp-wrap"><table class="cmp-tbl"><thead><tr><th>Критерий</th><th>Самостоятельно</th><th>Рассылка и отчёт — 2 990 ₽</th><th>Сопровождение — 25 870 ₽</th></tr></thead><tbody>
          <tr><td>Поиск компаний</td><td>Сами</td><td>Рассылка проекта компаниям вашего региона</td><td>Поиск компаний под технологию и условия участка</td></tr>
          <tr><td>Звонки и запросы расчётов</td><td>Вы сами</td><td>Запрашиваем и собираем расчёты</td><td>Ведём переговоры и уточняем условия</td></tr>
          <tr><td>Сравнение предложений</td><td>Самостоятельно</td><td>Отчёт с предложениями компаний</td><td>Сравнение по единой логике: состав, исключения, сроки, оплата</td></tr>
          <tr><td>Предварительная проверка документов</td><td>Самостоятельно</td><td>Не входит в базовый отчёт</td><td>Проверка доступных сведений и отчёт о них</td></tr>
          <tr><td>Банковская аккредитация (при ипотеке)</td><td>Самостоятельно</td><td>По исходным данным из предложений</td><td>Уточняем актуальную аккредитацию банка</td></tr>
          <tr><td>Разбор условий договора</td><td>Самостоятельно</td><td>Общий перечень важных пунктов</td><td>Уточняющие вопросы и сравнение проектов договоров</td></tr>
          <tr><td>Передача ваших контактов</td><td>Только при вашем решении</td><td>После отчёта по запросу компаний — только с вашего согласия</td><td>Только компаниям, выбранным вами для встречи</td></tr>
          </tbody></table></div>
      </section>

      <section class="pod-sec"><h2>Кто выполняет услугу и документы</h2>
        <p>Исполнитель и условия договора-оферты указаны в документах сервиса «Да! Дому». Перед заказом платной услуги вы получаете счёт с точным составом работ и стоимостью — никаких скрытых доплат.</p>
        ${S.legal && S.legal !== 'Служба подбора' ? `<p><b>Оператор:</b> ${esc(S.legal)}${S.inn ? ', ИНН ' + esc(S.inn) : ''}</p>` : ''}
        <div class="row" style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn sm" href="/dokumenty/dogovor-uslug/">Договор оказания услуг</a><a class="btn sm" href="/dokumenty/soglasie-na-obrabotku-dannyh/">Согласие на обработку ПДн</a><a class="btn sm" href="/politika/">Политика ПДн</a><a class="btn sm" href="/kontakty/">Контакты и реквизиты</a></div>
      </section>

      <section class="pod-sec" id="avail-form"><h2>Проверить доступность услуги в моём регионе</h2>
        <p>Оставьте контакты для бесплатной консультации. Мы уточним, какие компании и проектировщики доступны в вашем регионе, и согласуем формат — покупать ничего не нужно.</p>
        <form class="svc-inline-form" data-service-lead data-source="Страница: подбор строительной компании">
          <label class="hp" aria-hidden="true">Сайт<input name="website" tabindex="-1" autocomplete="off"></label>
          <div class="fin-grid">
            <label>Ваше имя<input name="name" type="text" required autocomplete="name"></label>
            <label>Телефон<input name="phone" type="tel" required placeholder="+7" autocomplete="tel"></label>
            <label>Регион строительства<select name="region">${optsReg}</select></label>
            <label>Этап (по желанию)<select name="stage"><option value="">Не выбран</option><option>Есть только идея</option><option>Создан эскиз</option><option>Есть участок</option><option>Нужен проект</option><option>Ищу подрядчика</option></select></label>
            <label style="grid-column:1/-1">Комментарий (по желанию)<textarea name="comment" rows="2" placeholder="Например: газобетон 130 м², ипотека, хотим строить в следующем сезоне"></textarea></label>
          </div>
          <label class="chk" style="display:flex;gap:10px;align-items:flex-start;margin-top:14px;font-size:13.5px;color:#242832;cursor:pointer"><input type="checkbox" name="agree" style="width:18px;height:18px;margin:2px 0 0;flex:none"><span>Даю <a href="/dokumenty/soglasie-na-obrabotku-dannyh/" target="_blank">согласие</a> на обработку персональных данных и принимаю <a href="/politika/" target="_blank">политику обработки персональных данных</a></span></label>
          <div style="margin-top:16px;display:flex;flex-wrap:wrap;gap:12px;align-items:center"><button class="btn primary" type="submit">Получить бесплатную консультацию</button><span class="muted" style="font-size:13px">Заявка ни к чему не обязывает, галочка не отмечена заранее.</span></div>
          <div data-sf-err class="svc-err" role="alert"></div>
          <div data-sf-ok class="svc-ok" hidden role="status"></div>
          <div data-retry-wrap hidden style="margin-top:10px"><button type="button" class="btn" data-retry-btn>Повторить отправку</button></div>
        </form>
      </section>`;

      const scripts = '<script src="/js/config.js"></scr' + 'ipt><script src="/js/guard.js"></scr' + 'ipt><script src="/js/akrates.js"></scr' + 'ipt><script src="/js/service-forms.js"></scr' + 'ipt>';
      return page(req, rSeo, { cur: 'uslugi', draft, wide: true, hero: heroHtml, ld: [crumbs(b, items), { '@type': 'Service', name: H1, description: rSeo.desc, provider: { '@id': b + '/#org' }, areaServed: { '@type': 'Country', name: 'Россия' } }], body: '<div style="max-width:1120px;margin:0 auto">' + body + '</div>' + scripts });
    }

    if (r.kind === 'service') {
      const items = [['Главная', '/'], ['Услуги', '/uslugi/'], [r.name || r.title, r.path]];
      return page(req, r, { cur: 'uslugi', draft, ld: [crumbs(b, items), { '@type': 'Service', name: r.name || r.title, description: r.desc, provider: { '@id': b + '/#org' }, areaServed: { '@type': 'Country', name: 'Россия' }, offers: r.price ? { '@type': 'Offer', description: r.price } : undefined }],
        body: `<article class="article">${head(items, r)}${r.price ? `<p class="price-line">${ic('calculator', 16)}Стоимость: <b>${esc(r.price)}</b></p>` : ''}${blocksHtml(r)}</article>${ctaOf(r)}` });
    }
    if (r.kind === 'post' && r.lk) return false; // только в кабинете партнёра
    if (r.kind === 'post') {
      const items = [['Главная', '/'], ['Блог', '/blog/'], [r.title, r.path]], others = posts().filter(q => q.path !== r.path).slice(0, 3);
      return page(req, r, { cur: 'blog', draft, ld: [crumbs(b, items), { '@type': 'BlogPosting', headline: r.title, description: r.desc, image: r.cover ? (/^https?:/.test(r.cover) ? r.cover : b + r.cover) : undefined, datePublished: r.date, dateModified: day(r), inLanguage: 'ru-RU', wordCount: words(r), keywords: r.keywords || undefined, mainEntityOfPage: b + r.path, author: { '@type': 'Organization', name: `Редакция ${BRAND}`, url: b + '/o-nas/' }, publisher: { '@id': b + '/#org' } }],
        body: `<article class="article">${crumbHtml(items)}${r.cover ? `<img class="cover" src="${url(r.cover)}" alt="${esc(r.title)}">` : ''}<h1>${esc(r.title)}</h1><p class="meta">Редакция ${esc(BRAND)}${r.date ? ` · <time datetime="${esc(r.date)}">${fmtDate(r.date)}</time>` : ''} · обновлено <time datetime="${day(r)}">${fmtDate(day(r))}</time></p><span class="accent-line" aria-hidden="true"></span>
${r.lead ? `<p class="lead">${esc(r.lead)}</p>` : ''}${blocksHtml(r)}</article>${ctaOf(r)}
${others.length ? `<section class="more-sec"><h2>Читайте также</h2><div class="cards">${others.map(postCard).join('')}</div></section>` : ''}` });
    }
    // обычная страница: «О нас», контакты, политика и новые страницы из CMS
    // в политике токен [[SITE]] — адрес сайта для публикации (canonical-домен или запрос)
    if (r.path === '/politika/') r = Object.assign({}, r, { blocks: (r.blocks || []).map(x => x.t === 'text' ? Object.assign({}, x, { html: String(x.html || '').split('[[SITE]]').join(b + '/') }) : x) });
    const items = [['Главная', '/'], [r.name || r.title, r.path]];
    const kindLd = r.path === '/o-nas/' ? { '@type': 'AboutPage', name: r.title, url: b + r.path, about: { '@id': b + '/#org' } } : r.path === '/kontakty/' ? { '@type': 'ContactPage', url: b + r.path, about: { '@id': b + '/#org' } } : { '@type': 'WebPage', name: r.title, url: b + r.path, dateModified: day(r) };
    return page(req, r, { cur: r.path.replace(/\//g, ''), draft, ld: [crumbs(b, items), kindLd], body: `<article class="article">${head(items, r)}${blocksHtml(r)}</article>${r.path === '/politika/' ? '' : ctaOf(r)}` });
  }

  /* ---------- проекты пользователей: каталог и страница каждого проекта ---------- */
  function projects() {
    const dir = path.join(DATA, 'projects'); let a = [];
    try { a = fs.readdirSync(dir).map(id => { try { return JSON.parse(fs.readFileSync(path.join(dir, id, 'project.json'), 'utf8')); } catch (e) { return null; } }).filter(x => PUB.isPublicProject(x, ownerName(x).name)); } catch (e) { /* нет */ }
    // проверенные платформой и поднятые модератором — первыми
    return a.sort((x, y) => (verified(y) ? 2 : 0) + (y.boost ? 1 : 0) - (verified(x) ? 2 : 0) - (x.boost ? 1 : 0) || String(y.updatedAt || y.at).localeCompare(String(x.updatedAt || x.at)));
  }
  const verified = (pr) => PUB.isVerified(pr);
  const VERIFIED = `<span class="verified" title="Планировку проверили архитектор и инженер платформы и при необходимости исправили">${ic('badge-check', 16)}Проверено</span>`;
  // дисклеймер на каждом проектном материале: проекты собирает автоматизированная система
  const DISCLAIMER = 'Данное проектное решение создано автоматизированной системой. Оно не является руководством к строительству и может использоваться только как эскиз: требует тщательной архитектурной и инженерной проработки.';
  const disclaimerBox = (t) => `<div class="vbox">${ic('triangle-alert', 18)}<div><b>Проектное решение — эскиз</b><small>${esc(t || DISCLAIMER)}</small></div></div>`;
  const rating = (pr) => { const v = Object.values(pr.votes || {}); return { avg: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : 0, n: v.length }; };
  const cover = (pr) => { const f = (pr.files || []).find(x => x.startsWith('exterior')) || (pr.files || [])[0]; return f ? `/api/projects/${pr.id}/file/${f}` : ''; };
  const money = (v) => v ? Number(v).toLocaleString('ru-RU') + ' ₽' : 'бесплатно';
  const ownerName = (pr) => { try { const u = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8')).find(x => x.id === pr.owner); return u ? { name: u.name, arch: u.archStatus === 'verified' } : { name: 'Автор' }; } catch (e) { return { name: 'Автор' }; } };
  // сведения о планировке из модели: экспликация, преимущества, сводка — те же числа, что в конструкторе
  const facts = (pr) => { try { const M = ctx.model; if (!M || !pr.project) return null; const q = M.prep(pr.project); return { ex: M.DK.explication(q), perks: M.DK.planPerks(q), sum: M.DK.planSummary(q) }; } catch (e) { return null; } };
  function projSeo(pr) {
    const s = pr.seo || {}, fl = pr.floors > 1 ? `${pr.floors} этажа` : 'одноэтажный';
    return { title: s.title || `${pr.title} — проект дома ${Math.round(pr.area)} м², ${fl} — ${BRAND}`,
      desc: s.desc || `Проект дома ${Math.round(pr.area)} м², ${fl}${pr.size ? ', ' + pr.size : ''}. ${String(pr.about || '').slice(0, 90)} Планировки этажей и 3D, откройте в конструкторе.`.replace(/\s+/g, ' ').slice(0, 170),
      keywords: s.keywords || `проект дома ${Math.round(pr.area)} м2, планировка дома ${fl}`, noindex: !!s.noindex || !!pr.demo };
  }
  const spec = (i, t) => `<span>${ic(i, 14)}${t}</span>`;
  function projCard(p) {
    const rt = rating(p), c = cover(p), f = facts(p), beds = f ? (f.sum.find(x => /спал/.test(x.t)) || {}).n : null, baths = f ? (f.sum.find(x => /санузл/.test(x.t)) || {}).n : null;
    return `<a class="card proj" href="/proekty/${p.id}/"><div class="thumb">${c ? `<img src="${esc(c)}" alt="${esc(p.title)}" loading="lazy">` : ''}${p.boost ? '<span class="badge navy">Популярный</span>' : ''}</div>
<div class="card-body"><h3>${esc(p.title)}</h3>${verified(p) ? VERIFIED : ''}<div class="specs">${spec('ruler', DKfmt(p.area) + ' м²')}${beds ? `<span aria-label="Спален: ${beds}" title="Спален">${ic('bed-double', 14)}${beds}</span>` : ''}${baths ? `<span aria-label="Санузлов: ${baths}" title="Санузлов">${ic('bath', 14)}${baths}</span>` : ''}${spec('layers', p.floors + ' эт.')}</div>
${rt.n ? `<div class="rating"><b>${rt.avg.toFixed(1)}</b> <span class="stars">★</span> ${rt.n}</div>` : ''}<div class="price">${p.price ? `<small>эскиз </small>${Number(p.price).toLocaleString('ru-RU')} ₽` : '<small>эскиз </small>бесплатно'}</div>${more()}</div></a>`;
  }
  function projectsList(req, r) {
    const b = base(req), items = [['Главная', '/'], [r.name || r.title, r.path]], ps = projects();
    return page(req, r, { cur: 'proekty', wide: true, hero: hero(items, r.title, r.lead), ld: [crumbs(b, items), { '@type': 'ItemList', itemListElement: ps.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: b + '/proekty/' + p.id + '/', name: p.title })) }],
      body: `<div class="list-head"><span>Найдено ${ps.length} ${ps.length % 10 === 1 && ps.length % 100 !== 11 ? 'проект' : ps.length % 10 >= 2 && ps.length % 10 <= 4 && (ps.length % 100 < 10 || ps.length % 100 >= 20) ? 'проекта' : 'проектов'}</span><span class="muted">${ic('badge-check', 14)} «Проверено» — планировку проверили архитектор и инженер платформы</span></div>
<div class="cards">${ps.map(projCard).join('') || '<p class="empty">Проектов пока нет. Опубликуйте первый из конструктора.</p>'}</div>${blocksHtml(r)}${ctaOf(r)}` });
  }
  function projectPage(req, pr) {
    const b = base(req), S = projSeo(pr), rt = rating(pr), au = ownerName(pr), items = [['Главная', '/'], ['Проекты домов', '/proekty/'], [pr.title, '/proekty/' + pr.id + '/']], f = facts(pr);
    const imgs = (pr.files || []).map(fn => `/api/projects/${pr.id}/file/${fn}`);
    const r = { path: '/proekty/' + pr.id + '/', kind: 'project', title: pr.title, seoTitle: S.title, desc: S.desc, keywords: S.keywords, noindex: S.noindex, ogImage: imgs[0] || '', blocks: [], updatedAt: pr.updatedAt || pr.at };
    const prod = { '@type': 'Product', name: pr.title, description: S.desc, image: imgs.map(u => b + u), category: 'Проект частного дома', brand: { '@type': 'Brand', name: BRAND },
      offers: { '@type': 'Offer', price: String(pr.price || 0), priceCurrency: 'RUB', availability: 'https://schema.org/InStock', url: b + r.path },
      additionalProperty: [{ '@type': 'PropertyValue', name: 'Площадь', value: Math.round(pr.area * 10) / 10, unitText: 'м²' }, { '@type': 'PropertyValue', name: 'Этажей', value: pr.floors }].concat(verified(pr) ? [{ '@type': 'PropertyValue', name: 'Проверено архитектором и инженером', value: 'да' }] : []) };
    if (rt.n) prod.aggregateRating = { '@type': 'AggregateRating', ratingValue: rt.avg, ratingCount: rt.n, bestRating: 5 };
    const tile = (i, cap, val) => `<div class="tile">${ic(i, 20)}<small>${cap}</small><b>${val}</b></div>`;
    const ex = f ? `<div class="explication"><h3>Экспликация помещений</h3>${f.ex.groups.map(g => `<div class="ex-g">${esc(g.title)}</div>${g.rooms.map(rm => `<div class="ex-r"><span class="ex-n${rm.wet ? ' wet' : ''}">${rm.n}</span>${ic(rm.icon, 14)}<span>${esc(rm.name)}</span><span class="ex-a">${DKfmt(rm.area)}</span></div>`).join('')}`).join('')}<div class="ex-t"><span>Всего помещений</span><span>${DKfmt(f.ex.total)} м²</span></div></div>` : '';
    const perks = f && f.perks.length ? `<section class="perks"><h2>Преимущества планировки</h2><div class="perk-grid">${f.perks.map(k => `<div class="perk"><span class="perk-ic">${ic(k.icon, 22)}</span><b>${esc(k.title)}</b><small>${esc(k.text)}</small></div>`).join('')}</div></section>` : '';
    return page(req, r, { cur: 'proekty', wide: true, ld: [crumbs(b, items), prod],
      body: `${crumbHtml(items)}<div class="proj-head"><h1>${esc(pr.title)}</h1>${verified(pr) ? VERIFIED : ''}${pr.boost ? '<span class="badge navy">Популярный</span>' : ''}</div>
<p class="meta">${esc(au.name)}${au.arch ? ' · архитектор' : ''}${rt.n ? ` · <b>${rt.avg.toFixed(1)}</b> <span class="stars">★</span> ${rt.n} ${rt.n % 10 === 1 && rt.n % 100 !== 11 ? 'оценка' : 'оценок'}` : ''}</p>
${disclaimerBox()}
<div class="proj-grid"><div class="proj-main">
${imgs.length ? `<figure class="proj-hero"><img src="${esc(imgs[0])}" alt="${esc(pr.title)} — ${imgs[0].includes('exterior') ? 'вид снаружи' : 'план этажа'}"></figure>${imgs.length > 1 ? `<div class="proj-thumbs">${imgs.slice(1).map((u, i) => `<a href="${esc(u)}"><img src="${esc(u)}" alt="${esc(pr.title)} — план ${i + 1} этажа" loading="lazy"></a>`).join('')}</div>` : ''}` : ''}
<div class="tiles">${tile('ruler', 'Площадь помещений', DKfmt(pr.area) + ' м²')}${tile('layers', 'Этажей', pr.floors)}${f && f.sum[0] ? tile('bed-double', f.sum[0].t[0].toUpperCase() + f.sum[0].t.slice(1), f.sum[0].n) : ''}${pr.size ? tile('maximize', 'Габариты', esc(pr.size)) : ''}</div>
${perks}${pr.about ? `<section><h2>О проекте</h2><p class="about">${esc(pr.about)}</p></section>` : ''}</div>
<aside class="proj-side">${verified(pr) ? `<div class="vbox">${ic('badge-check', 20)}<div><b>Проверено платформой</b><small>Архитектор и инженер «Да! Дому» проверили планировку и при необходимости исправили</small></div></div>` : ''}
<div class="price-box"><small>Эскиз: для обсуждения и сравнения</small><b>${pr.price ? Number(pr.price).toLocaleString('ru-RU') + ' ₽' : 'бесплатно'}</b><span class="muted">Эскиз: для обсуждения и сравнения (не для строительства без рабочего проекта)</span></div>
<a class="btn primary lg full" href="/#project=${esc(pr.id)}">Открыть в конструкторе</a><a class="btn secondary full" href="/#lead">Подобрать подрядчика</a>${ex}</aside></div>
<section class="more-sec"><h2>Другие проекты</h2><div class="cards">${projects().filter(x => x.id !== pr.id).slice(0, 3).map(projCard).join('')}</div></section>` });
  }
  const DKfmt = (v) => (Math.round((+v || 0) * 10) / 10).toFixed(1).replace('.', ',');

  /* главная — SPA конструктора: подставляем SEO из CMS */
  function home(req) {
    const r = store.get('/'), S = store.site();
    let h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    // режим виджета (?embed=1 — просмотрщик/калькулятор; ?embed=constructor): класс на body сразу, без ожидания JS
    const emb0 = new URL(req.url, 'http://x').searchParams.get('embed');
    if (emb0) h = h.replace('<body class="v-plan">', `<body class="v-plan ${decodeURIComponent(emb0) === 'constructor' ? 'embed-ctor' : 'embed'}">`);
    if (r) {
      const t = esc(r.seoTitle || r.title), d = esc(r.desc);
      h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${t}</title>`).replace(/(<meta name="description" content=")[^"]*(")/, `$1${d}$2`)
        .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${t}$2`).replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${d}$2`);
      if (r.keywords) h = h.replace('</title>', `</title><meta name="keywords" content="${esc(r.keywords)}">`);
      h = h.replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${esc(r.ogImage ? (/^https?:/.test(r.ogImage) ? r.ogImage : base(req) + r.ogImage) : base(req) + '/img/og.jpg')}$2`);
      if (!/<link rel="canonical"/.test(h)) h = h.replace('</head>', `<link rel="canonical" href="${esc(base(req) + '/')}">` + '</head>');
      if (r.noindex) h = h.replace('</title>', '</title><meta name="robots" content="noindex, follow">');
    }
    // фото на главной — из настроек сайта (медиатека CRM), иначе рендер из конструктора
    if (/^\/media\/[\w.-]+\.(jpe?g|png|webp)$/.test(S.heroImage || '')) h = h.replace('</head>', `<script>window.__HERO=${JSON.stringify({ src: S.heroImage, alt: S.heroAlt || '' }).replace(/</g, '\\u003c')}</script></head>`);
    // тексты главной из CRM («Тексты сайта»)
    const TX = store.texts ? store.texts() : {};
    const TXC = {}; Object.keys(TX).forEach(k => { TXC[k] = CT.cleanText(TX[k]); });
    if (Object.keys(TXC).length) h = h.replace('</head>', `<script>window.__TEXTS=${JSON.stringify(TXC).replace(/</g, '\\u003c')}</script></head>`);
    h = h.replace('</head>', social(S, false) + '</head>');
    const extra = (S.yandexVerify ? `<meta name="yandex-verification" content="${esc(S.yandexVerify)}">` : '') + (S.gsc ? `<meta name="google-site-verification" content="${esc(S.gsc)}">` : '') + metrika(S);
    // единый телефон из настроек сайта — для шапки конструктора
    h = h.replace('</head>', `<script>window.__SITE=${JSON.stringify({ phone: S.phone || '', email: S.email || '', city: S.city || '', legal: S.legal || '' }).replace(/</g, '\\u003c')}</script></head>`);
    if (extra) h = h.replace('</head>', extra + '</head>');
    return h;
  }

  function sitemap(req) {
    const b = base(req), u = (loc, d, pr) => `<url><loc>${b}${loc}</loc><lastmod>${d}</lastmod><priority>${pr}</priority></url>`;
    const pr = { home: '1.0', list: '0.9', service: '0.9', post: '0.8', page: '0.6' };
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
      store.all().filter(r => pub(r) && !r.noindex && !r.lk).map(r => u(r.path, r.kind === 'post' && !r.edited ? r.date : day(r), r.path === '/politika/' ? '0.3' : pr[r.kind] || '0.6')).join('') +
      projects().filter(x => !projSeo(x).noindex).map(x => u('/proekty/' + x.id + '/', String(x.updatedAt || x.at).slice(0, 10), x.boost ? '0.8' : '0.7')).join('') + `</urlset>`;
  }
  const robots = (req) => `# Поисковым системам — можно, ИИ-скрейперам — нельзя (настройка владельца сайта)\nUser-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin.html\nDisallow: /crm.html\nDisallow: /data/\n\n` +
    ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Google-Extended', 'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent', 'cohere-ai', 'YouBot', 'Diffbot', 'GigaBot', 'YandexGPT'].map(a => `User-agent: ${a}\nDisallow: /\n`).join('\n') +
    `\nUser-agent: Yandex\nAllow: /\nDisallow: /api/\n\nUser-agent: Googlebot\nAllow: /\nDisallow: /api/\n\nSitemap: ${base(req)}/sitemap.xml\n`;
  const plain = (r) => (r.blocks || []).map(b => b.t === 'faq' ? (b.items || []).map(x => `**${x.q}** ${x.a}`).join('\n') : b.t === 'table' ? String(b.rows || '') : String(b.html || b.text || b.left || '') + ' ' + String(b.right || '')).join('\n').replace(/<\/(p|h2|h3|li|tr)>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
  function llms(req, full) {
    const b = base(req), S = store.site(), A = store.all().filter(r => pub(r) && !r.noindex);
    let t = `# ${BRAND}\n\n> ${C.about.lead}\n\nКонструктор: ${b}/ — бесплатный онлайн-планировщик частного дома (этажи, мансарда, несущие стены по пролётам плит, котельная по СП 402.1325800.2018, 3D, фасад, участок любой формы с отступами по СП 53.13330, вилка стоимости тёплого контура, экспорт IFC для ArchiCAD).\n\n## Услуги\n` +
      A.filter(r => r.kind === 'service').map(s => `- [${s.name || s.title}](${b}${s.path}): ${s.lead || s.desc}`).join('\n') + `\n\n## Статьи\n` + A.filter(r => r.kind === 'post').map(p => `- [${p.title}](${b}${p.path}): ${p.lead || p.desc}`).join('\n') +
      (A.some(r => r.kind === 'page' && r.custom) ? `\n\n## Страницы\n` + A.filter(r => r.kind === 'page' && r.custom).map(p => `- [${p.title}](${b}${p.path}): ${p.lead || p.desc}`).join('\n') : '') +
      `\n\n## Ключевые факты\n- Предварительная стоимость дома в тёплом контуре рассчитывается конструктором по параметрам планировки и региону; это ориентир для сравнения вариантов, а не смета подрядчика.\n- Горячий лид для строительной компании стоит 2 % от стоимости домовладения.\n- Отступы: дом — 3 м до соседей и 5 м до улицы; баня — 1 м до забора и 8 м до дома.\n\n## Контакты\n${S.phone ? '- Телефон: ' + S.phone + '\n' : ''}${S.email ? '- Почта: ' + S.email + '\n' : ''}- Город: ${S.city}\n- О проекте: ${b}/o-nas/\n`;
    if (full) t += '\n\n' + A.filter(r => r.kind !== 'home' && r.kind !== 'list').map(p => `## ${p.title}\n\n${p.lead || ''}\n\n${plain(p)}`).join('\n\n');
    return t;
  }

  function handle(req, res, u) {
    const p = u.pathname, html = (s) => send(res, 200, s, 'text/html; charset=utf-8'), txt = (s, t) => send(res, 200, s, t || 'text/plain; charset=utf-8');
    if (p === '/' || p === '/index.html') { html(home(req)); return true; }
    if (p === '/sitemap.xml') { txt(sitemap(req), 'application/xml; charset=utf-8'); return true; }
    if (p === '/robots.txt') { txt(robots(req)); return true; }
    if (p === '/llms.txt' || p === '/llms-full.txt') return send(res, 404, 'llms.txt отключён владельцем сайта', 'text/plain; charset=utf-8'), true;
    const mm = /^\/media\/([\w-]+\.(png|jpe?g|webp|gif|mp3|m4a|ogg|mp4|webm))$/.exec(p);
    if (mm) {
      const f = path.join(DATA, 'media', mm[1]); if (!fs.existsSync(f)) return false;
      const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm' }[mm[2]];
      const size = fs.statSync(f).size, rg = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      // перемотка аудио и видео: ответ по диапазону байтов
      if (rg) { const a = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), z = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
        if (a >= size || a > z) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return true; }
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${z}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': z - a + 1, 'Cache-Control': 'public, max-age=604800' }); fs.createReadStream(f, { start: a, end: z }).pipe(res); return true; }
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=604800' }); fs.createReadStream(f).pipe(res); return true;
    }
    const pm = /^\/proekty\/([\w-]+)\/?$/.exec(p);
    if (pm) { const pr = projects().find(x => x.id === pm[1]); if (!pr) return false; if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); res.end(); return true; } html(projectPage(req, pr)); return true; }
    if (/^\/[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(p) && store.get(p + '/')) { res.writeHead(301, { Location: p + '/' }); res.end(); return true; }
    const r = /\/$/.test(p) && p !== '/' ? store.get(p) : null;
    if (r && pub(r)) { html(r.path === '/proekty/' ? projectsList(req, r) : render(req, r)); return true; }
    return false;
  }
  handle.preview = (req, r) => r.path === '/proekty/' ? projectsList(req, Object.assign({ blocks: [] }, r)) : render(req, Object.assign({ blocks: [], status: 'draft' }, r), r.status !== 'published');
  handle.projectPage = projectPage; handle.projects = projects;
  handle.store = store;
  return handle;
};
