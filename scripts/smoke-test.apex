// SmartTeach Support — end-to-end smoke test
// Paste into Developer Console → Debug → Execute Anonymous Window
// Tick "Open Log" so you see the debug output.
//
// Walks the full chain:
//   1. Resolve agent ID by developer name
//   2. Start an Agent API session   (verifies ECA + Auth Provider + Named Credential)
//   3. Send a message               (verifies the agent responds)
//   4. End the session              (verifies cleanup)
//   5. Exercise SmartTeachKBSearchAction locally (no callout)
//
// On success you'll see five "✅ STEP N OK" lines and a final "✅ ALL CHECKS PASSED".
// On failure, the first ❌ line tells you which hop is broken.

String externalKey = 'smoke-' + String.valueOf(Datetime.now().getTime());
String sessionId;
Boolean allOk = true;

// ── Step 1 ──────────────────────────────────────────────────────────────
try {
    String agentId = SmartTeachAgentClient.getAgentId();
    System.debug('✅ STEP 1 OK — resolved agent: ' + agentId);
} catch (Exception e) {
    System.debug('❌ STEP 1 FAIL — could not resolve agent. ' +
        'Confirm Setup → Agentforce → "Agentforce_Service_Agent" exists and is active. ' +
        'Error: ' + e.getMessage());
    allOk = false;
}

// ── Step 2 ──────────────────────────────────────────────────────────────
if (allOk) {
    try {
        SmartTeachAgentClient.StartSessionResponse r =
            SmartTeachAgentClient.startSession(externalKey);
        sessionId = r.sessionId;
        System.debug('✅ STEP 2 OK — sessionId=' + sessionId);
        if (r.messages != null) {
            for (SmartTeachAgentClient.MessageBlock m : r.messages) {
                System.debug('   greeting: [' + m.type + '] ' + m.message);
            }
        }
    } catch (Exception e) {
        System.debug('❌ STEP 2 FAIL — Agent API startSession. ' +
            'Common causes: External Client App scopes missing, Auth Provider key/secret wrong, ' +
            'integration user inactive, Named Credential not authenticated. Error: ' + e.getMessage());
        allOk = false;
    }
}

// ── Step 3 ──────────────────────────────────────────────────────────────
if (allOk) {
    try {
        SmartTeachAgentClient.SendMessageResponse r =
            SmartTeachAgentClient.sendMessage(sessionId, 'How do I add a child to a class?', 1);
        System.debug('✅ STEP 3 OK — agent replied');
        if (r.messages != null) {
            for (SmartTeachAgentClient.MessageBlock m : r.messages) {
                System.debug('   reply: [' + m.type + '] ' + m.message);
            }
        }
        System.debug('   raw payload (first 500 chars): ' +
            JSON.serialize(r.rawPayload).abbreviate(500));
    } catch (Exception e) {
        System.debug('❌ STEP 3 FAIL — sendMessage. The session was created but the message failed. ' +
            'Check that the agent is activated and has at least one topic with grounded knowledge. ' +
            'Error: ' + e.getMessage());
        allOk = false;
    }
}

// ── Step 4 ──────────────────────────────────────────────────────────────
if (sessionId != null) {
    try {
        SmartTeachAgentClient.endSession(sessionId, 'SmokeTest');
        System.debug('✅ STEP 4 OK — session ended');
    } catch (Exception e) {
        System.debug('⚠ STEP 4 — endSession failed (non-fatal): ' + e.getMessage());
    }
}

// ── Step 5 ──────────────────────────────────────────────────────────────
try {
    SmartTeachKBSearchAction.Request req = new SmartTeachKBSearchAction.Request();
    req.question = 'Where do I find my roster?';
    List<SmartTeachKBSearchAction.Response> out =
        SmartTeachKBSearchAction.search(new List<SmartTeachKBSearchAction.Request>{ req });
    System.debug('✅ STEP 5 OK — KB action confidence=' + out[0].confidence +
        ' answer=' + out[0].answer);
} catch (Exception e) {
    System.debug('❌ STEP 5 FAIL — KB action: ' + e.getMessage());
    allOk = false;
}

// ── Result ──────────────────────────────────────────────────────────────
if (allOk) {
    System.debug('\n✅ ALL CHECKS PASSED — flip MOCK = false in src/api.js, rebuild, redeploy.');
} else {
    System.debug('\n❌ One or more checks failed. Fix the first ❌ above; the chain has to work in order.');
}
