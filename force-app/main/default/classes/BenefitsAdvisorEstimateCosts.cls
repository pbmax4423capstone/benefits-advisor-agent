/**
 * BenefitsAdvisorEstimateCosts
 *
 * Invocable action for the Benefits Advisor agent.
 * Estimates annual out-of-pocket costs for a plan based on employee usage.
 */
public with sharing class BenefitsAdvisorEstimateCosts {

    public class Request {
        @InvocableVariable(label='Plan ID' description='ID of the health plan to estimate costs for' required=true)
        public String planId;

        @InvocableVariable(label='Profile JSON' description='Employee profile with doctors, prescriptions, expected usage' required=true)
        public String profileJson;
    }

    public class Response {
        @InvocableVariable(label='Total Annual Cost' description='Estimated total annual out-of-pocket cost')
        public Decimal totalAnnualCost;

        @InvocableVariable(label='Cost Breakdown' description='JSON breakdown by category: premiums, deductible, copays, drugs, coinsurance')
        public String costBreakdownJson;

        @InvocableVariable(label='Plan Name' description='Name of the plan being estimated')
        public String planName;

        @InvocableVariable(label='Success' description='Whether the estimation succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if estimation failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Estimate Costs'
        description='Calculate estimated annual costs for a health plan based on employee usage profile'
        category='Benefits Advisor'
    )
    public static List<Response> estimateCosts(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String result = BenefitsAdvisorService.estimateCosts(
                    req.planId, req.profileJson
                );

                Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(result);
                Map<String, Object> recommendation = (Map<String, Object>) parsed.get('recommendation');

                if (recommendation != null) {
                    List<Object> rankedPlans = (List<Object>) recommendation.get('rankedPlans');
                    if (rankedPlans != null && !rankedPlans.isEmpty()) {
                        Map<String, Object> topPlan = (Map<String, Object>) rankedPlans[0];
                        Map<String, Object> costEstimate = (Map<String, Object>) topPlan.get('costEstimate');

                        if (costEstimate != null) {
                            Object total = costEstimate.get('totalEstimatedCost');
                            res.totalAnnualCost = total != null
                                ? Decimal.valueOf(String.valueOf(total)) : 0;
                            res.costBreakdownJson = JSON.serialize(costEstimate);
                        }
                        res.planName = (String) topPlan.get('planName');
                    }
                }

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
