// Campaign codes travel in links and the submitted form. No cookies or browser storage.
(() => {
  const params = new URLSearchParams(location.search);
  const campaign = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const value = params.get(key);
    // Campaign codes only. Do not retain free text, emails, click IDs or referrer URLs.
    if (value && /^[a-zA-Z0-9_-]{1,80}$/.test(value)) campaign[key] = value;
  }
  window.bildadCampaign = campaign;
  if (!Object.keys(campaign).length) return;
  document.querySelectorAll('a[href]').forEach(link => {
    const target = new URL(link.getAttribute('href'), location.href);
    if (target.origin !== location.origin || !['/', '/preise', '/preise.html', '/funktionen', '/funktionen.html'].includes(target.pathname)) return;
    for (const [key, value] of Object.entries(campaign)) target.searchParams.set(key, value);
    link.href = target.pathname + target.search + target.hash;
  });
})();

(() => {
const viewer = document.getElementById('image-viewer');
if (!viewer) return;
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


})();
