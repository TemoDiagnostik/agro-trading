(() => {
  'use strict';
  const card = document.querySelector('main[data-receipt]');
  const id = new URLSearchParams(location.search).get('submission') || '';
  const reference = document.getElementById('submissionReference');
  const valid = new RegExp('^EAT-' + card.dataset.receipt + '-[0-9]{8}-[0-9]{6}-[A-F0-9]{6}$').test(id);
  if (valid) {
    reference.textContent = id;
    card.querySelector('[data-confirmation]').hidden = false;
    document.documentElement.dataset.i18nTitle = card.dataset.successTitle;
    card.querySelector('[data-unconfirmed]').remove();
  }
})();
