(function () {
  'use strict';
  const menu = document.querySelector('header .navbar-nav');
  if (!menu) return;

  // Keep the original links and their translation/section attributes. Each
  // secondary list begins with a link back to the same landing section.
  function groupUnder(parent, ...children) {
    const panel = menu.querySelector(`[data-nav-dropdown="${parent}"] .nav-dropdown-panel`);
    if (!panel) return;
    for (const name of children) {
      const source = menu.querySelector(`[data-nav-dropdown="${name}"]`);
      const link = source?.querySelector('.nav-dropdown-trigger');
      const list = source?.querySelector('.nav-section-list');
      const overview = list?.querySelector('li:first-child a');
      if (!link || !overview) continue;
      link.classList.remove('nav-dropdown-trigger');
      overview.replaceWith(link);
      panel.append(list);
      panel.classList.add('nav-grouped-panel');
      source.remove();
    }
  }
  groupUnder('about', 'how');
  groupUnder('contact', 'suppliers', 'partnerships');

  const groups = Array.from(menu.querySelectorAll('[data-nav-dropdown]'));
  if (!groups.length) return;
  const hoverMedia = window.matchMedia('(min-width: 1101px) and (any-hover: hover) and (any-pointer: fine)');
  const closeTimers = new Map();

  function cancelClose(group) {
    window.clearTimeout(closeTimers.get(group));
    closeTimers.delete(group);
  }

  function setOpen(group, open, focusTrigger = false) {
    cancelClose(group);
    const trigger = group.querySelector('.nav-dropdown-toggle');
    const panel = group.querySelector('.nav-dropdown-panel');
    trigger.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    group.classList.toggle('is-open', open);
    if (open && window.matchMedia('(min-width: 1101px)').matches) {
      const container = group.closest('.container.nav');
      const bounds = container.getBoundingClientRect();
      const anchor = group.getBoundingClientRect();
      const rtl = getComputedStyle(trigger).direction === 'rtl';
      const desired = rtl ? anchor.right - bounds.left - panel.offsetWidth : anchor.left - bounds.left;
      const left = Math.max(0, Math.min(desired, bounds.width - panel.offsetWidth));
      panel.style.left = `${left}px`;
    } else {
      panel.style.removeProperty('left');
    }
    if (focusTrigger) trigger.focus();
  }

  function closeAll(except) {
    groups.forEach(group => { if (group !== except) setOpen(group, false); });
  }

  // Translated labels never change keyboard or visual order.
  document.addEventListener('euroagri:languagechange', () => closeAll());

  groups.forEach(group => {
    const link = group.querySelector('.nav-dropdown-trigger');
    const trigger = group.querySelector('.nav-dropdown-toggle');
    const panel = group.querySelector('.nav-dropdown-panel');
    // A mouse click can arrive just after pointerenter. It should confirm
    // the hover preview, not immediately close the menu the visitor requested.
    let hoverPreview = false;
    trigger.hidden = false;
    group.addEventListener('pointerenter', event => {
      if (!hoverMedia.matches || event.pointerType !== 'mouse') return;
      closeAll(group);
      setOpen(group, true);
      hoverPreview = true;
    });
    group.addEventListener('pointerleave', event => {
      if (!hoverMedia.matches || event.pointerType !== 'mouse') return;
      cancelClose(group);
      // Allow time to cross the space between the trigger and its panel.
      closeTimers.set(group, window.setTimeout(() => {
        closeTimers.delete(group);
        if (!panel.contains(document.activeElement)) setOpen(group, false);
      }, 300));
    });
    trigger.addEventListener('click', event => {
      const keepPreview = hoverPreview && event.detail > 0 && hoverMedia.matches;
      const open = keepPreview || trigger.getAttribute('aria-expanded') !== 'true';
      hoverPreview = false;
      closeAll(group);
      setOpen(group, open);
    });
    function openWithKeyboard(event) {
      if (event.key !== 'ArrowDown') return;
      hoverPreview = false;
      event.preventDefault();
      closeAll(group);
      setOpen(group, true);
      panel.querySelector('a')?.focus();
    }
    link.addEventListener('keydown', openWithKeyboard);
    trigger.addEventListener('keydown', openWithKeyboard);
    // Keep native link navigation, including Enter and modifier-clicks.
    group.addEventListener('click', event => {
      if (event.target.closest('a')) closeAll();
    });
    group.addEventListener('focusout', event => {
      if (event.relatedTarget && !group.contains(event.relatedTarget)) setOpen(group, false);
    });
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('[data-nav-dropdown]')) closeAll();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const open = groups.find(group => group.classList.contains('is-open'));
    if (open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(open, false, true);
    }
  }, true);
  window.addEventListener('pageshow', () => closeAll());
  window.addEventListener('hashchange', () => closeAll());
  window.addEventListener('resize', () => closeAll());
  hoverMedia.addEventListener('change', () => closeAll());
})();
