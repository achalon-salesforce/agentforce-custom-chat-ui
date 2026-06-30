const ICON_X = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>`;
const ICON_NEW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm1 13h-2v-3H8v-2h3V8h2v3h3v2h-3v3z"/></svg>`;

const WIDTH_KEY = 'sts:drawer-width';
const MIN_WIDTH = 360;
const MAX_WIDTH = 720;

function logoUrl() {
  const scriptEl = document.currentScript || Array.from(document.scripts).find(s => /smartteach-support/.test(s.src));
  if (scriptEl && scriptEl.src) {
    return scriptEl.src.replace(/[^/]+$/, 'teaching-strategies-logo.jpg');
  }
  return 'teaching-strategies-logo.jpg';
}

export function createDrawer({ onClose, onNewConversation }) {
  const root = document.createElement('div');
  root.className = 'sts-drawer';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Teaching Strategies Support');
  root.setAttribute('aria-hidden', 'true');

  root.innerHTML = `
    <div class="sts-drawer__resize" data-sts="resize" aria-hidden="true" title="Drag to resize"></div>
    <header class="sts-drawer__header">
      <img class="sts-drawer__logo" src="${logoUrl()}" alt="" aria-hidden="true">
      <div class="sts-drawer__title-wrap">
        <h2 class="sts-drawer__title">Teaching Strategies</h2>
        <div class="sts-drawer__subtitle">Onboarding &amp; workflow help</div>
      </div>
      <button class="sts-drawer__icon-btn" data-sts="new-convo" type="button" aria-label="New conversation" title="New conversation">${ICON_NEW}</button>
      <button class="sts-drawer__icon-btn" data-sts="close" type="button" aria-label="Close" title="Close">${ICON_X}</button>
    </header>
    <div class="sts-drawer__body" data-sts="body" aria-live="polite"></div>
    <div class="sts-drawer__footer" data-sts="footer"></div>
  `;

  // Restore last width
  const savedWidth = parseInt(sessionStorage.getItem(WIDTH_KEY) || '0', 10);
  if (savedWidth >= MIN_WIDTH && savedWidth <= MAX_WIDTH) {
    root.style.width = savedWidth + 'px';
  }

  root.querySelector('[data-sts="close"]').addEventListener('click', onClose);
  root.querySelector('[data-sts="new-convo"]').addEventListener('click', () => {
    if (onNewConversation) onNewConversation();
  });

  // Drag-to-resize on the left edge
  const handle = root.querySelector('[data-sts="resize"]');
  let isResizing = false;
  handle.addEventListener('mousedown', (e) => {
    isResizing = true;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (!isResizing) return;
    const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, window.innerWidth - e.clientX));
    root.style.width = newWidth + 'px';
  });
  document.addEventListener('mouseup', () => {
    if (!isResizing) return;
    isResizing = false;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    const w = parseInt(root.style.width || '0', 10);
    if (w) sessionStorage.setItem(WIDTH_KEY, String(w));
  });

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
