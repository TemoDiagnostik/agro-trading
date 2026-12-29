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
  const REVIEW = 'Factory and product review';
  const contextLine = document.getElementById('rfqContext');
  const topics = new Map([
    ['Boron','boron'], ['Manganese','manganese'], ['Copper','copper'], ['Molybdenum','molybdenum'],
    ['Iron chelate','iron'], ['Zinc chelate','zinc'], ['Selected specialty formulations','specialty']
  ]);
  const origins = new Map(['Egypt', 'Morocco', 'Jordan'].map(country => ['Rock phosphate — ' + country, country]));
  const genericGrade = value => /^(?:Various formulas|Specification on request|Grade on request|Composition on request|Lot-specific analysis|Requirement-led|18[-–]34\s*%\s*P2O5|Mn|B|Cu|Mo|Mg\s*\+\s*N)$/i.test(String(value || '').normalize('NFKC').trim());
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

    form.dataset.gradeHint = dictionary['rfq.gradeHint'] || '';
    updateContext(dictionary);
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
    if (field === grade && genericGrade(field.value)) {
      field.setCustomValidity(dictionaryValue('gradeHint', 'Specify the grade or formulation you need.'));
    } else if (field === quantity && (field.validity.badInput || (field.value && !(field.valueAsNumber > 0)))) {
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
  function updateContext(labels = window.EuroAgriCurrentDictionary || {}) {
    const topic = selectedContext.value;
    const origin = origins.get(topic);
    const key = requestType.value === REVIEW ? 'review.title'
      : origin && requestType.value === SHIPMENT ? 'origins.' + origin.toLowerCase()
      : topics.has(topic) ? 'catalogue.product.' + topics.get(topic) + '.name' : '';
    contextLine.textContent = key ? (labels[key] || (requestType.value === REVIEW ? REVIEW : origin || topic)) : '';
    contextLine.hidden = !contextLine.textContent;
  }

  function updateFields() {
    const quote = requestType.value === QUOTE;
    const delivery = quote || requestType.value === SHIPMENT;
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
    technical.maxLength = quote ? 1350 : (requestType.value === REVIEW ? 1750 : 1800);
    updateContext();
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
    if (requestType.value === REVIEW || requestType.value === SPECS) {
      // The receiving service accepts the technical route. Carry the specific
      // review scope independently of the selected product and the visitor's text.
      if (requestType.value === REVIEW) {
        data.set('Request Type', SPECS);
        data.set('Review Scope', REVIEW);
        data.set(selectedContext.name, REVIEW + ' — ' + (selectedContext.value || product.value).slice(0, 180));
        data.set(technical.name, [REVIEW, technical.value.trim()].filter(Boolean).join('\n'));
      }
      // Preserve the legacy delivery keys without borrowing data from a quotation.
      for (const key of ['Quantity', 'Destination or Discharge Port', 'Required Delivery Window']) {
        data.set(key, 'Not applicable (technical request)');
      }
      return;
    }
    if (origins.has(selectedContext.value) && requestType.value === SHIPMENT) {
      data.set('Requested Origin', origins.get(selectedContext.value));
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
    const review = context.request === REVIEW || (context.topic === REVIEW && context.request === SHIPMENT);
    if (context.topic === REVIEW) selectedContext.value = '';
    requestType.value = review ? REVIEW : context.request === 'Specification Request' ? SPECS
      : [SPECS, SHIPMENT].includes(context.request) ? context.request : QUOTE;
    if (context.request === 'Recurring Supply Enquiry') purpose.value = 'Recurring supply';
    if (context.topic === 'Commercial farm purchasing enquiry') role.value = 'Farm';
    // Generic catalogue descriptions are not actual buyer specifications.
    const suggested = grades();
    const requested = genericGrade(context.grade) || !product.value ? '' : context.grade;
    fill(grade, requested || (suggested.length === 1 ? suggested[0] : ''));
    if (context.packaging) {
      const standard = Array.from(packaging.options).some(option => option.value === context.packaging);
      fill(packaging, standard ? context.packaging : 'Other');
      if (!standard) fill(packDetail, context.packaging);
    }
    updateFields();
    // Old links can include English instructions intended for the visitor.
    // Keep instructions outside the customer's free-text message.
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

    if (params.get('rfq') !== 'received' || !/^EAT-RFQ-\d{8}-\d{6}-[A-F0-9]{6}$/.test(submissionId)) {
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
      if (field === grade && genericGrade(field.value)) {
      field.setCustomValidity(dictionaryValue('gradeHint', 'Specify the grade or formulation you need.'));
    } else if (field === quantity || field === website || form.classList.contains('was-validated')) validateField(field);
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
    if (requestType.value === REVIEW) url.searchParams.set('rfqRequest', REVIEW);
    history.replaceState({}, '', url.pathname + url.search + url.hash);
  });

  requestType.addEventListener('change', () => {
    updateFields();
    const url = new URL(location.href);
    if (url.searchParams.get('rfqProduct') === REVIEW && requestType.value !== REVIEW) url.searchParams.delete('rfqProduct');
    if (origins.has(selectedContext.value) && requestType.value !== SHIPMENT) {
      selectedContext.value = product.value;
      url.searchParams.set('rfqProduct', product.value);
      updateContext();
    }
    if (url.searchParams.has('rfqRequest')) {
      url.searchParams.set('rfqRequest', requestType.value);
      url.searchParams.delete('rfqTechnical');
      if ([SPECS, REVIEW].includes(requestType.value)) url.searchParams.delete('rfqPackaging');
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
    showStatus('sending', dictionaryValue('sendingMessage', 'Submitting your enquiry…'));
    languageInput.value = document.documentElement.lang || 'en';

    try {
      await window.EuroAgriSubmitForm(form);
    } catch (error) {
      setSubmitting(false);
      showStatus('error', dictionaryValue('errorMessage', 'Receipt could not be confirmed. Please contact info@euroagritrading.eu before submitting again.'));
    }
  });
})();
