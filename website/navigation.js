// Native dialog supplies focus containment, Escape and an inert page behind the menu.
(() => {
  const trigger = document.querySelector('[data-menu-open]');
  const menu = document.getElementById('mobile-menu');
  if (!trigger || !menu) return;
  let previousOverflow;
  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    previousOverflow = document.body.style.overflow;
    menu.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  });
  menu.querySelector('[data-menu-close]').addEventListener('click', () => menu.close());
  menu.addEventListener('click', event => { if (event.target === menu) menu.close(); });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => menu.close()));
  menu.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow || '';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus();
  });
  matchMedia('(min-width: 961px)').addEventListener('change', event => {
    if (event.matches && menu.open) menu.close();
  });
})();
