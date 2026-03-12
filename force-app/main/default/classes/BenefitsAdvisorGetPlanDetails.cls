/**
 * BenefitsAdvisorGetPlanDetails
 *
 * Invocable action for the Benefits Advisor agent.
 * Answers detailed questions about specific plan features.
 */
public with sharing class BenefitsAdvisorGetPlanDetails {

    public class Request {
        @InvocableVariable(label='Question' description='Specific question about a plan feature' required=true)
        public String question;

        @InvocableVariable(label='Plan Name' description='Name of the plan to ask about (optional — if omitted, answers for all plans)')
        public String planName;

        @InvocableVariable(label='Plan Context' description='Pre-formatted plan data' required=true)
        public String planContext;

        @InvocableVariable(label='User Summary' description='Employee profile summary')
        public String userSummary;

        @InvocableVariable(label='Top Pick' description='Name of recommended plan')
        public String topPick;
    }

    public class Response {
        @InvocableVariable(label='Answer' description='Detailed plan information from Claude')
        public String answer;

        @InvocableVariable(label='Success' description='Whether the lookup succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if lookup failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Get Plan Details'
        description='Retrieve detailed information about a specific health plan feature'
        category='Benefits Advisor'
    )
    public static List<Response> getPlanDetails(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String message = req.question;
                if (String.isNotBlank(req.planName)) {
                    message = 'Regarding ' + req.planName + ': ' + req.question;
                }

                String reply = BenefitsAdvisorService.chat(
                    message,
                    null,
                    req.planContext,
                    String.isNotBlank(req.userSummary) ? req.userSummary : 'No profile provided.',
                    String.isNotBlank(req.topPick) ? req.topPick : 'the recommended plan',
                    0
                );

                res.answer = reply;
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
