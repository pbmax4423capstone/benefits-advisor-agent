/**
 * BenefitsAdvisorGetRecommendation
 *
 * Invocable action for the Benefits Advisor agent.
 * Calls the scoring engine to get a personalized plan recommendation.
 */
public with sharing class BenefitsAdvisorGetRecommendation {

    public class Request {
        @InvocableVariable(label='Plans JSON' description='JSON array of extracted health plan data' required=true)
        public String plansJson;

        @InvocableVariable(label='Profile JSON' description='JSON object with employee profile (doctors, prescriptions, usage)' required=true)
        public String profileJson;
    }

    public class Response {
        @InvocableVariable(label='Top Pick' description='Name of the recommended plan')
        public String topPick;

        @InvocableVariable(label='Top Pick Savings' description='Estimated annual savings vs next best plan')
        public Decimal topPickSavings;

        @InvocableVariable(label='Recommendation JSON' description='Full recommendation with ranked plans, pros/cons, and cost estimates')
        public String recommendationJson;

        @InvocableVariable(label='Chat Context' description='Pre-formatted plan summary for follow-up chat questions')
        public String chatContext;

        @InvocableVariable(label='Success' description='Whether the recommendation succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if recommendation failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Get Recommendation'
        description='Get a personalized health plan recommendation based on employee profile and available plans'
        category='Benefits Advisor'
    )
    public static List<Response> getRecommendation(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String result = BenefitsAdvisorService.getRecommendation(
                    req.plansJson, req.profileJson
                );

                Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(result);
                Map<String, Object> recommendation = (Map<String, Object>) parsed.get('recommendation');

                if (recommendation != null) {
                    res.topPick = (String) recommendation.get('topPickId');
                    Object savings = recommendation.get('topPickSavings');
                    res.topPickSavings = savings != null ? Decimal.valueOf(String.valueOf(savings)) : 0;
                    res.recommendationJson = JSON.serialize(recommendation);
                }

                res.chatContext = (String) parsed.get('chatContext');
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
