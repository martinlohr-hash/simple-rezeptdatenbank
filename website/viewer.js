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
