/**
 * REST endpoint exposed to the Experience Cloud SmartTeach Support drawer.
 *
 * Routes:
 *   POST   /services/apexrest/smartteach/v1/sessions
 *   POST   /services/apexrest/smartteach/v1/sessions/{id}/messages
 *   POST   /services/apexrest/smartteach/v1/sessions/{id}/feedback
 *   POST   /services/apexrest/smartteach/v1/sessions/{id}/handoff
 *   DELETE /services/apexrest/smartteach/v1/sessions/{id}
 *
 * Authenticated by the Experience Cloud user session -- no token in the
 * browser. The class delegates to SmartTeachAgentClient for Agent API calls
 * and writes feedback / handoff records locally.
 */
@RestResource(urlMapping='/smartteach/v1/sessions/*')
global with sharing class SmartTeachSupportApi {

    @HttpPost
    global static void post() {
        try {
            String[] parts = pathParts();

            if (parts.size() == 1) {
                respond(startSession());
                return;
            }

            String sessionId = parts[1];
            String action = parts.size() > 2 ? parts[2] : null;

            if (action == 'messages') { respond(sendMessage(sessionId)); return; }
            if (action == 'feedback') { respond(saveFeedback(sessionId)); return; }
            if (action == 'handoff')  { respond(createTicket(sessionId)); return; }
            if (action == 'whoami')   { respond(whoami()); return; }

            error(404, 'Unknown route');
        } catch (Exception e) {
            error(500, e.getMessage());
        }
    }

    @HttpGet
    global static void get() {
        try {
            String[] parts = pathParts();
            String action = parts.size() > 2 ? parts[2] : (parts.size() > 1 ? parts[1] : null);
            if (action == 'whoami') { respond(whoami()); return; }
            error(404, 'GET only supports whoami');
        } catch (Exception e) {
            error(500, e.getMessage());
        }
    }

    private static Map<String, Object> whoami() {
        return new Map<String, Object>{
            'userId' => UserInfo.getUserId(),
            'username' => UserInfo.getUserName(),
            'name' => UserInfo.getName(),
            'profileId' => UserInfo.getProfileId(),
            'userType' => UserInfo.getUserType(),
            'sessionId' => UserInfo.getSessionId()?.length()
        };
    }

    @HttpDelete
    global static void del() {
        try {
            String[] parts = pathParts();
            if (parts.size() < 2) { error(400, 'Missing session id'); return; }
            SmartTeachAgentClient.endSession(parts[1], 'UserRequest');
            respond(new Map<String, Object>{ 'ok' => true });
        } catch (Exception e) {
            error(500, e.getMessage());
        }
    }

    // ---------- session ----------

    private static Map<String, Object> startSession() {
        String externalKey = UserInfo.getUserId() + ':' + String.valueOf(Datetime.now().getTime());
        Map<String, Object> reqBody = parseBody();
        String currentPage = (String) reqBody.get('currentPage');
        Map<String, String> variables = new Map<String, String>();
        if (String.isNotBlank(currentPage)) {
            variables.put('currentPage', currentPage);
        }
        SmartTeachAgentClient.StartSessionResponse r = SmartTeachAgentClient.startSession(externalKey, variables);
        return new Map<String, Object>{
            'sessionId' => r.sessionId,
            'greeting' => firstMessage(r.messages)
        };
    }

    // ---------- send message ----------

    private static Map<String, Object> sendMessage(String sessionId) {
        Map<String, Object> reqBody = parseBody();
        String text = (String) reqBody.get('message');
        if (String.isBlank(text)) throw new AppException('message is required');
        String currentPage = (String) reqBody.get('currentPage');

        Map<String, String> variables = new Map<String, String>();
        if (String.isNotBlank(currentPage)) {
            variables.put('currentPage', currentPage);
        }

        Integer seq = nextSeq(sessionId);
        SmartTeachAgentClient.SendMessageResponse r = SmartTeachAgentClient.sendMessage(sessionId, text, seq, variables);

        String reply = firstMessage(r.messages);
        List<Object> citations = extractCitations(r.rawPayload);
        Boolean abstained = reply == null || reply.length() == 0 || isAbstention(reply);

        return new Map<String, Object>{
            'id' => generateId(),
            'reply' => reply,
            'citations' => citations,
            'abstained' => abstained
        };
    }

    private static Boolean isAbstention(String text) {
        String t = text.toLowerCase();
        return t.contains('i don\'t know') || t.contains('cannot answer') || t.contains('not finding');
    }

    @TestVisible
    private static List<Object> extractCitations(Map<String, Object> payload) {
        List<Object> out = new List<Object>();
        if (payload == null) return out;
        Object messages = payload.get('messages');
        if (messages == null) return out;

        // Collect all citation URLs first, then batch-resolve titles
        List<String> urls = new List<String>();
        List<String> kavIds = new List<String>();

        for (Object m : (List<Object>) messages) {
            Map<String, Object> mm = (Map<String, Object>) m;
            Object refs = mm.get('citedReferences');
            if (refs == null) continue;
            for (Object r : (List<Object>) refs) {
                Map<String, Object> ref = (Map<String, Object>) r;
                String refUrl = (String) ref.get('value');
                if (refUrl == null) continue;
                urls.add(refUrl);
                // Extract ka0... record ID from the URL (last path segment)
                String[] parts = refUrl.split('/');
                String kavId = parts[parts.size() - 1];
                kavIds.add(kavId.length() == 18 || kavId.length() == 15 ? kavId : null);
            }
        }

        // Batch-query titles + UrlName for any valid KAV IDs
        Map<String, String> idToTitle = new Map<String, String>();
        Map<String, String> idToUrlName = new Map<String, String>();
        List<String> validIds = new List<String>();
        for (String id : kavIds) {
            if (id != null) validIds.add(id);
        }
        if (!validIds.isEmpty()) {
            for (Knowledge__kav kav : [
                SELECT Id, Title, UrlName FROM Knowledge__kav
                WHERE Id IN :validIds AND PublishStatus = 'Online'
                WITH USER_MODE
            ]) {
                idToTitle.put(kav.Id, kav.Title);
                idToUrlName.put(kav.Id, kav.UrlName);
            }
        }

        Integer index = 1;
        for (Integer i = 0; i < urls.size(); i++) {
            String kavId = kavIds[i];
            String title = kavId != null ? idToTitle.get(kavId) : null;
            String urlName = kavId != null ? idToUrlName.get(kavId) : null;
            if (title == null) title = 'Knowledge Article';
            // Build site-relative URL so it navigates within Experience Cloud
            String articleUrl = urlName != null ? '/s/article/' + urlName : urls[i];
            out.add(new Map<String, Object>{
                'n'     => index++,
                'title' => title,
                'url'   => articleUrl
            });
        }
        return out;
    }

    // ---------- feedback ----------

    private static Map<String, Object> saveFeedback(String sessionId) {
        Map<String, Object> b = parseBody();
        String vote = (String) b.get('vote');
        String text = (String) b.get('text');
        String messageId = (String) b.get('messageId');
        // TODO: write to a custom object once the data model is in place
        System.debug(LoggingLevel.INFO,
            'feedback session=' + sessionId + ' msg=' + messageId + ' vote=' + vote + ' text=' + text);
        return new Map<String, Object>{ 'ok' => true };
    }

    // ---------- handoff ----------

    private static Map<String, Object> createTicket(String sessionId) {
        Map<String, Object> b = parseBody();
        String transcript = JSON.serialize(b.get('transcript'));
        String subject = (String) b.get('subject');

        Case c = new Case(
            Subject = String.isBlank(subject) ? 'SmartTeach Support -- chat handoff' : subject,
            Description = transcript,
            Origin = 'SmartTeach Support',
            Status = 'New'
        );
        insert c;

        return new Map<String, Object>{
            'caseNumber' => [SELECT CaseNumber FROM Case WHERE Id = :c.Id LIMIT 1].CaseNumber
        };
    }

    // ---------- helpers ----------

    private static String[] pathParts() {
        String uri = RestContext.request.requestURI;
        String marker = '/smartteach/v1/sessions';
        Integer idx = uri.indexOf(marker);
        String tail = idx >= 0 ? uri.substring(idx + marker.length()) : uri;
        if (tail.startsWith('/')) tail = tail.substring(1);
        if (tail.endsWith('/')) tail = tail.substring(0, tail.length() - 1);
        List<String> out = new List<String>{ 'sessions' };
        if (String.isNotBlank(tail)) out.addAll(tail.split('/'));
        return out;
    }

    private static Map<String, Object> parseBody() {
        Blob body = RestContext.request.requestBody;
        if (body == null || body.size() == 0) return new Map<String, Object>();
        return (Map<String, Object>) JSON.deserializeUntyped(body.toString());
    }

    private static String firstMessage(List<SmartTeachAgentClient.MessageBlock> messages) {
        if (messages == null) return null;
        for (SmartTeachAgentClient.MessageBlock m : messages) {
            if (m.message != null && m.message.length() > 0) return m.message;
        }
        return null;
    }

    @TestVisible private static Map<String, Integer> seqCache = new Map<String, Integer>();
    private static Integer nextSeq(String sessionId) {
        Integer current = seqCache.containsKey(sessionId) ? seqCache.get(sessionId) : 0;
        Integer next = current + 1;
        seqCache.put(sessionId, next);
        return next;
    }

    private static String generateId() {
        Blob b = Crypto.generateAesKey(128);
        return EncodingUtil.convertToHex(b).substring(0, 16);
    }

    private static void respond(Object payload) {
        RestContext.response.statusCode = 200;
        RestContext.response.addHeader('Content-Type', 'application/json');
        RestContext.response.responseBody = Blob.valueOf(JSON.serialize(payload));
    }

    private static void error(Integer status, String message) {
        RestContext.response.statusCode = status;
        RestContext.response.addHeader('Content-Type', 'application/json');
        RestContext.response.responseBody = Blob.valueOf(
            JSON.serialize(new Map<String, Object>{ 'error' => message })
        );
    }

    public class AppException extends Exception {}
}
