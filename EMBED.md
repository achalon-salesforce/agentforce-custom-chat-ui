# Embedding SmartTeach Support in the Teaching Strategies Experience Cloud site

## Status

- **Agent:** `Agentforce_Service_Agent` (already built in Setup → Agentforce)
- **Experience Cloud site:** Teaching Strategies (already created, authenticated-only, root path `/s`)
- **Bundle MOCK toggle:** still `true` — flip to `false` after Auth Provider + Named Credential are wired

## 1. Set up the integration auth (one-time, in Setup)

1. **External Client App** — Setup → External Client App Manager → New
   - Enable **Client Credentials Flow**
   - Issue JWT-based access tokens for named users
   - **Run As:** a dedicated integration user (must have API Only access + the SmartTeach_Support_User permission set)
   - **OAuth scopes:** `api`, `chatbot_api`, `sfap_api`, `refresh_token`/`offline_access`
   - Save the **consumer key** and **consumer secret**
2. **Auth Provider** — Setup → Auth. Providers → New (Salesforce or OpenID Connect)
   - Paste the consumer key + secret from step 1
   - Note the **developer name** (e.g. `SmartTeach_Agent_Auth`)
3. **Named Credential** — open `force-app/main/default/namedCredentials/SmartTeach_Agent_API.namedCredential-meta.xml`
   - Replace `AUTH_PROVIDER_DEVELOPER_NAME` with the value from step 2

## 2. Deploy

```bash
./scripts/build-static-resource.sh
sf project deploy start -d force-app
sf org assign permset -n SmartTeach_Support_User --on-behalf-of <integration-user>
sf apex run test -n SmartTeachSupportApiTest --code-coverage
```

The Apex client resolves the agent ID at runtime via SOQL on `BotDefinition.DeveloperName = 'Agentforce_Service_Agent'`. No hardcoded ID to swap.

## 3. Grant Experience Cloud site users access

In the Teaching Strategies site's Workspaces → Administration → Members:

1. Confirm the customer/partner user profile is added.
2. In Setup → Permission Sets → SmartTeach_Support_User → Manage Assignments, assign it to all Experience Cloud users (or a permission set group bundled into their profile).

## 4. Embed in the site

### Head Markup
**Experience Builder → Settings → Advanced → Edit Head Markup:**

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/s/sfsites/c/resource/SmartTeachSupportUI/styles.css">
```

### HTML block
**Experience Builder → drop a "HTML Editor" component on the page** (or in the global Theme/Footer so the launcher shows everywhere):

```html
<div id="smartteach-support-mount"></div>
<script src="/s/sfsites/c/resource/SmartTeachSupportUI/smartteach-support.bundle.js" defer></script>
```

> **Note on path:** Because the site is at root `/s`, the static-resource path is `/s/sfsites/c/resource/...`. If you ever migrate to a custom path (e.g. `/help`), it becomes `/help/s/sfsites/c/resource/...`.

### CSP
The bundle uses inline event handlers via `addEventListener`, no inline `<script>`. The Google Fonts preconnect requires:

- Setup → CSP Trusted Sites → New → `https://fonts.googleapis.com` (Context: Communities)
- Setup → CSP Trusted Sites → New → `https://fonts.gstatic.com` (Context: Communities)

(Alternatively, drop the Inter font and rely on the CSS fallback `-apple-system, BlinkMacSystemFont`.)

## 5. Flip the mock toggle

In `src/api.js`:

```js
const MOCK = false;
```

Then:

```bash
./scripts/build-static-resource.sh
sf project deploy start -d force-app/main/default/staticresources
```

## 6. Verify end-to-end

1. Log in as a SmartTeach Support User on the Experience Cloud site.
2. Click the launcher (bottom-right).
3. Send "How do I add a child?".
4. Watch the Debug Logs on the integration user — you should see the Agent API callout via `SmartTeachAgentClient`.
5. Bot reply renders with citation chips.

## Endpoints exposed

| Method | Path | Purpose |
|---|---|---|
| POST | `/services/apexrest/smartteach/v1/sessions` | Start agent session |
| POST | `/services/apexrest/smartteach/v1/sessions/{id}/messages` | Send message |
| POST | `/services/apexrest/smartteach/v1/sessions/{id}/feedback` | Thumbs up/down |
| POST | `/services/apexrest/smartteach/v1/sessions/{id}/handoff` | Create Case from transcript |
| DELETE | `/services/apexrest/smartteach/v1/sessions/{id}` | End session |

All routes require an authenticated Experience Cloud session — no token in the browser.
