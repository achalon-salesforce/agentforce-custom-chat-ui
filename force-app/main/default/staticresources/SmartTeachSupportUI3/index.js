import { createLauncher } from './launcher.js';
import { createDrawer } from './drawer.js';
import { createThread } from './thread.js';
import { createInput, renderChips } from './input.js';
import { startSession, sendMessage, sendFeedback, SUGGESTED_PROMPTS } from './api.js';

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
