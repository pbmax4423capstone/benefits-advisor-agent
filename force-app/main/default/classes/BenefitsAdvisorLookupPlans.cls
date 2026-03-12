/**
 * BenefitsAdvisorLookupPlans
 *
 * Invocable action for the Benefits Advisor agent.
 * Retrieves available health plans and employee profile data.
 */
public with sharing class BenefitsAdvisorLookupPlans {

    public class Request {
        @InvocableVariable(label='Contact ID' description='Salesforce Contact ID of the employee' required=true)
        public String contactId;
    }

    public class Response {
        @InvocableVariable(label='Plans JSON' description='JSON array of available health plans with details')
        public String plansJson;

        @InvocableVariable(label='Employee Profile' description='Employee profile summary for plan matching')
        public String profileSummary;

        @InvocableVariable(label='Plan Count' description='Number of available plans')
        public Integer planCount;

        @InvocableVariable(label='Success' description='Whether the lookup succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if lookup failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Lookup Plans'
        description='Retrieve available health plans and employee profile for the Benefits Advisor agent'
        category='Benefits Advisor'
    )
    public static List<Response> lookupPlans(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                String result = BenefitsAdvisorService.lookupPlans(req.contactId);
                Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(result);

                res.plansJson = result;
                res.profileSummary = 'Employee: ' + parsed.get('employeeName')
                    + ', Plan documents on file: ' + parsed.get('planDocuments');
                res.planCount = (Integer) parsed.get('planDocuments');
                res.success = true;
            } catch (Exception e) {
                res.success = false;
                res.errorMessage = e.getMessage();
                res.planCount = 0;
            }
            responses.add(res);
        }

        return responses;
    }
}
