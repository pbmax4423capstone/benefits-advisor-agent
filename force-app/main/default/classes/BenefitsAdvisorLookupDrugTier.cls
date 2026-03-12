/**
 * BenefitsAdvisorLookupDrugTier
 *
 * Invocable action for the Benefits Advisor agent.
 * Looks up which formulary tier a prescription drug falls under on each plan.
 */
public with sharing class BenefitsAdvisorLookupDrugTier {

    public class Request {
        @InvocableVariable(label='Drug Name' description='Name of the prescription drug to look up' required=true)
        public String drugName;

        @InvocableVariable(label='Plan Context' description='Pre-formatted plan data including formulary info' required=true)
        public String planContext;

        @InvocableVariable(label='User Summary' description='Employee profile summary')
        public String userSummary;

        @InvocableVariable(label='Top Pick' description='Name of recommended plan')
        public String topPick;
    }

    public class Response {
        @InvocableVariable(label='Drug Tier Info' description='Tier and cost information for the drug across all plans')
        public String drugTierInfo;

        @InvocableVariable(label='Success' description='Whether the lookup succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if lookup failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Lookup Drug Tier'
        description='Look up which formulary tier a prescription falls under on each health plan'
        category='Benefits Advisor'
    )
    public static List<Response> lookupDrugTier(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String message = 'What tier is ' + req.drugName + ' on each plan? '
                    + 'Show the monthly copay or coinsurance for each plan, '
                    + 'and whether mail-order savings are available.';

                String reply = BenefitsAdvisorService.chat(
                    message,
                    null,
                    req.planContext,
                    String.isNotBlank(req.userSummary) ? req.userSummary : 'No profile provided.',
                    String.isNotBlank(req.topPick) ? req.topPick : 'the recommended plan',
                    0
                );

                res.drugTierInfo = reply;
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
