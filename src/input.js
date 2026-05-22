const ICON_SEND = `<svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`;
const ICON_WARN = `<svg viewBox="0 0 24 24" width="12" height="12" style="fill:#6B6B6B" aria-hidden="true"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>`;

function assetUrl(name) {
  const scriptEl = document.currentScript || Array.from(document.scripts).find(s => /smartteach-support/.test(s.src));
  if (scriptEl && scriptEl.src) {
    return scriptEl.src.replace(/[^/]+$/, name);
  }
  return name;
}
const BOT_AVATAR_HTML = `<img class="sts-avatar__img" src="${assetUrl('bot-avatar.png')}" alt="" aria-hidden="true">`;
const AGENTFORCE_LOGO_URL = assetUrl('agentforce-logo.png');

export function createInput(container, { onSend, onNewConversation }) {
  container.innerHTML = `
    <div class="sts-disclaimer">${ICON_WARN}<span>Responses are AI-generated. Verify critical steps.</span></div>
    <div class="sts-input-row">
      <textarea class="sts-input" data-sts="textarea" rows="1" placeholder="Ask a question…" aria-label="Type a question"></textarea>
      <button class="sts-send" data-sts="send" type="button" aria-label="Send">${ICON_SEND}</button>
    </div>
    <div class="sts-footer-actions">
      <span></span>
      <button class="sts-link-btn" data-sts="new" type="button">New conversation</button>
    </div>
    <div class="sts-poweredby" aria-label="Powered by Agentforce">
      <span>Powered by</span>
      <img class="sts-poweredby__logo" src="${AGENTFORCE_LOGO_URL}" alt="Agentforce">
    </div>
  `;

  const textarea = container.querySelector('[data-sts="textarea"]');
  const sendBtn = container.querySelector('[data-sts="send"]');
  const newBtn = container.querySelector('[data-sts="new"]');

  function autosize() {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
  }

  function submit() {
    const v = textarea.value.trim();
    if (!v) return;
    textarea.value = '';
    autosize();
    onSend(v);
  }

  textarea.addEventListener('input', autosize);
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  });
  sendBtn.addEventListener('click', submit);
  newBtn.addEventListener('click', onNewConversation);

  return {
    setBusy(busy) {
      textarea.disabled = busy;
      sendBtn.disabled = busy;
    },
    focus() { textarea.focus(); }
  };
}

export function renderChips(container, prompts, onPick) {
  const wrap = document.createElement('div');
  wrap.className = 'sts-message sts-message--bot';
  wrap.innerHTML = `
    <div class="sts-avatar">${BOT_AVATAR_HTML}</div>
    <div class="sts-message__content">
      <div class="sts-bubble">Hi! I'm your Teaching Strategies Support assistant. How can I help you today?</div>
      <div class="sts-chips" data-sts="chips"></div>
    </div>
  `;
  const chipBox = wrap.querySelector('[data-sts="chips"]');
  prompts.forEach(p => {
    const b = document.createElement('button');
    b.className = 'sts-chip';
    b.type = 'button';
    b.textContent = p;
    b.addEventListener('click', () => onPick(p));
    chipBox.appendChild(b);
  });
  container.appendChild(wrap);
}
