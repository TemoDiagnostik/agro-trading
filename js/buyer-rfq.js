(function () {
  'use strict';

  const form = document.getElementById('contactForm');
  const status = document.getElementById('rfqFormStatus');
  const languageInput = document.getElementById('rfqLanguage');
  const startedAt = document.getElementById('rfqStartedAt');
  const requestType = document.getElementById('rfqRequestType');
  const selectedContext = document.getElementById('rfqSelectedContext');
  const product = document.getElementById('rfqProduct');
  const grade = document.getElementById('rfqGrade');
  const packaging = document.getElementById('rfqPackaging');
  const technical = document.getElementById('rfqTechnical');
  const gradeOptions = document.getElementById('rfqGradeOptions');
  const role = document.getElementById('rfqRole');
  const purpose = document.getElementById('rfqPurpose');
  const confirmation = document.getElementById('rfqConfirmation');
  const website = document.getElementById('rfqWebsite');
  const quantity = document.getElementById('rfqQuantity');
  const packDetail = document.getElementById('rfqPackDetail');
  const payment = document.getElementById('rfqPayment');
  const paymentDetail = document.getElementById('rfqPaymentDetail');
  const QUOTE = 'Buyer Commercial RFQ';
  const SPECS = 'Product Specification Request';
  const SHIPMENT = 'Shipment Documentation Request';
  const INTERMEDIARY = 'Intermediary or buyer representative';
  const prefilled = new Map();
  const notes = new Map();
  let activeMode = QUOTE;

  if (!form || !status || !languageInput || !startedAt || !requestType || !selectedContext || !product) {
    return;
  }

  startedAt.value = String(Date.now());
  languageInput.value = document.documentElement.lang || 'en';

  function dictionaryValue(key, fallback) {
    return form.dataset[key] || fallback;
  }

  function updateDictionary(dictionary) {
    if (!dictionary) {
      return;
    }

    form.dataset.invalidQuantity = dictionary['rfq.invalidQuantity'] || '';
    form.dataset.invalidSite = dictionary['rfq.invalidSite'] || '';
    form.dataset.requiredMessage = dictionary['rfq.validation.required'] || '';
    form.dataset.sendingMessage = dictionary['rfq.sending'] || '';
    form.dataset.successMessage = dictionary['rfq.success'] || '';
    form.dataset.errorMessage = dictionary['rfq.error'] || '';
  }

  function showStatus(type, message) {
    status.className = `buyer-rfq-status is-${type}`;
    status.textContent = message;
  }

  function setSubmitting(isSubmitting) {
    const button = form.querySelector('button[type="submit"]');
    button.disabled = isSubmitting;
    button.setAttribute('aria-busy', String(isSubmitting));
  }

  function validateField(field) {
    field.setCustomValidity('');
    if (field.disabled) return;
    if (field === quantity && (field.validity.badInput || (field.value && !(field.valueAsNumber > 0)))) {
      field.setCustomValidity(dictionaryValue('invalidQuantity', 'Enter a positive quantity in metric tonnes.'));
    } else if (field === website && field.value.trim()) {
      const value = field.value.trim();
      try {
        const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
        if (!url.hostname.includes('.') || url.username || url.password || /\s/.test(value) ||
            /^(?!https?:)[a-z]+:/i.test(value)) throw new Error('Invalid website');
      } catch {
        field.setCustomValidity(dictionaryValue('invalidSite', 'Enter a valid website, for example example.com.'));
      }
    } else if (field.required && (field.validity.valueMissing || !field.value.trim())) {
      field.setCustomValidity(dictionaryValue('requiredMessage', 'Please complete this required field.'));
    }
  }

  function grades() {
    return (product.selectedOptions[0]?.dataset.grades || '').split('|').filter(Boolean);
  }

  // Every mode uses the original receipt service. Disabled fields neither validate
  // nor contribute their values to FormData, even if the visitor switches back.
  function updateFields() {
    const quote = requestType.value === QUOTE;
    const delivery = requestType.value !== SPECS;
    const visible = {
      quote, delivery,
      agent: quote && role.value === INTERMEDIARY,
      pack: delivery && ['Bags', 'Big bags', 'Other'].includes(packaging.value),
      paymentDetail: quote && ['Deferred payment', 'Other'].includes(payment.value)
    };
    form.querySelectorAll('[data-when]').forEach(label => {
      label.hidden = !visible[label.dataset.when];
      const field = label.querySelector('input, select');
      field.disabled = label.hidden;
      if (field.disabled) field.setCustomValidity('');
    });
    // Products with a single listed grade are prefilled. Custom formulations
    // and grade ranges need a buyer specification before commercial review.
    grade.required = quote && Boolean(product.value) && grades().length !== 1;
    grade.closest('label').querySelector('b').hidden = !grade.required;
    document.getElementById('rfq-gradeHint').hidden = !grade.required;
    document.getElementById('rfq-quantityHint').hidden =
      !quote || !['Recurring supply', 'Annual contract'].includes(purpose.value);
    // Leave room for the qualification summary within the original 1,800-character intake limit.
    technical.maxLength = quote ? 1350 : 1800;
    const noteKey = quote ? 'technical' : delivery ? 'shipmentNotes' : 'specNotes';
    technical.closest('label').querySelectorAll('[data-i18n]').forEach(span => {
      span.hidden = span.dataset.i18n !== 'rfq.' + noteKey;
    });
    if (activeMode !== requestType.value) {
      notes.set(activeMode, technical.value);
      activeMode = requestType.value;
      technical.value = notes.get(activeMode) || '';
      form.classList.remove('was-validated');
      grade.setCustomValidity('');
    }
  }

  // Keep the new qualification answers in the intake service's established
  // notes field as well as named fields, without inserting them into the UI.
  function prepareIntake(data) {
    if (requestType.value === SPECS) {
      // Preserve the legacy delivery keys without borrowing data from a quotation.
      for (const key of ['Quantity', 'Destination or Discharge Port', 'Required Delivery Window']) {
        data.set(key, 'Not applicable (technical request)');
      }
      return;
    }
    if (quantity.value) data.set('Quantity', quantity.value + ' MT');
    if (!packDetail.disabled && packDetail.value.trim()) {
      data.set('Packaging', packaging.value + ' — ' + packDetail.value.trim());
    }
    if (requestType.value !== QUOTE) return;
    if (!paymentDetail.disabled && paymentDetail.value.trim()) {
      data.set('Preferred Payment Structure', payment.value + ' — ' + paymentDetail.value.trim());
    }
    const summary = ['Qualification pending', 'Role: ' + role.value, 'Purchase: ' + purpose.value];
    if (website.value.trim()) summary.push('Company website: ' + website.value.trim());
    if (!confirmation.disabled) summary.push('Recent buyer request and consent: ' + confirmation.value);
    if (['Recurring supply', 'Annual contract'].includes(purpose.value)) summary.push('Quantity per shipment');
    const prefix = summary.join(' | ');
    data.set(technical.name, [prefix, technical.value.trim()].filter(Boolean).join('\n'));
  }

  form.addEventListener('formdata', event => prepareIntake(event.formData));

  function updateGradeOptions() {
    if (!gradeOptions) return;
    gradeOptions.replaceChildren();
    grades().forEach(value => {
      const suggestion = document.createElement('option');
      suggestion.value = value;
      gradeOptions.append(suggestion);
    });
  }

  function chooseProduct(topic) {
    const normalize = value => String(value || '').normalize('NFKC').toLowerCase().trim();
    // Never use substring matching: urea phosphate and granular urea are different products.
    const matchingOption = Array.from(product.options).find(option =>
      option.value && normalize(option.value) === normalize(topic)
    );
    product.value = matchingOption ? matchingOption.value : '';
    updateGradeOptions();
  }

  function clearPrefilledDetails() {
    prefilled.forEach((value, field) => {
      if (field.value === value) field.value = '';
    });
    prefilled.clear();
    // A grade belongs to the selected product, even if the visitor edited it.
    if (grade) grade.value = '';
  }

  function fill(field, value) {
    if (field && value) {
      field.value = value.slice(0, field.maxLength > 0 ? field.maxLength : 1800);
      prefilled.set(field, field.value);
    }
  }

  function applyContext(context) {
    clearPrefilledDetails();
    selectedContext.value = String(context.topic || '').slice(0, 220);
    chooseProduct(context.category || context.topic);
    requestType.value = context.request === 'Specification Request' ? SPECS
      : [SPECS, SHIPMENT].includes(context.request) ? context.request : QUOTE;
    if (context.request === 'Recurring Supply Enquiry') purpose.value = 'Recurring supply';
    if (context.topic === 'Commercial farm purchasing enquiry') role.value = 'Farm';
    // Generic catalogue descriptions are not actual buyer specifications.
    const unspecified = /^(Various formulas|Grade on request|Composition on request|Lot-specific analysis|Requirement-led|18-34% P₂O₅)$/i;
    const suggested = grades();
    const requested = unspecified.test(context.grade || '') ? '' : context.grade;
    fill(grade, requested || (suggested.length === 1 ? suggested[0] : ''));
    if (context.packaging) {
      const standard = Array.from(packaging.options).some(option => option.value === context.packaging);
      fill(packaging, standard ? context.packaging : 'Other');
      if (!standard) fill(packDetail, context.packaging);
    }
    updateFields();
    // A request for the product specification is already explicit in Request Type.
    if (!(requestType.value === SPECS && context.technical === 'Please provide the relevant product specification, TDS, SDS and representative COA where available.')) {
      fill(technical, context.technical);
    }
  }

  function applyQueryPrefill() {
    const params = new URLSearchParams(location.search);
    const topic = params.get('rfqProduct') || '';

    if (!topic && !params.get('rfqRequest')) {
      return;
    }

    applyContext({topic, category: params.get('rfqCategory'), request: params.get('rfqRequest'),
      grade: params.get('rfqGrade'), packaging: params.get('rfqPackaging'), technical: params.get('rfqTechnical')});
  }

  function applyConfirmedSubmission() {
    const params = new URLSearchParams(location.search);
    const submissionId = params.get('submission') || '';

    if (params.get('rfq') !== 'received' || !/^EAT-RFQ-[A-Z0-9-]+$/i.test(submissionId)) {
      return;
    }

    const confirmationUrl = new URL('buyer-rfq-thankyou.html', location.href);
    confirmationUrl.searchParams.set('submission', submissionId);
    confirmationUrl.searchParams.set('lang', params.get('lang') || document.documentElement.lang || 'en');
    location.replace(confirmationUrl.href);
  }

  form.querySelectorAll('input, select, textarea').forEach(field => {
    const refresh = () => {
      field.setCustomValidity('');
      if (field === quantity || field === website || form.classList.contains('was-validated')) validateField(field);
    };
    field.addEventListener('input', refresh);
    field.addEventListener('change', refresh);
  });

  role.addEventListener('change', () => {
    confirmation.value = '';
    updateFields();
  });
  purpose.addEventListener('change', updateFields);
  packaging.addEventListener('change', () => {
    packDetail.value = '';
    updateFields();
  });
  payment.addEventListener('change', () => {
    paymentDetail.value = '';
    updateFields();
  });

  product.addEventListener('change', () => {
    clearPrefilledDetails();
    notes.clear();
    grade.setCustomValidity('');
    selectedContext.value = product.value;
    updateGradeOptions();
    const values = grades();
    if (values.length === 1) fill(grade, values[0]);
    updateFields();
    // Do not restore an earlier product if the visitor later reloads this URL.
    const url = new URL(location.href);
    ['rfqProduct', 'rfqCategory', 'rfqGrade', 'rfqPackaging', 'rfqTechnical'].forEach(key => url.searchParams.delete(key));
    history.replaceState({}, '', url.pathname + url.search + url.hash);
  });

  requestType.addEventListener('change', () => {
    updateFields();
    const url = new URL(location.href);
    if (url.searchParams.has('rfqRequest')) {
      url.searchParams.set('rfqRequest', requestType.value);
      url.searchParams.delete('rfqTechnical');
      if (requestType.value === SPECS) url.searchParams.delete('rfqPackaging');
      history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  });

  document.addEventListener('click', event => {
    if (event.target.closest('a[href="#contactFormBox"][data-i18n="catalogue.cta.offer"]') && requestType.value !== QUOTE) {
      requestType.value = QUOTE;
      requestType.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const button = event.target.closest('[data-rfq-topic]');

    if (!button) {
      return;
    }

    applyContext({topic: button.dataset.rfqTopic, category: button.dataset.rfqCategory,
      request: button.dataset.rfqRequest, grade: button.dataset.rfqGrade,
      packaging: button.dataset.rfqPacking, technical: button.dataset.rfqDocs});
  });

  document.addEventListener('euroagri:languagechange', event => {
    const dictionary = event.detail && event.detail.dictionary;
    updateDictionary(dictionary);
    form.querySelectorAll('input, select, textarea').forEach(field => {
      if (field.validity.customError) validateField(field);
    });
    languageInput.value = document.documentElement.lang || 'en';
  });

  updateDictionary(window.EuroAgriCurrentDictionary);
  applyQueryPrefill();
  updateFields();
  window.addEventListener('pageshow', updateFields);
  applyConfirmedSubmission();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    form.classList.add('was-validated');
    status.textContent = '';
    status.className = 'buyer-rfq-status';

    const honeypot = form.elements.namedItem('Website Confirmation');

    if (honeypot && honeypot.value) {
      showStatus('error', dictionaryValue('errorMessage', 'The submission could not be completed. Please try again or contact info@euroagritrading.eu.'));
      return;
    }

    updateFields();
    form.querySelectorAll('input, select, textarea').forEach(validateField);

    if (!form.reportValidity()) {
      return;
    }

    setSubmitting(true);
    showStatus('sending', dictionaryValue('sendingMessage', 'Submitting your RFQ securely…'));
    languageInput.value = document.documentElement.lang || 'en';

    try {
      await window.EuroAgriSubmitForm(form);
    } catch (error) {
      setSubmitting(false);
      showStatus('error', dictionaryValue('errorMessage', 'Receipt could not be confirmed. Please contact info@euroagritrading.eu before submitting again.'));
    }
  });
})();
