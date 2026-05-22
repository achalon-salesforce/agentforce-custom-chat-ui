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
}

// Expose mount() in case anything needs to call it (e.g., re-mount on SPA nav).
window.SmartTeachSupport = { mount };

// Auto-mount as soon as document.body exists. Loaded via Head Markup so the
// page context (not LWS sandbox) runs this.
function autoMount() {
  if (document.body) mount(document.body);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoMount);
} else {
  autoMount();
}
