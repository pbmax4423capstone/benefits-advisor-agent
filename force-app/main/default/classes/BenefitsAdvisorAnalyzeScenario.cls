/**
 * BenefitsAdvisorAnalyzeScenario
 *
 * Invocable action for the Benefits Advisor agent.
 * Models "what if" healthcare scenarios using the chat API with Claude.
 */
public with sharing class BenefitsAdvisorAnalyzeScenario {

    public class Request {
        @InvocableVariable(label='Scenario Description' description='What-if scenario to analyze, e.g. "What if I have a hospital stay?"' required=true)
        public String scenario;

        @InvocableVariable(label='Plan Context' description='Pre-formatted plan summary text for context' required=true)
        public String planContext;

        @InvocableVariable(label='User Summary' description='Employee profile summary text' required=true)
        public String userSummary;

        @InvocableVariable(label='Top Pick' description='Name of the currently recommended plan')
        public String topPick;

        @InvocableVariable(label='Top Pick Savings' description='Estimated annual savings of recommended plan')
        public Decimal topPickSavings;

        @InvocableVariable(label='Conversation History' description='JSON array of prior messages [{role, content}]')
        public String historyJson;
    }

    public class Response {
        @InvocableVariable(label='Analysis' description='Claude-generated scenario analysis with cost impacts across plans')
        public String analysis;

        @InvocableVariable(label='Success' description='Whether the analysis succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if analysis failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Analyze Scenario'
        description='Model a what-if healthcare scenario and calculate cost impact across all plans'
        category='Benefits Advisor'
    )
    public static List<Response> analyzeScenario(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String reply = BenefitsAdvisorService.chat(
                    req.scenario,
                    req.historyJson,
                    req.planContext,
                    req.userSummary,
                    String.isNotBlank(req.topPick) ? req.topPick : 'the recommended plan',
                    req.topPickSavings != null ? req.topPickSavings : 0
                );

                res.analysis = reply;
                res.success = true;
            } catch (Exception e) {
                res.success = false;
                res.errorMessage = e.getMessage();
            }
            responses.add(res);
        }

        return responses;
    }
}
