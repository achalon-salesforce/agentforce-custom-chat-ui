/**
 * HTTP client for the Salesforce Agent API.
 * Docs: https://developer.salesforce.com/docs/ai/agentforce/guide/agent-api.html
 *
 * Auth is delegated to the SmartTeach_Agent_API Named Credential, which uses
 * an External Credential with Client Credentials Flow. Salesforce mints, caches,
 * and refreshes the bearer token automatically.
 *
 * Agent is resolved by developer name at first use:
 *   AGENT_DEVELOPER_NAME -> BotDefinition lookup -> 18-char ID
 */
public with sharing class SmartTeachAgentClient {

    @TestVisible
    private static String AGENT_DEVELOPER_NAME = 'Teaching_Strategies_Agent';

    @TestVisible
    private static String resolvedAgentId;

    private static final String NAMED_CREDENTIAL = 'callout:SmartTeach_Agent_API';
    private static final String API_VERSION = 'v1';

    public class StartSessionResponse {
        public String sessionId;
        public List<MessageBlock> messages;
    }

    public class MessageBlock {
        public String type;
        public String message;
    }

    public class SendMessageResponse {
        public List<MessageBlock> messages;
        public String sessionId;
        public Map<String, Object> rawPayload;
    }

    public class AgentApiException extends Exception {}

    @TestVisible
    public static String getAgentId() {
        if (resolvedAgentId != null) return resolvedAgentId;
        List<BotDefinition> bots = [
            SELECT Id FROM BotDefinition
            WHERE DeveloperName = :AGENT_DEVELOPER_NAME
            LIMIT 1
        ];
        if (bots.isEmpty()) {
            throw new AgentApiException(
                'Agent not found: ' + AGENT_DEVELOPER_NAME +
                ' (check Setup -> Agentforce -> Agents)'
            );
        }
        resolvedAgentId = bots[0].Id;
        return resolvedAgentId;
    }

    public static StartSessionResponse startSession(String externalSessionKey) {
        return startSession(externalSessionKey, null);
    }

    public static StartSessionResponse startSession(String externalSessionKey, Map<String, String> variables) {
        Map<String, Object> body = new Map<String, Object>{
            'externalSessionKey' => externalSessionKey,
            'instanceConfig' => new Map<String, Object>{
                'endpoint' => Url.getOrgDomainUrl().toExternalForm()
            },
            'streamingCapabilities' => new Map<String, Object>{ 'chunkTypes' => new List<String>{ 'Text' } },
            'bypassUser' => true
        };
        if (variables != null && !variables.isEmpty()) {
            List<Map<String, Object>> varList = new List<Map<String, Object>>();
            for (String name : variables.keySet()) {
                varList.add(new Map<String, Object>{
                    'name' => name,
                    'type' => 'Text',
                    'value' => variables.get(name)
                });
            }
            body.put('variables', varList);
        }
        HttpResponse res = call(
            'POST',
            '/einstein/ai-agent/' + API_VERSION + '/agents/' + getAgentId() + '/sessions',
            JSON.serialize(body)
        );
        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
        StartSessionResponse out = new StartSessionResponse();
        out.sessionId = (String) parsed.get('sessionId');
        out.messages = parseMessages(parsed);
        return out;
    }

    public static SendMessageResponse sendMessage(String sessionId, String text, Integer sequenceId) {
        return sendMessage(sessionId, text, sequenceId, null);
    }

    public static SendMessageResponse sendMessage(String sessionId, String text, Integer sequenceId, Map<String, String> variables) {
        Map<String, Object> body = new Map<String, Object>{
            'message' => new Map<String, Object>{
                'sequenceId' => sequenceId,
                'type' => 'Text',
                'text' => text
            }
        };
        if (variables != null && !variables.isEmpty()) {
            List<Map<String, Object>> varList = new List<Map<String, Object>>();
            for (String name : variables.keySet()) {
                varList.add(new Map<String, Object>{
                    'name' => name,
                    'type' => 'Text',
                    'value' => variables.get(name)
                });
            }
            body.put('variables', varList);
        }
        HttpResponse res = call(
            'POST',
            '/einstein/ai-agent/' + API_VERSION + '/sessions/' + sessionId + '/messages',
            JSON.serialize(body)
        );
        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
        SendMessageResponse out = new SendMessageResponse();
        out.sessionId = sessionId;
        out.rawPayload = parsed;
        out.messages = parseMessages(parsed);
        return out;
    }

    public static void endSession(String sessionId, String reason) {
        try {
            call(
                'DELETE',
                '/einstein/ai-agent/' + API_VERSION + '/sessions/' + sessionId,
                null,
                new Map<String, String>{ 'x-session-end-reason' => (reason == null ? 'UserRequest' : reason) }
            );
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'endSession failed: ' + e.getMessage());
        }
    }

    @TestVisible
    private static List<MessageBlock> parseMessages(Map<String, Object> parsed) {
        List<MessageBlock> result = new List<MessageBlock>();
        Object raw = parsed.get('messages');
        if (raw == null) return result;
        for (Object item : (List<Object>) raw) {
            Map<String, Object> m = (Map<String, Object>) item;
            MessageBlock b = new MessageBlock();
            b.type = (String) m.get('type');
            b.message = (String) m.get('message');
            result.add(b);
        }
        return result;
    }

    private static HttpResponse call(String method, String path, String body) {
        return call(method, path, body, null);
    }

    private static HttpResponse call(String method, String path, String body, Map<String, String> extraHeaders) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CREDENTIAL + path);
        req.setMethod(method);
        req.setHeader('Content-Type', 'application/json;charset=UTF-8');
        req.setHeader('Accept', 'application/json');
        req.setTimeout(20000);
        if (extraHeaders != null) {
            for (String k : extraHeaders.keySet()) req.setHeader(k, extraHeaders.get(k));
        }
        if (body != null) req.setBody(body);

        HttpResponse res = new Http().send(req);
        Integer status = res.getStatusCode();
        if (status < 200 || status >= 300) {
            throw new AgentApiException(
                'Agent API ' + method + ' ' + path + ' failed: ' + status + ' ' + res.getBody().abbreviate(500)
            );
        }
        return res;
    }
}
