const ICON_CLOSE_LAUNCHER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>`;

const FIRST_OPEN_KEY = 'sts:first-open-seen';

// Resolved at runtime so it works whether bundled into Static Resource or local preview.
function logoUrl() {
  const scriptEl = document.currentScript || Array.from(document.scripts).find(s => /smartteach-support/.test(s.src));
  if (scriptEl && scriptEl.src) {
    return scriptEl.src.replace(/[^/]+$/, 'teaching-strategies-logo.jpg');
  }
  // Fallback: relative to wherever the page is.
  return 'teaching-strategies-logo.jpg';
}

const LOGO_HTML = `<img class="sts-launcher__logo" src="${logoUrl()}" alt="" aria-hidden="true">`;

export function createLauncher({ onClick }) {
  const button = document.createElement('button');
  button.className = 'sts-launcher';
  button.type = 'button';
  button.setAttribute('aria-label', 'Open Teaching Strategies Support');
  button.setAttribute('aria-expanded', 'false');

  const showBadge = !sessionStorage.getItem(FIRST_OPEN_KEY);
  button.innerHTML = LOGO_HTML + (showBadge ? `<span class="sts-launcher__badge" aria-hidden="true"></span>` : '');

  button.addEventListener('click', () => {
    sessionStorage.setItem(FIRST_OPEN_KEY, '1');
    onClick();
  });

  return {
    el: button,
    setOpen(isOpen) {
      button.classList.toggle('sts-launcher--open', isOpen);
      button.setAttribute('aria-expanded', String(isOpen));
      button.setAttribute('aria-label', isOpen ? 'Close Teaching Strategies Support' : 'Open Teaching Strategies Support');
      button.innerHTML = isOpen ? ICON_CLOSE_LAUNCHER : LOGO_HTML;
    }
  };
}
