const ICON_X = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>`;

function logoUrl() {
  const scriptEl = document.currentScript || Array.from(document.scripts).find(s => /smartteach-support/.test(s.src));
  if (scriptEl && scriptEl.src) {
    return scriptEl.src.replace(/[^/]+$/, 'teaching-strategies-logo.jpg');
  }
  return 'teaching-strategies-logo.jpg';
}

export function createDrawer({ onClose }) {
  const root = document.createElement('div');
  root.className = 'sts-drawer';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Teaching Strategies Support');
  root.setAttribute('aria-hidden', 'true');

  root.innerHTML = `
    <header class="sts-drawer__header">
      <img class="sts-drawer__logo" src="${logoUrl()}" alt="" aria-hidden="true">
      <div class="sts-drawer__title-wrap">
        <h2 class="sts-drawer__title">Teaching Strategies</h2>
        <div class="sts-drawer__subtitle">Onboarding &amp; workflow help</div>
      </div>
      <button class="sts-drawer__close" type="button" aria-label="Close">${ICON_X}</button>
    </header>
    <div class="sts-drawer__body" data-sts="body" aria-live="polite"></div>
    <div class="sts-drawer__footer" data-sts="footer"></div>
  `;

  const closeBtn = root.querySelector('.sts-drawer__close');
  closeBtn.addEventListener('click', onClose);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.classList.contains('sts-drawer--open')) onClose();
  });

  return {
    el: root,
    body: root.querySelector('[data-sts="body"]'),
    footer: root.querySelector('[data-sts="footer"]'),
    setOpen(isOpen) {
      root.classList.toggle('sts-drawer--open', isOpen);
      root.setAttribute('aria-hidden', String(!isOpen));
    }
  };
}
