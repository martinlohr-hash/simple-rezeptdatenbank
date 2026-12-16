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
