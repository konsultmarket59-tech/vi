/* Шаги «Как это работает» строятся из единой 6-этапной модели js/roadmap6.js (браузер и сервер). */
(function (root) {
'use strict';
function getModel() {
  if (typeof module !== 'undefined' && module.exports) return require('./roadmap6.js').STAGES;
  return (root.DK && root.DK.ROADMAP6) || [];
}
function steps(C, T) {
  C = C || {}; T = T || {};
  const list = getModel().map(st => {
    const price = [['Самостоятельно', st.priceSelf], ['С помощью сервиса', st.priceHelp]];
    if (st.n === 4) price[1] = ['С помощью сервиса (АКР)', 'ставка зависит от региона — ориентир от 700 ₽/м², на странице «Услуги» по региону'];
    return Object.assign({}, st, { d: st.detail, more: '', price });
  });
  // Совместимость с сохранёнными правками CRM для полей step1.t / step1.d (не меняем состав модели)
  list.forEach((st, i) => {
    if (T['step' + (i + 1) + '.t']) st.t = String(T['step' + (i + 1) + '.t']);
    if (T['step' + (i + 1) + '.d']) st.d = String(T['step' + (i + 1) + '.d']);
  });
  return list;
}
if (typeof module !== 'undefined' && module.exports) module.exports = steps;
else { const DK = root.DK = root.DK || {}; DK.howSteps = steps; DK.HOW_STEPS = steps(DK.CONFIG, root.__TEXTS); }
})(typeof window !== 'undefined' ? window : this);
