function calculateImpact({deltaCents:e,portions:t,days:n}){return![e,t,n].every(Number.isInteger)||e<1||e>500||t<1||t>5e3||n<1||n>31?null:e*t*n}function initProfitPage(){const e=[...document.querySelectorAll("[data-pain]")];function t(t,n=!1){for(const o of e){const e=o.dataset.pain===t;o.setAttribute("aria-selected",String(e)),o.tabIndex=e?0:-1,document.querySelector("#panel-"+o.dataset.pain).hidden=!e,e&&n&&o.focus()}}e.forEach((n,o)=>{n.addEventListener("click",()=>t(n.dataset.pain)),n.addEventListener("keydown",n=>{let a=o;if("ArrowRight"===n.key)a=(o+1)%e.length;else if("ArrowLeft"===n.key)a=(o+e.length-1)%e.length;else if("Home"===n.key)a=0;else{if("End"!==n.key)return;a=e.length-1}n.preventDefault(),t(e[a].dataset.pain,!0)})});for(const e of document.querySelectorAll("[data-jump-pain]"))e.addEventListener("click",()=>t(e.dataset.jumpPain));const n=document.getElementById("live-price");if(n){const e=e=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(e),t=(e,t)=>{const n=document.getElementById(e);n.textContent!==t&&(n.textContent=t,n.classList.remove("bump"),n.offsetWidth,n.classList.add("bump"))},o=()=>{const o=Number(n.value),a=Math.round(15*o),i=145+a,r=135-a;document.getElementById("live-price-out").textContent=e(o)+"/kg",t("live-chicken",e(a/100)),t("live-cost",e(i/100)),t("live-margin",e((1e3-i)/100)),t("live-delta",0===r?"±0,00 €":(r>0?"+":"−")+e(Math.abs(r)/100)),document.getElementById("live-pct").textContent=Math.round(i/10)+" %",document.getElementById("live-alarm").classList.toggle("on",i>300)};n.addEventListener("input",o),o()}const o=["impact-delta","impact-portions","impact-days"].map(e=>document.getElementById(e));if(o.some(e=>!e))return;const a=e=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(e),i=()=>{const[e,t,n]=o.map(e=>""===e.value?NaN:Number(e.value)),i=calculateImpact({deltaCents:e,portions:t,days:n});document.getElementById("impact-total").textContent=null===i?"—":a(i/100),document.getElementById("impact-formula").textContent=null===i?"":`${a(e/100)} × ${t} Portionen × ${n} Tage`,document.getElementById("impact-error").textContent=null===i?"Bitte ganze positive Werte innerhalb der angezeigten Grenzen eingeben.":""};o.forEach(e=>e.addEventListener("input",i)),i()}initProfitPage();

// Real app screenshots: tabs and a native, keyboard-accessible image viewer.
const appTabs = [...document.querySelectorAll('[data-app-tab]')];
function showAppTab(key, focus = false) {
  appTabs.forEach(tab => {
    const selected = tab.dataset.appTab === key;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    if (selected && focus) tab.focus();
  });
}
appTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => showAppTab(tab.dataset.appTab));
  tab.addEventListener('keydown', event => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % appTabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + appTabs.length) % appTabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = appTabs.length - 1;
    else return;
    event.preventDefault();
    showAppTab(appTabs[next].dataset.appTab, true);
  });
});
const viewer = document.getElementById('image-viewer');
let viewerTrigger;
document.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
  viewerTrigger = button;
  const image = document.getElementById('viewer-image');
  image.src = button.dataset.zoom;
  image.alt = button.querySelector('img').alt;
  document.getElementById('viewer-title').textContent = button.dataset.title;
  viewer.querySelector('.viewer-body').classList.toggle('is-mobile', button.dataset.zoom.includes('haccp'));
  viewer.showModal();
  document.body.style.overflow = 'hidden';
}));
document.getElementById('viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => {
  document.body.style.overflow = '';
  viewerTrigger?.focus();
});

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
