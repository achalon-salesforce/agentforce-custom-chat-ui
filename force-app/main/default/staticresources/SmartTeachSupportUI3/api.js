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

export async function startSession() {
  if (MODE === 'mock') return { sessionId: uuid() };
  if (MODE === 'direct') return directStartSession();
  const currentPage = window.location.pathname;
  console.log('[STS] startSession — currentPage:', currentPage);
  return http('/sessions', { currentPage });
}

export async function sendMessage(sessionId, message, context = {}) {
  if (MODE === 'mock') return mockSend(message);
  if (MODE === 'direct') return directSendMessage(sessionId, message);
  const currentPage = window.location.pathname;
  console.log('[STS] sendMessage — currentPage:', currentPage, '| session:', sessionId);
  const result = await http(`/sessions/${sessionId}/messages`, { message, currentPage, ...context });
  return result;
}

export async function sendFeedback(sessionId, payload) {
  if (MODE === 'mock') { console.log('feedback', payload); return { ok: true }; }
  if (MODE === 'direct') { console.log('feedback (direct, not persisted)', payload); return { ok: true }; }
  return http(`/sessions/${sessionId}/feedback`, payload);
}

export async function createTicket(sessionId, transcript, subject) {
  if (MODE === 'mock') { await delay(500); return { caseNumber: '00' + Math.floor(Math.random() * 100000) }; }
  if (MODE === 'direct') { return { caseNumber: 'DIRECT-MODE-NO-CASE' }; }
  return http(`/sessions/${sessionId}/handoff`, { transcript, subject });
}

export async function endSession(sessionId) {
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

export const SUGGESTED_PROMPTS = [
  'How do I reset my SmartTeach password?',
  'How do I finalize checkpoint ratings?',
  'How do I transfer a child to another account?',
  'How do I get my CDA hours on Quorum?'
];
