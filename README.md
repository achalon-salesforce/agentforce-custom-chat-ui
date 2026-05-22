# Custom Agentforce Chat UI for Experience Cloud

A worked example of putting a fully custom chat UI on top of an Agentforce agent and embedding it in an Experience Cloud site — without LWC restrictions on the user-facing surface.

> **What you get:** vanilla HTML/CSS/JS drawer in a Static Resource, dropped onto any Experience Cloud page via a tiny LWC wrapper or Head Markup. Talks to the Salesforce Agent API via an Apex `@RestResource` proxy backed by an External Credential + Named Credential. Includes a local Python dev server for laptop testing.

![drawer screenshot placeholder](docs/drawer.png)

---

## Why build this

The out-of-the-box Embedded Service / Enhanced Chat surfaces work, but if you want full control over the chat UX — citations as colored chips, custom suggested-prompt rendering, branded animations, your own loading copy, "powered by" footer, etc. — you eventually outgrow them. The custom-connections pattern lets you build any UI you want and treat the agent as a backend.

This repo is the smallest viable end-to-end build of that pattern.

---

## Architecture

```
┌─ Experience Cloud page ─────────────────────────────────┐
│  Head Markup loads /sfsites/c/resource/.../bundle.js    │
│  Drawer JS calls /services/apexrest/...                 │
└─────────────────────────────────────────────────────────┘
                       │
                       ▼
┌─ Apex (this repo) ──────────────────────────────────────┐
│  AgentApiSupport.cls          @RestResource proxy       │
│  AgentApiClient.cls           HTTP client               │
│  KBSearchAction.cls           @InvocableMethod stub     │
└─────────────────────────────────────────────────────────┘
                       │  callout:Agent_API/...
                       ▼
┌─ External Credential + Named Credential ────────────────┐
│  Client Credentials Flow (server-to-server OAuth)       │
└─────────────────────────────────────────────────────────┘
                       │
                       ▼
       https://api.salesforce.com/einstein/ai-agent/v1/...
                       │
                       ▼
              Your Agentforce agent
```

The agent is configured in Setup → Agentforce. This repo doesn't ship one — bring your own.

---

## Repo layout

```
src/                              Chat UI source (HTML/CSS/JS, no framework)
├── api.js                        mock | direct (local proxy) | apex modes
├── launcher.js                   bottom-right floating button
├── drawer.js                     slide-out shell
├── thread.js                     bubbles, citations, thumbs, copy
├── input.js                      textarea + suggested chips + footer
├── index.js                      glue + auto-mount
├── styles.css                    BEM-ish styles, brand palette CSS vars
├── bot-avatar.png                AI-generated mascot (Nano Banana)
└── agentforce-logo.png           "Powered by Agentforce" wordmark

force-app/main/default/
├── classes/                      Apex
├── externalCredentials/          OAuth flow definition
├── namedCredentials/             callout:Agent_API
├── permissionsets/               for guest + authenticated users
├── remoteSiteSettings/           token + agent api hosts
├── cspTrustedSites/              api.salesforce.com
├── lwc/smartTeachSupport/        wrapper that loads the bundle
└── staticresources/SmartTeachSupportUI/
                                  Built bundle (regenerate via script)

scripts/
├── build-static-resource.sh      Copies src/ -> static resource + IIFE bundle
├── dev-server.py                 Local proxy: laptop -> Salesforce Agent API
└── smoke-test.apex               Anonymous Apex that exercises the chain

preview/index.html                Local preview harness (talks to dev-server.py)
EMBED.md                          Setup-UI walkthrough for non-technical setup
```

---

## Prerequisites

In your Salesforce org:

1. **Activated Agentforce agent** — Setup → Agentforce → New (or use an existing one).
   Note the agent's Developer Name (e.g. `Agentforce_Service_Agent`).
2. **External Client App** — Setup → External Client App Manager → New.
   - Enable **Client Credentials Flow**
   - OAuth scopes: `api`, `chatbot_api`, `sfap_api`, `refresh_token`/`offline_access`
   - Run As: a dedicated integration user
   - Save the **Consumer Key** and **Consumer Secret**
3. **My Domain URL** — e.g. `https://acme.my.salesforce.com`
4. **Experience Cloud site** — any LWR or Aura template; doesn't matter which
5. **`sf` CLI** authenticated to the org

On your laptop (for local dev):

- Python 3 (stdlib only — `dev-server.py` has no deps)
- `gh` CLI if you want to fork/clone

---

## Quick start

### 1. Configure

```bash
git clone <this-repo>
cd <repo>
cp .env.example .env
# Edit .env -- fill in My Domain, consumer key, consumer secret
```

Edit `src/api.js` and replace:

```js
agentId: 'PASTE_AGENT_ID_HERE',
myDomain: 'https://YOUR-MY-DOMAIN.my.salesforce.com'
```

### 2. Local preview (no Salesforce deploy needed)

```bash
python3 scripts/dev-server.py
# Open http://localhost:8765/preview/index.html
```

The dev-server mints OAuth tokens on your behalf and proxies to the Agent API. Nothing in the browser sees your Consumer Secret.

### 3. Deploy to your org

```bash
# Build the Static Resource bundle
./scripts/build-static-resource.sh

# Push everything
sf project deploy start -d force-app

# Run the smoke test (Apex -> Named Credential -> Agent API)
sf apex run -f scripts/smoke-test.apex
```

If the smoke test prints `STATUS: 200` and an agent reply, your auth chain works.

### 4. Embed in Experience Cloud

Two options:

**Option A — Head Markup (simplest):**
Setup → All Sites → Builder → Settings → Advanced → Edit Head Markup:

```html
<link rel="stylesheet" href="/sfsites/c/resource/SmartTeachSupportUI/styles.css">
<script src="/sfsites/c/resource/SmartTeachSupportUI/smartteach-support.bundle.js" defer></script>
```

**Option B — LWC component:**
Drop the **SmartTeach Support** custom component (in Components → Custom) onto any page. The wrapper LWC injects the bundle via a regular `<script>` tag (not `loadScript`, which sandboxes globals under Lightning Web Security).

Publish the site.

---

## Three runtime modes

The same UI bundle has three modes (see `src/api.js` → `MODE` constant):

| Mode | What it does | When to use |
|---|---|---|
| `mock` | In-browser canned responses | UI iteration without any Salesforce |
| `direct` | Calls `/sts-api/*` on the local Python proxy | Laptop testing against a real agent |
| `apex` | Calls `/services/apexrest/smartteach/v1/*` | Production / Experience Cloud |

The bundle defaults to `apex`. Override per-page with `window.STS_MODE = 'mock'` before the script loads.

---

## Permissions reference

Whichever user calls the Apex REST endpoints needs:

- **Apex class access** to `SmartTeachSupportApi`, `SmartTeachAgentClient`, `SmartTeachKBSearchAction`
- **External Credential Principal Access** to `SmartTeach_Agent_External - default`
- **`UserExternalCredential` object read**
- (Optional) **Case create** if you want the in-chat handoff endpoint to file tickets

For **authenticated users** (real Customer Community / Partner Community licenses): assign the `SmartTeach_Support_User` permission set.

For **guest users** (unauthenticated visitors to the Experience Cloud site): assign the `SmartTeach_Support_Guest` permission set — same access, but no `<license>` element so it's compatible with the Guest User License.

---

## Build script

```bash
./scripts/build-static-resource.sh
```

Concatenates `src/*.js` into a single IIFE-wrapped script, copies CSS and image assets into the Static Resource folder. Salesforce zips the folder on deploy. Re-run any time you change source.

The IIFE wrapper matters for two reasons:
1. **Strict mode** is enabled inside, which surfaces issues that LWS will hit anyway
2. **No globals leak** — except the explicit `window.SmartTeachSupport = { mount }` we register at the end

---

## Gotchas we hit (so you don't have to)

These bit us in this order. Listing them so you can search this README when something breaks.

### 1. Named Credential auth stuck "Pending"

The legacy Named Credential format with `<authProvider>` doesn't work cleanly with Client Credentials Flow. Use the modern **External Credential** + **Named Credential** combo (Setup → Named Credentials → External Credentials tab). The metadata lives in `force-app/main/default/externalCredentials/`.

### 2. `scope` parameter not supported

If the External Credential's "Default Scope" field has anything in it, the Salesforce-to-Salesforce token endpoint rejects the request with:

```
Unable to fetch the OAuth token. Error: invalid_request.
Error description: scope parameter not supported.
```

**Leave the Scope field empty.** The ECA's defined scopes are sent automatically.

### 3. Wrong host

The Agent API is at `api.salesforce.com`, not your My Domain. Your token endpoint is on your My Domain. Don't confuse them.

| Endpoint | Host |
|---|---|
| OAuth token | `https://YOUR.my.salesforce.com/services/oauth2/token` |
| Agent API | `https://api.salesforce.com/einstein/ai-agent/v1/...` |

### 4. `BotDefinition` not found via SOQL

The agent must be **activated** before `SELECT Id FROM BotDefinition WHERE DeveloperName = '...'` returns anything. Setup → Agentforce → click your agent → Activate.

### 5. CORS blocks browser → Salesforce calls

`/services/oauth2/token` and `api.salesforce.com` don't honor the CORS Allowed Origins List. You **cannot** call them directly from a browser hosted off-org. Either:

- Local dev → use `scripts/dev-server.py` as a proxy
- Production → call through Apex REST (which is what `apex` mode does)

### 6. Lightning Web Security sandboxes `loadScript`

Scripts loaded via `lightning/platformResourceLoader.loadScript` run in an LWS-isolated sandbox. `window.MyExport = {...}` inside that sandbox is **not** visible from the LWC.

**Fix:** the LWC wrapper here injects a normal `<script src="...">` tag into `document.head` instead of using `loadScript`. The bundle then runs in the host page context and `window.SmartTeachSupport.mount()` is reachable.

### 7. Custom Metadata records can't be deployed in non-dev orgs

If you put OAuth credentials in a `__mdt` record file under `customMetadata/`, Metadata API rejects it with `UNKNOWN_EXCEPTION` for production and demo orgs. Only sandboxes / scratch orgs accept it. **Use a Named Credential instead** — it's the right tool for the job and the org accepts it.

### 8. URL custom fields can't have `<length>`

```
Can not specify 'length' for a CustomField of type Url
```

Remove the `<length>` element.

### 9. Smart quotes / em dashes in Apex

The Apex compiler errors on `'` (curly apostrophe) and `—` (em dash). Use `'` and `--`. Easy to overlook if you paste from a doc.

### 10. Permission set with `<license>Salesforce</license>` can't be assigned to guest users

Drop the `<license>` element entirely (or use `Guest User License`). The latter has its own restrictions (e.g. can't grant Case object access via the permset — handle it on the profile or via `without sharing` Apex helper).

### 11. ES `export` in concatenated bundle

If your build concatenates ES modules without stripping `export` keywords, the browser blows up with:

```
Uncaught SyntaxError: Unexpected token 'export'
```

The `sed` in `build-static-resource.sh` handles `export function`, `export async function`, `export const`, and `export { ... }`. If you add new export shapes, update the sed.

### 12. `crypto.randomUUID()` blocked in some Aura contexts

LWS in older Aura sites doesn't expose `crypto.randomUUID`. The bundle ships its own `uuid()` helper.

---

## Customizing the UI for your brand

All visual tokens are CSS variables at the top of `src/styles.css`:

```css
:root {
  --ts-navy: #003E78;          /* deep brand blue */
  --ts-blue: #1F8AC9;          /* primary blue (CTAs, links) */
  --ts-orange: #F26A2D;        /* accent orange */
  --ts-yellow: #FFC845;
  --ts-green:  #2EB87E;
  --ts-purple: #7C5CC4;
  --ts-cream:  #F5F8FB;
  --ts-font:   'Mulish', sans-serif;
  ...
}
```

Replace `bot-avatar.png` and `agentforce-logo.png` with your own assets — the runtime `assetUrl()` helper finds them next to the bundle automatically.

---

## Cleanup before you ship

If you're forking this for a real customer:

- [ ] Replace `SmartTeach*` class/file names with your customer's prefix
- [ ] Replace `bot-avatar.png` and the door-icon `teaching-strategies-logo.jpg`
- [ ] Update the brand palette in `styles.css`
- [ ] Add CSP Trusted Sites for `fonts.googleapis.com` + `fonts.gstatic.com` if keeping Mulish
- [ ] Decide guest vs. authenticated and prune the permset(s) you don't need
- [ ] Replace the hardcoded SmartTeach KB stub answers in `SmartTeachKBSearchAction.cls` with real KB lookups (Knowledge object, Data Cloud retriever, etc.)

---

## Acknowledgments

- [Agentforce Agent API docs](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-api.html)
- [Custom Connections guide](https://developer.salesforce.com/docs/ai/agentforce/guide/custom-connections.html)
- Bot avatar generated with [Nano Banana Pro](https://gemini.google.com/) via the `sf-diagram-nanobananapro` skill
- Built end-to-end with Claude Code

---

## License

MIT — see [LICENSE](./LICENSE).
