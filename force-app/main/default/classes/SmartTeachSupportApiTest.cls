@IsTest
private class SmartTeachSupportApiTest {

    private class AgentApiMock implements HttpCalloutMock {
        public Integer agentStatus = 200;
        public String agentBody = JSON.serialize(new Map<String, Object>{
            'sessionId' => 'mock-session-123',
            'messages' => new List<Object>{
                new Map<String, Object>{ 'type' => 'Inform', 'message' => 'Hello!' }
            }
        });

        public HttpResponse respond(HttpRequest req) {
            HttpResponse r = new HttpResponse();
            r.setHeader('Content-Type', 'application/json');
            r.setStatusCode(agentStatus);
            r.setBody(agentBody);
            return r;
        }
    }

    private static void primeClient() {
        SmartTeachAgentClient.resolvedAgentId = '0XxFAKE000000000AB';
    }

    private static RestRequest buildRequest(String uri, String method, String body) {
        RestRequest req = new RestRequest();
        req.requestURI = uri;
        req.httpMethod = method;
        if (body != null) req.requestBody = Blob.valueOf(body);
        RestContext.request = req;
        RestContext.response = new RestResponse();
        return req;
    }

    private static Map<String, Object> readResponse() {
        return (Map<String, Object>) JSON.deserializeUntyped(
            RestContext.response.responseBody.toString()
        );
    }

    @IsTest static void startSession_returnsSessionId() {
        Test.setMock(HttpCalloutMock.class, new AgentApiMock());
        primeClient();
        buildRequest('/services/apexrest/smartteach/v1/sessions', 'POST', '{}');

        Test.startTest();
        SmartTeachSupportApi.post();
        Test.stopTest();

        Map<String, Object> body = readResponse();
        System.assertEquals('mock-session-123', body.get('sessionId'));
    }

    @IsTest static void sendMessage_returnsReply() {
        AgentApiMock mock = new AgentApiMock();
        mock.agentBody = JSON.serialize(new Map<String, Object>{
            'sessionId' => 'mock-session-123',
            'messages' => new List<Object>{
                new Map<String, Object>{ 'type' => 'Inform', 'message' => 'Click Add Child.' }
            }
        });
        Test.setMock(HttpCalloutMock.class, mock);
        primeClient();

        buildRequest(
            '/services/apexrest/smartteach/v1/sessions/abc-123/messages',
            'POST',
            JSON.serialize(new Map<String, Object>{ 'message' => 'How do I add a child?' })
        );

        Test.startTest();
        SmartTeachSupportApi.post();
        Test.stopTest();

        Map<String, Object> body = readResponse();
        System.assertEquals('Click Add Child.', body.get('reply'));
        System.assertEquals(false, body.get('abstained'));
    }

    @IsTest static void sendMessage_emptyBodyThrows() {
        Test.setMock(HttpCalloutMock.class, new AgentApiMock());
        primeClient();
        buildRequest(
            '/services/apexrest/smartteach/v1/sessions/abc/messages',
            'POST',
            '{}'
        );
        SmartTeachSupportApi.post();
        System.assertEquals(500, RestContext.response.statusCode);
    }

    @IsTest static void feedback_returnsOk() {
        buildRequest(
            '/services/apexrest/smartteach/v1/sessions/abc/feedback',
            'POST',
            JSON.serialize(new Map<String, Object>{
                'messageId' => 'm1', 'vote' => 'down', 'text' => 'unclear'
            })
        );
        SmartTeachSupportApi.post();
        Map<String, Object> body = readResponse();
        System.assertEquals(true, body.get('ok'));
    }

    @IsTest static void handoff_createsCase() {
        buildRequest(
            '/services/apexrest/smartteach/v1/sessions/abc/handoff',
            'POST',
            JSON.serialize(new Map<String, Object>{
                'transcript' => new List<Object>{
                    new Map<String, Object>{ 'role' => 'user', 'text' => 'help' }
                },
                'subject' => 'Test ticket'
            })
        );

        Test.startTest();
        SmartTeachSupportApi.post();
        Test.stopTest();

        Map<String, Object> body = readResponse();
        System.assertNotEquals(null, body.get('caseNumber'));
        System.assertEquals(1, [SELECT COUNT() FROM Case WHERE Subject = 'Test ticket']);
    }

    @IsTest static void deleteSession_endsSession() {
        Test.setMock(HttpCalloutMock.class, new AgentApiMock());
        primeClient();
        buildRequest(
            '/services/apexrest/smartteach/v1/sessions/abc-123',
            'DELETE',
            null
        );

        Test.startTest();
        SmartTeachSupportApi.del();
        Test.stopTest();

        Map<String, Object> body = readResponse();
        System.assertEquals(true, body.get('ok'));
    }

    @IsTest static void agentClient_endpointFails_throws() {
        AgentApiMock mock = new AgentApiMock();
        mock.agentStatus = 500;
        mock.agentBody = '{"error":"boom"}';
        Test.setMock(HttpCalloutMock.class, mock);
        primeClient();

        Test.startTest();
        try {
            SmartTeachAgentClient.startSession('key');
            System.assert(false, 'expected exception');
        } catch (Exception e) {
            System.assert(e.getMessage().contains('500'));
        }
        Test.stopTest();
    }

    @IsTest static void kbAction_returnsAnswerForKnownQuery() {
        SmartTeachKBSearchAction.Request r = new SmartTeachKBSearchAction.Request();
        r.question = 'How do I add a child?';
        List<SmartTeachKBSearchAction.Response> out = SmartTeachKBSearchAction.search(
            new List<SmartTeachKBSearchAction.Request>{ r }
        );
        System.assertEquals(1, out.size());
        System.assertEquals('high', out[0].confidence);
        System.assert(out[0].answer.contains('Add Child'));
    }

    @IsTest static void kbAction_unknownQueryAbstains() {
        SmartTeachKBSearchAction.Request r = new SmartTeachKBSearchAction.Request();
        r.question = 'What is the meaning of life?';
        List<SmartTeachKBSearchAction.Response> out = SmartTeachKBSearchAction.search(
            new List<SmartTeachKBSearchAction.Request>{ r }
        );
        System.assertEquals('abstain', out[0].confidence);
    }
}
