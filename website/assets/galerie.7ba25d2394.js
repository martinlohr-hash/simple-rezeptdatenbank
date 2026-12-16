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
