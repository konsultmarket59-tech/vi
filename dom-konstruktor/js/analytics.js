/* Лёгкая аналитика воронки без внешних зависимостей: dataLayer, цели Яндекс.Метрики (если подключена) и отладочный журнал. */
(function () {
'use strict';
const DK = window.DK = window.DK || {};
DK.track = function (event, params) {
  try {
    const payload = Object.assign({ event: String(event || ''), ts: Date.now() }, params || {});
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
    window.__dkEvents = (window.__dkEvents || []).concat(payload).slice(-150);
    if (typeof window.ym === 'function' && window.__YM_ID) window.ym(window.__YM_ID, 'reachGoal', String(event), params || {});
  } catch (e) { /* аналитика никогда не ломает интерфейс */ }
};
})();
