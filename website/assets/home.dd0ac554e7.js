document.documentElement.classList.add('js');

// Warteliste: beide Formulare nutzen denselben Double-Opt-in-Endpunkt. Vor dem Absenden wird nichts übertragen.
{
  const API = 'https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-waitlist';
  document.querySelectorAll('[data-signup]').forEach(form => {
    const submit = form.querySelector('[type=submit]');
    const error = form.querySelector('.error');
    const label = submit.textContent;
    const open = () => form.classList.add('open');
    form.elements.email.addEventListener('focus', open);
    form.elements.email.addEventListener('input', open);
    form.noValidate = true;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      open();
      if (submit.disabled || !form.reportValidity()) return;
      const fields = new FormData(form);
      submit.disabled = true;
      submit.textContent = 'Wird gesendet …';
      error.textContent = '';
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
        const box = document.createElement('div');
        box.className = 'success';
        box.setAttribute('role', 'status');
        box.tabIndex = -1;
        box.innerHTML = result.already_confirmed
          ? '<h3>Du stehst schon auf der Warteliste.</h3><p>Deine E-Mail-Adresse ist bestätigt. Wir schreiben dir, sobald dein Zugang bereit ist.</p>'
          : '<h3>Ein Klick fehlt noch.</h3><p>Öffne unsere E-Mail und bestätige deine Adresse. Erst danach stehst du auf der Warteliste.</p><p>Nichts angekommen? Schau im Spam-Ordner nach oder schreib an <a href="mailto:hello@getbildad.com">hello@getbildad.com</a>.</p>';
        form.replaceWith(box);
        box.focus();
      } catch {
        submit.disabled = false;
        submit.textContent = label;
        error.textContent = 'Die Anmeldung hat nicht geklappt. Bitte versuch es noch einmal oder schreib an hello@getbildad.com.';
      }
    });
  });
}

// Demo ohne E-Mail: legt eine eigene Demo an und öffnet sie in der App.
document.querySelectorAll('[data-demo]').forEach(button => button.addEventListener('click', async () => {
  const label = button.textContent, error = button.parentElement.querySelector('.error');
  button.disabled = true;
  button.textContent = 'Demo wird vorbereitet …';
  error.textContent = '';
  try {
    const response = await fetch('https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-demo-probe', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
    const data = await response.json();
    if (!data.url) throw new Error(data.error);
    location.href = data.url;
  } catch (e) {
    error.textContent = e instanceof TypeError || !e.message ? 'Die Demo lässt sich gerade nicht öffnen. Bitte versuch es später noch einmal.' : e.message;
    button.disabled = false;
    button.textContent = label;
  }
}));
// Kommt jemand per Zurück-Taste aus der Demo, sind die Knöpfe wieder benutzbar.
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

// Rechner: Hähnchen-Bowl, 150 g, 10 € netto, Ziel 32 %. Vorher 11,00 €/kg.
{
  const $ = id => document.getElementById(id);
  const euro = new Intl.NumberFormat('de-DE', {style: 'currency', currency: 'EUR'});
  const round = new Intl.NumberFormat('de-DE', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});
  const set = (id, text) => { $(id).textContent = text; };
  const update = () => {
    const price = Number($('price').value), portions = Number($('portions').value);
    const chicken = Math.round(price * 15), cost = 145 + chicken, delta = chicken - 165;
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
    set('price-out', euro.format(price) + '/kg');
    set('portions-out', portions + ' am Tag');
    set('c-chicken', euro.format(chicken / 100));
    set('c-cost', euro.format(cost / 100));
    set('c-left', euro.format((1000 - cost) / 100));
    set('m-label', delta < 0 ? 'Weniger Wareneinsatz im Monat' : 'Mehr Wareneinsatz im Monat');
    set('m-total', round.format(Math.abs(delta) / 100 * portions * 26));
    set('m-formula', `${sign}${euro.format(Math.abs(delta) / 100)} pro Portion × ${portions} Portionen × 26 Tage`);
    const over = cost > 320, percent = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 1}).format(cost / 10);
    $('c-alarm').classList.toggle('off', !over);
    set('c-alarm', over ? `Margenalarm: Wareneinsatz ${percent} %, dein Ziel ist 32 %` : `Im Ziel: Wareneinsatz ${percent} % von höchstens 32 %`);
  };
  $('price').addEventListener('input', update);
  $('portions').addEventListener('input', update);
  update();
}

// App-Ansichten
{
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const select = tab => tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      const step = {ArrowRight: 1, ArrowLeft: -1}[event.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      select(next);
      next.focus();
    });
  });
}

// Mobile Leiste: sichtbar, solange kein Anmeldeformular im Bild ist.
{
  const bar = document.querySelector('.bar'), visible = new Set();
  const watch = new IntersectionObserver(entries => {
    entries.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
    bar.classList.toggle('on', visible.size === 0);
  });
  document.querySelectorAll('.hero-copy,.final').forEach(el => watch.observe(el));
}
