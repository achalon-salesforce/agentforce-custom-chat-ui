// Bot avatar -- AI-generated butterfly mascot in TS brand colors.
function avatarUrl() {
  const scriptEl = document.currentScript || Array.from(document.scripts).find(s => /smartteach-support/.test(s.src));
  if (scriptEl && scriptEl.src) {
    return scriptEl.src.replace(/[^/]+$/, 'bot-avatar.png');
  }
  return 'bot-avatar.png';
}
const BOT_AVATAR = `<img class="sts-avatar__img" src="${avatarUrl()}" alt="" aria-hidden="true">`;

const ICON_THUMBS_UP = `<svg viewBox="0 0 24 24"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>`;
const ICON_THUMBS_DOWN = `<svg viewBox="0 0 24 24"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg>`;
const ICON_COPY = `<svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`;

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function formatBody(text) {
  let html = escapeHtml(text);
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/^\s*\d+\.\s+(.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*?<\/li>(\n|$))+/gs, m => `<ol>${m.replace(/\n/g, '')}</ol>`);
  return html;
}

export function createThread(container, { onFeedback }) {
  function scrollToBottom() {
    requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
  }

  function renderUser(text) {
    const wrap = document.createElement('div');
    wrap.className = 'sts-message sts-message--user';
    wrap.innerHTML = `<div class="sts-bubble">${escapeHtml(text)}</div>`;
    container.appendChild(wrap);
    scrollToBottom();
  }

  const LOADING_PHRASES = [
    'Thinking…',
    'Searching the help docs…',
    'Reviewing the right answer…',
    'Drafting your response…',
    'Almost there…'
  ];

  function renderTyping() {
    const wrap = document.createElement('div');
    wrap.className = 'sts-message sts-message--bot';
    wrap.dataset.typing = '1';
    wrap.innerHTML = `
      <div class="sts-avatar">${BOT_AVATAR}</div>
      <div class="sts-message__content">
        <div class="sts-typing">
          <span class="sts-typing__dot"></span>
          <span class="sts-typing__dot"></span>
          <span class="sts-typing__dot"></span>
          <span class="sts-typing__text" data-phrase>Thinking…</span>
        </div>
      </div>`;
    container.appendChild(wrap);
    scrollToBottom();

    // Cycle through loading phrases every 2.2 seconds.
    const phraseEl = wrap.querySelector('[data-phrase]');
    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % LOADING_PHRASES.length;
      if (!phraseEl.isConnected) { clearInterval(interval); return; }
      phraseEl.style.opacity = 0;
      setTimeout(() => {
        phraseEl.textContent = LOADING_PHRASES[i];
        phraseEl.style.opacity = 1;
      }, 180);
    }, 2200);
    wrap._stsLoadingInterval = interval;

    return wrap;
  }

  function renderBot({ id, text, citations = [], abstained = false }) {
    const typingEl = container.querySelector('[data-typing]');
    if (typingEl) {
      if (typingEl._stsLoadingInterval) clearInterval(typingEl._stsLoadingInterval);
      typingEl.remove();
    }

    const wrap = document.createElement('div');
    wrap.className = 'sts-message sts-message--bot';
    wrap.dataset.messageId = id;

    const citeHtml = citations.length
      ? `<div class="sts-citations">${citations.map(c =>
          `<a class="sts-citation" href="${escapeHtml(c.url)}">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0"><path d="M7.5 1.5H10.5V4.5M10.5 1.5L5.5 6.5M5 2.5H1.5V10.5H9.5V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            ${escapeHtml(c.title)}</a>`
        ).join('')}</div>`
      : '';

    const renderedBody = formatBody(text);
    wrap.innerHTML = `
      <div class="sts-avatar">${BOT_AVATAR}</div>
      <div class="sts-message__content">
        <div class="sts-bubble" data-bubble><span data-typewriter></span><span class="sts-caret">&#9612;</span></div>
        <div class="sts-citations-wrap" data-citations style="opacity:0;transform:translateY(4px);transition:opacity 250ms ease,transform 250ms ease;">${citeHtml}</div>
        <div class="sts-actions" data-actions style="opacity:0;transform:translateY(4px);transition:opacity 250ms ease,transform 250ms ease;">
          <button class="sts-action-btn" data-act="up" aria-label="Helpful">${ICON_THUMBS_UP}</button>
          <button class="sts-action-btn" data-act="down" aria-label="Not helpful">${ICON_THUMBS_DOWN}</button>
          <button class="sts-action-btn" data-act="copy" aria-label="Copy">${ICON_COPY}</button>
        </div>
      </div>
    `;

    wrap.querySelector('[data-act="up"]').addEventListener('click', (e) => {
      e.currentTarget.classList.add('sts-action-btn--active');
      onFeedback({ messageId: id, vote: 'up' });
    });

    wrap.querySelector('[data-act="down"]').addEventListener('click', (e) => {
      e.currentTarget.classList.add('sts-action-btn--active');
      const form = document.createElement('form');
      form.className = 'sts-thumbsdown-form';
      form.innerHTML = `<input type="text" placeholder="What was wrong? (optional)" /><button type="submit">Send</button>`;
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        onFeedback({ messageId: id, vote: 'down', text: form.querySelector('input').value });
        form.replaceWith(Object.assign(document.createElement('div'), {
          className: 'sts-disclaimer',
          textContent: 'Thanks for the feedback.'
        }));
      });
      wrap.appendChild(form);
      form.querySelector('input').focus();
    });

    wrap.querySelector('[data-act="copy"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(text);
        btn.innerHTML = ICON_CHECK;
        setTimeout(() => { btn.innerHTML = ICON_COPY; }, 2000);
      } catch {}
    });

    container.appendChild(wrap);
    scrollToBottom();
    typewriter(wrap, renderedBody);
  }

  function typewriter(wrap, finalHtml) {
    // Reveal characters at ~30ms each (smooth, ~33 cps).
    // Use a hidden buffer with the final HTML and a visible target that grows.
    const target = wrap.querySelector('[data-typewriter]');
    const caret = wrap.querySelector('.sts-caret');
    const citations = wrap.querySelector('[data-citations]');
    const actions = wrap.querySelector('[data-actions]');

    // Pull plain text out of the final HTML for the typewriter effect.
    // We apply the final HTML at the end so formatting (bold, lists, code) renders.
    const tmp = document.createElement('div');
    tmp.innerHTML = finalHtml;
    const plainText = tmp.textContent || '';

    let i = 0;
    const stepMs = 14; // ~70 chars/sec — feels like Claude's pace
    const stepChars = 2;

    function tick() {
      if (i >= plainText.length) {
        // Done — replace plain text with the formatted HTML, hide caret, fade in citations + actions.
        target.innerHTML = finalHtml;
        if (caret) caret.style.display = 'none';
        if (citations) {
          citations.style.opacity = '1';
          citations.style.transform = 'translateY(0)';
        }
        if (actions) {
          actions.style.opacity = '1';
          actions.style.transform = 'translateY(0)';
        }
        scrollToBottom();
        return;
      }
      i = Math.min(plainText.length, i + stepChars);
      target.textContent = plainText.slice(0, i);
      // keep scrolled to bottom while typing if user hasn't scrolled up
      const isAtBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 40;
      if (isAtBottom) scrollToBottom();
      setTimeout(tick, stepMs);
    }
    tick();
  }

  function clear() { container.innerHTML = ''; }

  return { renderUser, renderTyping, renderBot, clear, scrollToBottom };
}
