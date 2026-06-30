// Auto-generated bundle -- do not edit. Source lives in src/.
(function () {
'use strict';

// ---- api.js ----
// SmartTeach Support API client.
//
// MODE controls where messages go:
//   'mock'   → in-browser canned responses (preview/local dev, no network)
//   'apex'   → real Apex REST endpoint, Experience Cloud user session auth
//   'direct' → ⚠ LOCAL TESTING ONLY ⚠ talks straight to api.salesforce.com.
//              Holds the consumer secret in the browser. NEVER ship with this on.
//
// Switch via window.STS_MODE before the bundle loads, or edit DEFAULT_MODE.

const DEFAULT_MODE = 'apex';
const MODE = (typeof window !== 'undefined' && window.STS_MODE) || DEFAULT_MODE;

const BASE_URL = '/services/apexrest/smartteach/v1';

// Direct mode talks to the local proxy (scripts/dev-server.py) which holds
// the consumer secret server-side and forwards to api.salesforce.com.
// No CORS to fight, no secrets in the browser.
const DIRECT_CONFIG = {
  proxyBase: '/sts-api',
  // Replace with the 18-char BotDefinition.Id of your agent in Setup -> Agentforce.
  agentId: '0XxgL000001lTM9SAM',
  // Replace with your org's My Domain URL (e.g. https://acme.my.salesforce.com).
  myDomain: 'https://storm-334b540c0b29db.my.salesforce.com',
  // Experience Cloud site base URL for article links.
  siteUrl: 'https://storm-334b540c0b29db.my.site.com'
};

const headers = () => ({
  'Content-Type': 'application/json',
  'Accept': 'application/json'
});

// crypto.randomUUID is blocked under Lightning Web Security in some contexts.
// Roll our own RFC4122 v4 -- not crypto-quality, fine for session keys.
function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const SAMPLES = [
  {
    match: /add (a )?child|enroll|new child/i,
    reply: `To add a child to a class:\n\n1. Open **Class Setup** from the left navigation.\n2. Select the class.\n3. Click **+ Add Child**.\n4. Enter the child's name, date of birth, and primary teacher.\n5. Click **Save**.\n\nThe child will appear on your roster within a few seconds.`,
    citations: [
      { n: 1, title: 'Adding children to a class', url: '#kb-add-child' },
      { n: 2, title: 'Class Setup overview', url: '#kb-class-setup' }
    ]
  },
  {
    match: /roster|find.*class/i,
    reply: `Your roster lives under **My Classes**:\n\n1. Click your name in the top-right.\n2. Select **My Classes**.\n3. Choose the class — the roster opens by default.\n\nIf a child you expect isn't showing up, your administrator may not have completed the enrollment step.`,
    citations: [
      { n: 1, title: 'Finding your roster', url: '#kb-roster' }
    ]
  },
  {
    match: /checkpoint/i,
    reply: `To run a checkpoint:\n\n1. Open **Assessment** from the main menu.\n2. Click **Start Checkpoint**.\n3. Select the children you want to assess.\n4. Work through each objective; ratings auto-save.\n5. Click **Finalize** to lock the checkpoint.\n\nFinalized checkpoints feed into your reporting dashboard.`,
    citations: [
      { n: 1, title: 'Running a checkpoint', url: '#kb-checkpoint' },
      { n: 2, title: 'Checkpoint best practices video', url: '#video-checkpoint' }
    ]
  },
  {
    match: /license|renew|expired/i,
    reply: `License renewals are handled by our renewals team, not tech support.\n\nReach out at **renewals@teachingstrategies.com** or call **800-637-3652** and they'll get your seats reactivated.`,
    citations: [
      { n: 1, title: 'License renewals contact', url: '#kb-renewals' }
    ]
  },
  {
    match: /lock|locked out|password|reset|access/i,
    reply: `If you're locked out:\n\n1. From the sign-in screen, click **Forgot password?**.\n2. Enter the email associated with your account.\n3. Check your inbox for a reset link (allow up to 5 minutes).\n\nIf the email doesn't arrive, your administrator can reset access from the **Users** page.`,
    citations: [
      { n: 1, title: 'Resetting your password', url: '#kb-password' }
    ]
  }
];

const FALLBACK = {
  reply: `I'm not finding a confident answer for that in our help docs. Want me to open a support ticket with this conversation attached?`,
  citations: [],
  abstained: true
};

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function mockSend(message) {
  await delay(700 + Math.random() * 600);
  const hit = SAMPLES.find(s => s.match.test(message));
  if (!hit) return { id: uuid(), ...FALLBACK };
  return { id: uuid(), reply: hit.reply, citations: hit.citations, abstained: false };
}

// ---------- direct mode (browser → local proxy → Salesforce) ----------

async function directCall(path, options = {}) {
  // path is the Agent API path AFTER /einstein/ai-agent/v1/, e.g. "agents/{id}/sessions"
  const res = await fetch(`${DIRECT_CONFIG.proxyBase}/${path}`, {
    method: options.method || 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(options.headers || {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (!res.ok) throw new Error(`Proxy ${res.status}: ${await res.text()}`);
  if (res.status === 204 || res.headers.get('content-length') === '0') return {};
  const text = await res.text();
  return text ? JSON.parse(text) : {};
}

async function resolveDirectCitations(rawRefs) {
  const citations = [];
  let n = 1;
  for (const ref of rawRefs) {
    const rawUrl = ref.value || '';
    // Extract ka0... record ID from the Lightning URL
    const idMatch = rawUrl.match(/\/(ka0\w{12,15})$/);
    if (idMatch) {
      const kavId = idMatch[1];
      try {
        const res = await fetch(`${DIRECT_CONFIG.proxyBase}/kav/${kavId}`);
        if (res.ok) {
          const kav = await res.json();
          citations.push({ n: n++, title: kav.Title || 'Knowledge Article', url: `${DIRECT_CONFIG.siteUrl}/s/article/${kav.UrlName}` });
          continue;
        }
      } catch (_) {}
    }
    citations.push({ n: n++, title: 'Knowledge Article', url: rawUrl });
  }
  return citations;
}


async function directMapResponse(payload) {
  const messages = payload.messages || [];
  const first = messages.find(m => m.message) || {};
  const reply = first.message || '';
  const allRefs = messages.flatMap(m => m.citedReferences || []);
  const citations = await resolveDirectCitations(allRefs);
  return {
    id: first.id || uuid(),
    reply,
    citations,
    abstained: !reply || /i.{0,2}don.t know|cannot answer|not finding|unable to find/i.test(reply)
  };
}

let _directSeqByConversation = new Map();

function buildVariables(currentPage) {
  if (!currentPage) return undefined;
  return [{ name: 'currentPage', type: 'Text', value: currentPage }];
}

async function directStartSession() {
  const currentPage = window.location.pathname;
  console.log('[STS] directStartSession — currentPage:', currentPage);
  const data = await directCall(
    `agents/${DIRECT_CONFIG.agentId}/sessions`,
    {
      body: {
        externalSessionKey: uuid(),
        instanceConfig: { endpoint: DIRECT_CONFIG.myDomain },
        streamingCapabilities: { chunkTypes: ['Text'] },
        bypassUser: true,
        variables: buildVariables(currentPage)
      }
    }
  );
  _directSeqByConversation.set(data.sessionId, 0);
  return { sessionId: data.sessionId };
}

async function directSendMessage(sessionId, message) {
  const seq = (_directSeqByConversation.get(sessionId) || 0) + 1;
  _directSeqByConversation.set(sessionId, seq);
  const currentPage = window.location.pathname;
  console.log('[STS] directSendMessage — currentPage:', currentPage, '| session:', sessionId);
  const data = await directCall(
    `sessions/${sessionId}/messages`,
    { body: { message: { sequenceId: seq, type: 'Text', text: message }, variables: buildVariables(currentPage) } }
  );
  return directMapResponse(data);
}

async function directEndSession(sessionId) {
  await directCall(`sessions/${sessionId}`, {
    method: 'DELETE',
    headers: { 'x-session-end-reason': 'UserRequest' }
  });
  _directSeqByConversation.delete(sessionId);
}

// ---------- apex mode (Experience Cloud) ----------

async function http(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: headers(),
    credentials: 'same-origin',
    body: body == null ? undefined : JSON.stringify(body)
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

async function startSession() {
  if (MODE === 'mock') return { sessionId: uuid() };
  if (MODE === 'direct') return directStartSession();
  const currentPage = window.location.pathname;
  console.log('[STS] startSession — currentPage:', currentPage);
  return http('/sessions', { currentPage });
}

async function sendMessage(sessionId, message, context = {}) {
  if (MODE === 'mock') return mockSend(message);
  if (MODE === 'direct') return directSendMessage(sessionId, message);
  const currentPage = window.location.pathname;
  console.log('[STS] sendMessage — currentPage:', currentPage, '| session:', sessionId);
  const result = await http(`/sessions/${sessionId}/messages`, { message, currentPage, ...context });
  return result;
}

async function sendFeedback(sessionId, payload) {
  if (MODE === 'mock') { console.log('feedback', payload); return { ok: true }; }
  if (MODE === 'direct') { console.log('feedback (direct, not persisted)', payload); return { ok: true }; }
  return http(`/sessions/${sessionId}/feedback`, payload);
}

async function createTicket(sessionId, transcript, subject) {
  if (MODE === 'mock') { await delay(500); return { caseNumber: '00' + Math.floor(Math.random() * 100000) }; }
  if (MODE === 'direct') { return { caseNumber: 'DIRECT-MODE-NO-CASE' }; }
  return http(`/sessions/${sessionId}/handoff`, { transcript, subject });
}

async function endSession(sessionId) {
  if (!sessionId || MODE === 'mock') return { ok: true };
  if (MODE === 'direct') {
    try { await directEndSession(sessionId); } catch (e) { /* best-effort */ }
    return { ok: true };
  }
  await fetch(`${BASE_URL}/sessions/${sessionId}`, {
    method: 'DELETE',
    headers: headers(),
    credentials: 'same-origin'
  });
  return { ok: true };
}

const SUGGESTED_PROMPTS = [
  'How do I reset my SmartTeach password?',
  'How do I finalize checkpoint ratings?',
  'How do I transfer a child to another account?',
  'How do I get my CDA hours on Quorum?'
];

// ---- launcher.js ----
const ICON_CLOSE_LAUNCHER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>`;

const FIRST_OPEN_KEY = 'sts:first-open-seen';

// Resolved at runtime so it works whether bundled into Static Resource or local preview.
function logoUrl() {
  const scriptEl = document.currentScript || Array.from(document.scripts).find(s => /smartteach-support/.test(s.src));
  if (scriptEl && scriptEl.src) {
    return scriptEl.src.replace(/[^/]+$/, 'teaching-strategies-logo.jpg');
  }
  return 'teaching-strategies-logo.jpg';
}

const LOGO_HTML = `<img class="sts-launcher__logo" src="${logoUrl()}" alt="" aria-hidden="true">`;

function createLauncher({ onClick }) {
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

// ---- drawer.js ----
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

function createDrawer({ onClose, onNewConversation }) {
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

// ---- thread.js ----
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

function createThread(container, { onFeedback }) {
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

// ---- input.js ----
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

function createInput(container, { onSend, onNewConversation }) {
  container.innerHTML = `
    <div class="sts-disclaimer">${ICON_WARN}<span>Responses are AI-generated. Verify critical steps.</span></div>
    <div class="sts-input-row">
      <textarea class="sts-input" data-sts="textarea" rows="1" placeholder="Ask a question…" aria-label="Type a question"></textarea>
      <button class="sts-send" data-sts="send" type="button" aria-label="Send">${ICON_SEND}</button>
    </div>
    <div class="sts-poweredby" aria-label="Powered by Agentforce">
      <span>Powered by</span>
      <img class="sts-poweredby__logo" src="${AGENTFORCE_LOGO_URL}" alt="Agentforce">
    </div>
  `;

  const textarea = container.querySelector('[data-sts="textarea"]');
  const sendBtn = container.querySelector('[data-sts="send"]');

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

  return {
    setBusy(busy) {
      textarea.disabled = busy;
      sendBtn.disabled = busy;
    },
    focus() { textarea.focus(); }
  };
}

function renderChips(container, prompts, onPick) {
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

// ---- index.js ----

let session = null;
let isOpen = false;
let transcript = [];
let mounted = false;

function ensureFonts() {
  if (document.getElementById('sts-fonts')) return;
  const link = document.createElement('link');
  link.id = 'sts-fonts';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Mulish:wght@400;500;600;700;800&display=swap';
  document.head.appendChild(link);
}

async function ensureSession() {
  if (!session) session = await startSession();
  return session;
}

function mount(rootEl) {
  if (mounted) return;
  mounted = true;

  ensureFonts();

  const root = rootEl || document.body;

  const drawer = createDrawer({
    onClose: () => {
      isOpen = false;
      drawer.setOpen(false);
      launcher.setOpen(false);
    },
    onNewConversation: () => {
      transcript = [];
      session = null;
      thread.clear();
      showEmptyState();
    }
  });

  const launcher = createLauncher({
    onClick: () => {
      isOpen = !isOpen;
      drawer.setOpen(isOpen);
      launcher.setOpen(isOpen);
      if (isOpen) {
        ensureSession();
        if (transcript.length === 0) showEmptyState();
        setTimeout(() => input.focus(), 220);
      }
    }
  });

  const thread = createThread(drawer.body, {
    onFeedback: async (payload) => {
      await sendFeedback(session?.sessionId, payload);
    }
  });

  const input = createInput(drawer.footer, {
    onSend: handleSend,
    onNewConversation: () => {
      transcript = [];
      session = null;
      thread.clear();
      showEmptyState();
    }
  });

  function showEmptyState() {
    renderChips(drawer.body, SUGGESTED_PROMPTS, (p) => handleSend(p));
  }

  async function handleSend(text) {
    await ensureSession();
    transcript.push({ role: 'user', text });
    thread.renderUser(text);
    input.setBusy(true);
    thread.renderTyping();
    try {
      const resp = await sendMessage(session.sessionId, text, {
        route: window.location.pathname,
        role: 'admin',
        entitlements: ['smartteach-core']
      });
      transcript.push({ role: 'bot', text: resp.reply, citations: resp.citations });
      thread.renderBot({
        id: resp.id,
        text: resp.reply,
        citations: resp.citations,
        abstained: resp.abstained
      });
    } catch (err) {
      console.error('[STS] handleSend error:', err);
      thread.renderBot({
        id: 'err-' + Date.now(),
        text: "Something went wrong. Try again or contact support.",
        citations: []
      });
    } finally {
      input.setBusy(false);
      input.focus();
    }
  }

  root.appendChild(drawer.el);
  root.appendChild(launcher.el);

  // Public hook so home-page cards (or any element) can deep-link a prompt.
  window.STSAskQuestion = function (text) {
    if (!isOpen) {
      isOpen = true;
      drawer.setOpen(true);
      launcher.setOpen(true);
    }
    ensureSession();
    if (transcript.length === 0) showEmptyState();
    setTimeout(() => handleSend(text), 80);
  };
  window.STSOpenDrawer = function () {
    if (!isOpen) {
      isOpen = true;
      drawer.setOpen(true);
      launcher.setOpen(true);
      ensureSession();
      if (transcript.length === 0) showEmptyState();
    }
  };

  // Auto-wire any element on the page with data-sts-ask="..." or data-sts-open
  // so HTML Block content (which can't use onclick) can drive the drawer.
  // Also intercept anchor links pointing to #sts-open or #sts-ask=... since
  // theme hero CTAs only support URL targets, not onclick handlers.
  document.addEventListener('click', (e) => {
    const askEl = e.target.closest('[data-sts-ask]');
    if (askEl) {
      e.preventDefault();
      window.STSAskQuestion(askEl.getAttribute('data-sts-ask'));
      return;
    }
    const openEl = e.target.closest('[data-sts-open]');
    if (openEl) {
      e.preventDefault();
      window.STSOpenDrawer();
      return;
    }
    const anchor = e.target.closest('a[href]');
    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      if (href.endsWith('#sts-open')) {
        e.preventDefault();
        window.STSOpenDrawer();
        return;
      }
      const askMatch = href.match(/#sts-ask=(.+)$/);
      if (askMatch) {
        e.preventDefault();
        try {
          window.STSAskQuestion(decodeURIComponent(askMatch[1]));
        } catch (_) {
          window.STSAskQuestion(askMatch[1]);
        }
      }
    }
  });
}

// Expose mount() in case anything needs to call it (e.g., re-mount on SPA nav).
window.SmartTeachSupport = { mount };

// Auto-mount as soon as document.body exists. Loaded via Head Markup so the
// page context (not LWS sandbox) runs this.
function autoMount() {
  try {
    console.log('[STS] autoMount called, body:', !!document.body, 'readyState:', document.readyState);
    if (document.body) mount(document.body);
    console.log('[STS] mount complete');
  } catch(err) {
    console.error('[STS] autoMount error:', err);
  }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoMount);
} else {
  autoMount();
}
})();
