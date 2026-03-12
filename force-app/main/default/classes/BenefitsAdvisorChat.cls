/**
 * BenefitsAdvisorChat
 *
 * Invocable action for the Benefits Advisor agent.
 * Handles general context-aware Q&A about benefits plans via the chat API.
 * Used by plan_details, doctor_network, and cost_estimation topics
 * for free-form questions that don't fit a structured action.
 */
public with sharing class BenefitsAdvisorChat {

    public class Request {
        @InvocableVariable(label='Message' description='The employee question to answer' required=true)
        public String message;

        @InvocableVariable(label='Plan Context' description='Pre-formatted plan summary text' required=true)
        public String planContext;

        @InvocableVariable(label='User Summary' description='Employee profile summary')
        public String userSummary;

        @InvocableVariable(label='Top Pick' description='Name of recommended plan')
        public String topPick;

        @InvocableVariable(label='Top Pick Savings' description='Annual savings of recommended plan')
        public Decimal topPickSavings;

        @InvocableVariable(label='Conversation History' description='JSON array of prior messages [{role, content}]')
        public String historyJson;
    }

    public class Response {
        @InvocableVariable(label='Reply' description='Claude-generated answer referencing the employee plan data')
        public String reply;

        @InvocableVariable(label='Success' description='Whether the chat call succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if chat failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Chat'
        description='Answer a benefits question using plan data context and employee profile'
        category='Benefits Advisor'
    )
    public static List<Response> chat(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String reply = BenefitsAdvisorService.chat(
                    req.message,
                    req.historyJson,
                    req.planContext,
                    String.isNotBlank(req.userSummary) ? req.userSummary : 'No profile provided.',
                    String.isNotBlank(req.topPick) ? req.topPick : 'the recommended plan',
                    req.topPickSavings != null ? req.topPickSavings : 0
                );

                res.reply = reply;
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
