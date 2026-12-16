(() => {
 const input = document.getElementById('live-price');
 if (!input) return;
 const formatter = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});
 const money = cents => formatter.format(cents/100);
 function update() {
  const chicken = Math.round(Number(input.value)*15), cost = 145+chicken, delta=135-chicken;
  const values = {'live-price-out':formatter.format(Number(input.value))+'/kg','live-chicken':money(chicken),'live-cost':money(cost),'live-margin':money(1000-cost),'live-delta':delta===0?'±0,00 €':(delta>0?'+':'−')+money(Math.abs(delta)),'live-pct':Math.round(cost/10)+' %'};
  for (const [id,value] of Object.entries(values)) document.getElementById(id).textContent=value;
  document.getElementById('live-alarm').classList.toggle('on',cost>300);
 }
 input.addEventListener('input',update);update();
})();
// One-step double opt-in signup. No request is sent before the explicit submit.
const form = document.getElementById('campaign-signup');
const submit = form.querySelector('button[type="submit"]');
const message = form.querySelector('[data-message]');
const API = 'https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-waitlist';
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled || !form.reportValidity()) return;
  const fields = new FormData(form);
  submit.disabled = true;
  submit.textContent = 'Wird gesendet …';
  message.textContent = '';
  try {
    const response = await fetch(API, {
      method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        email: fields.get('email'), consent: fields.get('consent') === 'on',
        website: fields.get('website'), ...(window.bildadCampaign || {})
      })
    });
    if (!response.ok) throw new Error('signup');
    const result = await response.json();
    const success = document.createElement('div');
    success.className = 'campaign-success';
    success.setAttribute('role', 'status');
    success.tabIndex = -1;
    success.innerHTML = result.already_confirmed
      ? '<span>Du bist dabei</span><h3>Deine E-Mail-Adresse ist bereits bestätigt.</h3><p>Du stehst auf der Warteliste. Wir schalten täglich neue Zugänge frei und melden uns bei dir.</p><p>Halte für deinen Start drei Rechnungen und ein paar vorhandene Rezepte bereit.</p>'
      : '<span>Ein Klick fehlt noch</span><h3>Bitte bestätige deine E-Mail-Adresse.</h3><p>Öffne unsere E-Mail und klicke auf den Bestätigungslink. Erst danach stehst du auf der Warteliste. Schau auch im Spam-Ordner nach.</p><p>Wir schalten täglich neue Zugänge frei. Für deinen Start brauchst du drei Rechnungen und ein paar vorhandene Rezepte.</p><p>Keine E-Mail angekommen? <a href="mailto:hello@getbildad.com">Schreib uns an hello@getbildad.com</a>.</p>';
    form.replaceWith(success);
    success.focus();
  } catch {
    submit.disabled = false;
    submit.textContent = 'Auf die Warteliste';
    message.textContent = 'Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuch es noch einmal oder schreib an hello@getbildad.com.';
    message.focus();
  }
});


// Native page scrolling drives the pinned how-it-works section; no scroll interception.
(() => {
  const track = document.querySelector('.workflow-track');
  if (!track) return;
  const frame = track.querySelector('.workflow-sticky');
  const buttons = [...track.querySelectorAll('[data-workflow-step]')];
  const panels = [...track.querySelectorAll('.workflow-visual')];
  const desktop = matchMedia('(min-width: 761px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let queued = false;
  let instantFrame;
  function select(index, instant = false) {
    if (instant) {
      cancelAnimationFrame(instantFrame);
      frame.classList.add('is-instant');
    }
    active = index;
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      panels[i].classList.toggle('is-active', i === index);
      panels[i].classList.toggle('is-before', i < index);
      panels[i].inert = i !== index;
      panels[i].setAttribute('aria-hidden', String(i !== index));
    });
    if (instant) instantFrame = requestAnimationFrame(() => {
      instantFrame = requestAnimationFrame(() => frame.classList.remove('is-instant'));
    });
  }
  function update() {
    queued = false;
    if (!desktop.matches) return;
    const top = parseFloat(getComputedStyle(frame).top);
    const distance = track.offsetHeight - frame.offsetHeight;
    if (distance <= 0) return;
    const progress = (top - track.getBoundingClientRect().top) / distance;
    const next = Math.max(0, Math.min(2, Math.floor(progress * 3)));
    if (next !== active) select(next);
  }
  buttons.forEach((button, index) => button.addEventListener('click', event => {
    select(index, event.detail === 0 || reduced.matches);
    if (!desktop.matches) return;
    const top = parseFloat(getComputedStyle(frame).top);
    const distance = track.offsetHeight - frame.offsetHeight;
    const progress = (index + 0.5) / buttons.length;
    window.scrollTo({top: scrollY + track.getBoundingClientRect().top - top + distance * progress, behavior: 'instant'});
  }));
  addEventListener('scroll', () => {
    if (!queued && desktop.matches) {
      queued = true;
      requestAnimationFrame(update);
    }
  }, {passive: true});
  addEventListener('resize', update);
  desktop.addEventListener('change', update);
  update();
})();
