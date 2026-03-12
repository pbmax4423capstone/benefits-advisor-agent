/**
 * BenefitsAdvisorCheckNetwork
 *
 * Invocable action for the Benefits Advisor agent.
 * Checks whether a doctor or facility is in-network for a specific plan.
 * Delegates to the chat API for natural-language network lookup.
 */
public with sharing class BenefitsAdvisorCheckNetwork {

    public class Request {
        @InvocableVariable(label='Doctor or Facility Name' description='Name of the provider to check' required=true)
        public String providerName;

        @InvocableVariable(label='Plan Context' description='Pre-formatted plan data including network info' required=true)
        public String planContext;

        @InvocableVariable(label='User Summary' description='Employee profile summary')
        public String userSummary;

        @InvocableVariable(label='Top Pick' description='Name of recommended plan')
        public String topPick;
    }

    public class Response {
        @InvocableVariable(label='Network Status' description='Detailed network status response from Claude')
        public String networkStatus;

        @InvocableVariable(label='Success' description='Whether the network check succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if check failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Check Network'
        description='Check if a doctor or facility is in-network for available health plans'
        category='Benefits Advisor'
    )
    public static List<Response> checkNetwork(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String message = 'Is ' + req.providerName + ' in-network? '
                    + 'Check across all my available plans and tell me the network status for each one.';

                String reply = BenefitsAdvisorService.chat(
                    message,
                    null,
                    req.planContext,
                    String.isNotBlank(req.userSummary) ? req.userSummary : 'No profile provided.',
                    String.isNotBlank(req.topPick) ? req.topPick : 'the recommended plan',
                    0
                );

                res.networkStatus = reply;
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
