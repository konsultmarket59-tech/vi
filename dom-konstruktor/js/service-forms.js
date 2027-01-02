(function () {
'use strict';

const DK = window.DK || {};

function trackEvent(name, params) {
  if (DK.track) {
    DK.track(name, params || {});
  }
}

function findRegion(name) {
  const A = window.AKRATES;
  if (!A || !A.LIST) {
    return null;
  }
  for (let i = 0; i < A.LIST.length; i++) {
    if (A.LIST[i].n === name) {
      return A.LIST[i];
    }
  }
  return null;
}

function bindServiceForm(form) {
  const errBox = form.querySelector('[data-sf-err]');
  const okBox = form.querySelector('[data-sf-ok]');
  const submitBtn = form.querySelector('button[type="submit"]');
  const sourceLabel = form.getAttribute('data-source') || 'Услуги';
  let touched = false;
  let retryPayload = null;

  function showError(text) {
    if (errBox) {
      errBox.textContent = text;
    }
  }

  function clearFieldState(field) {
    if (!field) {
      return;
    }
    field.removeAttribute('aria-invalid');
    showError('');
  }

  form.addEventListener('focusin', function () {
    if (!touched) {
      touched = true;
      trackEvent('service_form_started', { source: sourceLabel });
    }
  });
  form.addEventListener('input', function (e) { clearFieldState(e.target); });
  form.addEventListener('change', function (e) { clearFieldState(e.target); });

  async function sendPayload(payload) {
    let oldLabel = '';
    if (submitBtn) {
      submitBtn.disabled = true;
      oldLabel = submitBtn.textContent;
      submitBtn.textContent = 'Отправляем…';
    }
    try {
      let guardData = { ft: '', website: '' };
      if (DK.guard && DK.guard.data) {
        guardData = await DK.guard.data(form);
      }
      const body = Object.assign({}, payload);
      body.ft = guardData.ft || '';
      body.website = guardData.website || '';
      body.mca = guardData.mca || '';
      body.mcs = guardData.mcs || '';
      body.captcha = guardData.captcha || '';
      const apiBase = (DK.CONFIG && DK.CONFIG.api) || '';
      const res = await fetch(apiBase + '/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.ok) {
        showError(data.error || 'Не получилось отправить заявку. Попробуйте ещё раз или позже.');
        trackEvent('service_form_error', { source: sourceLabel, type: 'server' });
        return;
      }
      retryPayload = null;
      const retryWrap = form.querySelector('[data-retry-wrap]');
      if (retryWrap) {
        retryWrap.hidden = true;
      }
      form.reset();
      if (form.elements.agree) {
        form.elements.agree.checked = false;
      }
      if (okBox) {
        okBox.hidden = false;
        okBox.textContent = 'Спасибо! Заявка № ' + data.id + ' принята. Менеджер свяжется с вами для бесплатной консультации.';
      }
      trackEvent('service_form_submitted', { source: sourceLabel, ok: true });
    } catch (err) {
      retryPayload = payload;
      try {
        const saved = JSON.parse(localStorage.getItem('dk-service-outbox') || '[]');
        saved.push({ at: Date.now(), source: sourceLabel, payload: payload });
        localStorage.setItem('dk-service-outbox', JSON.stringify(saved.slice(-5)));
      } catch (_) {}
      showError('Нет связи с сервером. Черновик заявки сохранён в этом браузере — ничего скачивать не нужно. Нажмите «Повторить отправку», когда появится связь.');
      const retryWrap = form.querySelector('[data-retry-wrap]');
      if (retryWrap) {
        retryWrap.hidden = false;
      }
      trackEvent('service_form_error', { source: sourceLabel, type: 'offline' });
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = oldLabel;
      }
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');
    if (okBox) {
      okBox.hidden = true;
    }
    const invalidPrev = form.querySelectorAll('[aria-invalid="true"]');
    invalidPrev.forEach(function (el) { el.removeAttribute('aria-invalid'); });

    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const phone = String(fd.get('phone') || '').trim();
    const regionInput = String(fd.get('region') || '').trim();
    const stage = String(fd.get('stage') || '').trim();
    const comment = String(fd.get('comment') || '').trim();

    let firstBad = null;
    let firstMsg = '';
    function fail(field, message) {
      if (!firstBad) {
        firstBad = field;
        firstMsg = message;
      }
      if (field) {
        field.setAttribute('aria-invalid', 'true');
      }
    }

    if (!name) fail(form.elements.name, 'Укажите ваше имя');
    if (phone.replace(/\D/g, '').length < 10) fail(form.elements.phone, 'Укажите корректный телефон (не меньше 10 цифр)');
    const agreeField = form.elements.agree;
    if (agreeField && !agreeField.checked) {
      fail(agreeField, 'Для отправки нужно согласие на обработку персональных данных — отметьте галочку');
    }
    if (firstBad) {
      showError(firstMsg);
      if (firstBad.focus) {
        firstBad.focus({ preventScroll: false });
      }
      trackEvent('service_form_error', { source: sourceLabel, type: 'validation' });
      return;
    }

    const reg = findRegion(regionInput);
    const city = reg ? reg.n : (regionInput || 'Пермский край');
    const brief = [sourceLabel + ' · регион: ' + city];
    if (stage) {
      brief.push('Этап: ' + stage);
    }
    if (reg) {
      brief.push('Ориентир ставки АКР региона: ' + reg.rate.toLocaleString('ru-RU') + ' ₽/м²');
    }
    if (comment) {
      brief.push('Комментарий: ' + comment);
    }
    sendPayload({
      answers: { name: name, phone: phone, city: city, note: comment },
      brief: brief,
      images: { plans: [] },
      agree: true,
    });
  });

  form.querySelectorAll('[data-retry-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (retryPayload) {
        sendPayload(retryPayload);
      }
    });
  });
}

function initServiceForms() {
  trackEvent('service_page_viewed', { path: location.pathname });
  document.querySelectorAll('form[data-service-lead], form#finForm').forEach(function (f) {
    bindServiceForm(f);
  });
  document.querySelectorAll('[data-tariff]').forEach(function (a) {
    a.addEventListener('click', function () {
      trackEvent('tariff_clicked', { tariff: a.getAttribute('data-tariff') || '' });
    });
  });
  document.querySelectorAll('[data-help-switch]').forEach(function (sw) {
    const targetId = sw.getAttribute('data-help-target') || 'hubCmp';
    const box = document.getElementById(targetId) || document;
    sw.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        const mode = b.getAttribute('data-mode') || 'help';
        sw.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        box.querySelectorAll('[data-col-self], [data-col-help]').forEach(function (el) {
          const isHelp = el.hasAttribute('data-col-help');
          const shouldDim = (mode === 'self' && isHelp) || (mode === 'help' && !isHelp);
          el.classList.toggle('dimmed', shouldDim);
        });
      });
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initServiceForms);
} else {
  initServiceForms();
}
})();