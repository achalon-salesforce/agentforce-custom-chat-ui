/**
 * KB search action invoked by the Agentforce agent.
 *
 * Returns an answer + structured citations the UI renders as numbered chips.
 * Today the KB lookup is a hardcoded stub. Swap the body of `lookup()` for
 * a Knowledge object query, Data Cloud retriever, or external KB call.
 */
public with sharing class SmartTeachKBSearchAction {

    public class Request {
        @InvocableVariable(required=true label='User question')
        public String question;

        @InvocableVariable(label='User role' description='admin or teacher')
        public String role;

        @InvocableVariable(label='Product entitlements' description='Comma-separated list')
        public String entitlements;
    }

    public class Response {
        @InvocableVariable(label='Answer' description='Plain-text answer for the user')
        public String answer;

        @InvocableVariable(label='Citations JSON' description='JSON array of {n,title,url}')
        public String citationsJson;

        @InvocableVariable(label='Confidence' description='high | medium | abstain')
        public String confidence;
    }

    @InvocableMethod(label='SmartTeach KB Search'
                     description='Searches the SmartTeach knowledge base and returns a grounded answer with citations.'
                     callout=false)
    public static List<Response> search(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request r : requests) {
            out.add(lookup(r));
        }
        return out;
    }

    private static Response lookup(Request r) {
        Response resp = new Response();
        String q = r.question == null ? '' : r.question.toLowerCase();

        if (q.contains('add child') || q.contains('enroll')) {
            resp.answer = 'To add a child to a class: open Class Setup, select the class, click "+ Add Child", enter the child\'s name and date of birth, and click Save.';
            resp.citationsJson = JSON.serialize(new List<Map<String, Object>>{
                new Map<String, Object>{ 'n' => 1, 'title' => 'Adding children to a class', 'url' => '/help/add-child' }
            });
            resp.confidence = 'high';
            return resp;
        }

        if (q.contains('roster')) {
            resp.answer = 'Find your roster under My Classes -- click your name in the top-right, select My Classes, then choose the class.';
            resp.citationsJson = JSON.serialize(new List<Map<String, Object>>{
                new Map<String, Object>{ 'n' => 1, 'title' => 'Finding your roster', 'url' => '/help/roster' }
            });
            resp.confidence = 'high';
            return resp;
        }

        if (q.contains('checkpoint')) {
            resp.answer = 'Open Assessment, click Start Checkpoint, select the children, work through each objective (ratings auto-save), then click Finalize.';
            resp.citationsJson = JSON.serialize(new List<Map<String, Object>>{
                new Map<String, Object>{ 'n' => 1, 'title' => 'Running a checkpoint', 'url' => '/help/checkpoint' }
            });
            resp.confidence = 'high';
            return resp;
        }

        resp.answer = 'I don\'t have a confident answer for that in the help docs. Want me to open a support ticket?';
        resp.citationsJson = '[]';
        resp.confidence = 'abstain';
        return resp;
    }
}
