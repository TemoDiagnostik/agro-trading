(function () {
  'use strict';
  const search = document.getElementById('productSearch');
  const cards = Array.from(document.querySelectorAll('[data-product-id]'));
  const sections = Array.from(document.querySelectorAll('[data-family]'));
  const filters = Array.from(document.querySelectorAll('[data-filter]'));
  const status = document.getElementById('productResultStatus');
  const rangeTitle = document.getElementById('currentProductRange');
  const empty = document.getElementById('noProductResults');
  const browser = document.querySelector('.range-browser');
  const hero = document.querySelector('.range-hero');
  const allGallery = document.getElementById('allProductsGallery');
  const note = document.querySelector('.range-note');
  const catalogueTitle = document.title;
  if (!search || !cards.length || !status || !empty) return;
  let family = 'all';
  let targetCard = null;
  let pendingAlignment = true;
  let alignmentFrame;
  // Match product names, formulas and grade declarations, never UI text or boilerplate.
  const normalize = value => String(value).normalize('NFKC').toLowerCase()
    .replace(/[\u061c\u200e\u200f\u2066-\u2069]/g, '').replace(/[–—−‑]/g, '-')
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/٪/g, '%')
    .replace(/[\u064B-\u065F]/g, '').replace(/[إأآ]/g, 'ا')
    .replace(/\s*([-·])\s*/g, '$1').replace(/\s+%/g, '%').trim();
  const aliases = {
    erp: 'erp rock phosphate powder phosphate rock P2O5',
    grp: 'grp granular rock phosphate P2O5', 'grp-s': 'grp grp+s granular rock phosphate sulfur sulphur S',
    'low-cadmium': 'low cadmium low-Cd phosphate rock Cd',
    ssp: 'ssp gssp granular single superphosphate', ssp19: 'ssp gssp granular single superphosphate',
    gsp: 'gsp', dsp: 'dsp double superphosphate', tsp: 'tsp triple superphosphate',
    map: 'map granular ammophos ammonium phosphate', dap: 'dap diammonium phosphate (NH4)2HPO4',
    'npk-granular': 'NPK granular',
    urea: 'urea carbamide CO(NH2)2 46-0-0', mkp: 'mkp monopotassium phosphate KH2PO4',
    up: 'UP urea phosphate CO(NH2)2·H3PO4', nop: 'NOP potassium nitrate KNO3 nitrate of potash',
    magnesium: 'magnesium nitrate hexahydrate Mg Mg(NO3)2·6H2O Mg(NO3)2',
    'npk-202020': 'WSF NPK TE 20-20-20', 'npk-105210': 'WSF NPK TE 10-52-10',
    'npk-150530': 'WSF NPK TE 15-5-30',
    iron: 'iron Fe EDDHA', zinc: 'zinc Zn EDTA', manganese: 'manganese Mn', boron: 'boron B',
    copper: 'copper Cu', molybdenum: 'molybdenum Mo', specialty: 'specialty formulations',
    dolomite: 'dolomite CaMg(CO3)2', 'calcium-carbonate': 'calcium carbonate CaCO3',
    'phosphoric-acid': 'phosphoric acid H3PO4', 'potassium-chloride': 'potassium chloride KCl MOP muriate of potash',
    'fertilizer-additives': 'fertilizer additives anti-caking agents'
  };
  const exact = new Set('erp grp grp+s gssp ssp gsp tsp dsp map dap npk mkp up nop wsf te mop fe zn mn b cu mo mg s cd'.split(' '));
  function matchesProduct(card, terms) {
    const id = card.dataset.productId;
    const name = card.querySelector('h3')?.textContent || '';
    const grade = card.querySelector('.product-grade')?.textContent || '';
    const words = normalize([name, grade, aliases[id] || ''].join(' '));
    const tokens = words.split(/[^\p{L}\p{N}]+/u);
    const identifiers = normalize(aliases[id] || '').split(/\s+/);
    return terms.every(term => {
      if (exact.has(term)) return identifiers.includes(term);
      if (term === 'k2o') return ['mkp','nop','npk-granular','npk-202020','npk-105210','npk-150530','potassium-chloride'].includes(id);
      if (term === 'p2o5') return ['erp','grp','grp-s','low-cadmium','ssp','ssp19','gsp','dsp','tsp','dap','map','npk-granular','mkp','up','npk-202020','npk-105210','npk-150530','phosphoric-acid'].includes(id);
      const percentage = /^(\d+(?:[.,]\d+)?)%$/.exec(term);
      if (percentage) {
        const value = Number(percentage[1].replace(',', '.'));
        if (id === 'erp') return value >= 18 && value <= 34;
        return Array.from(normalize(grade).matchAll(/\d+(?:[.,]\d+)?%/g))
          .some(match => parseFloat(match[0].replace(',', '.')) === value);
      }
      if (/^\d+(?:-\d+){2}$/.test(term)) return words.split(/\s+/).includes(term);
      if (/^[a-z]{1,3}$/.test(term)) return tokens.includes(term);
      return words.includes(term);
    });
  }
  function render() {
    const terms = normalize(search.value).split(/\s+/).filter(Boolean);
    let count = 0;
    cards.forEach(card => {
      const matches = (family === 'all' || card.dataset.productFamily === family) && matchesProduct(card, terms);
      card.hidden = !matches;
      if (matches) count += 1;
    });
    sections.forEach(section => {
      section.hidden = !Array.from(section.querySelectorAll('[data-product-id]')).some(card => !card.hidden);
      const heading = section.querySelector('h2');
      if (family !== 'all' && section.id === family) {
        heading.setAttribute('role', 'heading');
        heading.setAttribute('aria-level', '1');
      } else {
        heading.removeAttribute('role');
        heading.removeAttribute('aria-level');
      }
    });
    filters.forEach(link => {
      const active = link.dataset.filter === family;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    document.body.dataset.view = family === 'all' ? 'all' : 'family';
    browser.dataset.activeFamily = family;
    browser.dataset.searching = String(terms.length > 0);
    hero.hidden = family !== 'all';
    if (allGallery) allGallery.hidden = family !== 'all' || terms.length > 0;
    if (note) {
      if (family === 'all' && !terms.length) document.querySelector('.range-tools').after(note);
      else browser.append(note);
    }
    const dictionary = window.EuroAgriCurrentDictionary || {};
    const key = family === 'all' ? 'catalogue.filter.all' : `catalogue.family.${family}`;
    const title = dictionary[key] || filters.find(link => link.dataset.filter === family)?.textContent.trim() || 'All products';
    if (rangeTitle) rangeTitle.textContent = title;
    const useCatalogueTitle = family === 'all' && document.documentElement.lang === (document.documentElement.dataset.staticLanguage || 'en');
    document.title = useCatalogueTitle ? catalogueTitle : `${title} | Euro Agri Trading s.r.o.`;
    search.placeholder = dictionary['catalogue.filter.placeholder'] || 'e.g. MAP, 20-20-20, iron';
    const countLabel = dictionary['catalogue.filter.count'] || 'products and formulations';
    status.textContent = `${countLabel[0].toLocaleUpperCase(document.documentElement.lang || 'en')}${countLabel.slice(1)} · ${count}`;
    empty.hidden = count > 0;
  }

  function alignView() {
    cancelAnimationFrame(alignmentFrame);
    alignmentFrame = requestAnimationFrame(() => {
      alignmentFrame = requestAnimationFrame(() => {
        if (!pendingAlignment) return;
        // Category links open a complete category view at the top. Individual
        // product links use one measured header offset, without stacking CSS offsets.
        const headerHeight = document.querySelector('header').getBoundingClientRect().height;
        const top = targetCard ? targetCard.getBoundingClientRect().top + scrollY - headerHeight - 20 : 0;
        window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
      });
    });
  }

  function applyLocation(moveFocus = false) {
    const id = location.hash.slice(1);
    targetCard = cards.find(card => card.id === id) || null;
    const targetFamily = sections.find(section => section.id === id);
    family = targetCard ? targetCard.dataset.productFamily : targetFamily ? targetFamily.id : 'all';
    search.value = '';
    pendingAlignment = true;
    render();
    if (moveFocus) {
      const target = targetCard || (family === 'all' ? hero.querySelector('h1') : document.getElementById(`heading-${family}`));
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
    alignView();
  }

  filters.forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.hash = link.dataset.filter === 'all' ? '' : link.dataset.filter;
    if (url.href !== location.href) history.pushState({}, '', url.pathname + url.search + url.hash);
    applyLocation(true);
  }));
  search.addEventListener('input', () => { pendingAlignment = false; render(); });
  document.addEventListener('euroagri:languagechange', () => { render(); alignView(); });
  window.addEventListener('hashchange', () => applyLocation());
  window.addEventListener('popstate', () => applyLocation());
  // Translation, fonts and initial resource loading can change the target's position.
  // Re-align while opening a route, but never pull the visitor back after interaction.
  window.addEventListener('load', alignView, { once: true });
  document.fonts?.ready.then(alignView);
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(type =>
    window.addEventListener(type, () => { pendingAlignment = false; }, { passive: true })
  );
  applyLocation();
})();
