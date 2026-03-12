/**
 * BenefitsAdvisorServiceTest
 *
 * Test coverage for all Benefits Advisor invocable actions and service layer.
 * Uses HttpCalloutMock to simulate the Benefits Advisor API responses.
 */
@isTest
private class BenefitsAdvisorServiceTest {

    // ── Mock HTTP callout ────────────────────────────────────────────────────

    private class BenefitsAdvisorMock implements HttpCalloutMock {
        private final Integer statusCode;
        private final String responseBody;

        public BenefitsAdvisorMock(Integer statusCode, String responseBody) {
            this.statusCode = statusCode;
            this.responseBody = responseBody;
        }

        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(statusCode);
            res.setHeader('Content-Type', 'application/json');
            res.setBody(responseBody);
            return res;
        }
    }

    // ── Test data helpers ────────────────────────────────────────────────────

    private static Contact createTestContact() {
        Contact c = new Contact(
            FirstName = 'Alex',
            LastName = 'TestEmployee',
            Email = 'alex.test@example.com',
            Birthdate = Date.newInstance(1990, 5, 15)
        );
        insert c;
        return c;
    }

    private static String getTestRecommendationJson() {
        return '{"recommendation":{"topPickId":"plan-b","topPickSavings":1200,'
            + '"rankedPlans":[{"planId":"plan-b","planName":"BlueCross PPO Select",'
            + '"costEstimate":{"totalEstimatedCost":4800,"totalAnnual":4800,'
            + '"annualPremium":3600,"estimatedDeductible":500,"estimatedDrugCosts":400,'
            + '"estimatedCopays":300},"rank":1,"pros":["Low deductible"],'
            + '"cons":["Higher premium"],"keyInsight":"Best overall value"}]},'
            + '"chatContext":"Plan B: BlueCross PPO Select - $4,800/yr"}';
    }

    private static String getTestChatJson() {
        return '{"reply":"Based on your BlueCross PPO Select plan, a 3-night hospital stay '
            + 'would cost approximately $2,400 after your $500 deductible is met. '
            + 'Please verify with BlueCross before enrolling."}';
    }

    // ── BenefitsAdvisorLookupPlans ───────────────────────────────────────────

    @isTest
    static void testLookupPlans_success() {
        Contact c = createTestContact();

        BenefitsAdvisorLookupPlans.Request req = new BenefitsAdvisorLookupPlans.Request();
        req.contactId = c.Id;

        Test.startTest();
        List<BenefitsAdvisorLookupPlans.Response> responses =
            BenefitsAdvisorLookupPlans.lookupPlans(new List<BenefitsAdvisorLookupPlans.Request>{ req });
        Test.stopTest();

        System.assertEquals(1, responses.size());
        System.assertEquals(true, responses[0].success);
        System.assert(responses[0].profileSummary.contains('Alex'));
    }

    @isTest
    static void testLookupPlans_invalidContact() {
        BenefitsAdvisorLookupPlans.Request req = new BenefitsAdvisorLookupPlans.Request();
        req.contactId = '003000000000000AAA'; // Non-existent

        Test.startTest();
        List<BenefitsAdvisorLookupPlans.Response> responses =
            BenefitsAdvisorLookupPlans.lookupPlans(new List<BenefitsAdvisorLookupPlans.Request>{ req });
        Test.stopTest();

        System.assertEquals(false, responses[0].success);
        System.assertNotEquals(null, responses[0].errorMessage);
    }

    // ── BenefitsAdvisorGetRecommendation ─────────────────────────────────────

    @isTest
    static void testGetRecommendation_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestRecommendationJson()));

        BenefitsAdvisorGetRecommendation.Request req = new BenefitsAdvisorGetRecommendation.Request();
        req.plansJson = '[{"id":"plan-b","planName":"BlueCross PPO Select"}]';
        req.profileJson = '{"name":"Alex","age":35,"expectedMedicalUse":"medium"}';

        Test.startTest();
        List<BenefitsAdvisorGetRecommendation.Response> responses =
            BenefitsAdvisorGetRecommendation.getRecommendation(
                new List<BenefitsAdvisorGetRecommendation.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertEquals('plan-b', responses[0].topPick);
        System.assertEquals(1200, responses[0].topPickSavings);
        System.assert(responses[0].chatContext.contains('Plan B'));
    }

    @isTest
    static void testGetRecommendation_apiError() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(500, '{"error":"Internal"}'));

        BenefitsAdvisorGetRecommendation.Request req = new BenefitsAdvisorGetRecommendation.Request();
        req.plansJson = '[]';
        req.profileJson = '{}';

        Test.startTest();
        List<BenefitsAdvisorGetRecommendation.Response> responses =
            BenefitsAdvisorGetRecommendation.getRecommendation(
                new List<BenefitsAdvisorGetRecommendation.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(false, responses[0].success);
        System.assert(responses[0].errorMessage.contains('500'));
    }

    // ── BenefitsAdvisorEstimateCosts ─────────────────────────────────────────

    @isTest
    static void testEstimateCosts_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestRecommendationJson()));

        BenefitsAdvisorEstimateCosts.Request req = new BenefitsAdvisorEstimateCosts.Request();
        req.planId = 'plan-b';
        req.profileJson = '{"name":"Alex","age":35}';

        Test.startTest();
        List<BenefitsAdvisorEstimateCosts.Response> responses =
            BenefitsAdvisorEstimateCosts.estimateCosts(
                new List<BenefitsAdvisorEstimateCosts.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertEquals(4800, responses[0].totalAnnualCost);
        System.assertEquals('BlueCross PPO Select', responses[0].planName);
    }

    // ── BenefitsAdvisorAnalyzeScenario ───────────────────────────────────────

    @isTest
    static void testAnalyzeScenario_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorAnalyzeScenario.Request req = new BenefitsAdvisorAnalyzeScenario.Request();
        req.scenario = 'What if I have a 3-night hospital stay?';
        req.planContext = 'Plan B: BlueCross PPO Select';
        req.userSummary = 'Alex, 35, medium use';
        req.topPick = 'BlueCross PPO Select';
        req.topPickSavings = 1200;

        Test.startTest();
        List<BenefitsAdvisorAnalyzeScenario.Response> responses =
            BenefitsAdvisorAnalyzeScenario.analyzeScenario(
                new List<BenefitsAdvisorAnalyzeScenario.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assert(responses[0].analysis.contains('hospital stay'));
    }

    // ── BenefitsAdvisorChat ──────────────────────────────────────────────────

    @isTest
    static void testChat_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorChat.Request req = new BenefitsAdvisorChat.Request();
        req.message = 'Which plan has the lowest deductible?';
        req.planContext = 'Plan A: $3000 deductible, Plan B: $500 deductible';
        req.userSummary = 'Alex, 35';
        req.topPick = 'Plan B';
        req.topPickSavings = 1200;

        Test.startTest();
        List<BenefitsAdvisorChat.Response> responses =
            BenefitsAdvisorChat.chat(new List<BenefitsAdvisorChat.Request>{ req });
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertNotEquals(null, responses[0].reply);
    }

    @isTest
    static void testChat_withHistory() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorChat.Request req = new BenefitsAdvisorChat.Request();
        req.message = 'What about the copay?';
        req.planContext = 'Plan B: $30 copay';
        req.historyJson = '[{"role":"user","content":"Which plan?"},{"role":"assistant","content":"Plan B."}]';

        Test.startTest();
        List<BenefitsAdvisorChat.Response> responses =
            BenefitsAdvisorChat.chat(new List<BenefitsAdvisorChat.Request>{ req });
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
    }

    // ── BenefitsAdvisorCheckNetwork ──────────────────────────────────────────

    @isTest
    static void testCheckNetwork_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorCheckNetwork.Request req = new BenefitsAdvisorCheckNetwork.Request();
        req.providerName = 'Dr. Sarah Chen';
        req.planContext = 'Plan B network includes: Dr. Chen';
        req.topPick = 'Plan B';

        Test.startTest();
        List<BenefitsAdvisorCheckNetwork.Response> responses =
            BenefitsAdvisorCheckNetwork.checkNetwork(
                new List<BenefitsAdvisorCheckNetwork.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertNotEquals(null, responses[0].networkStatus);
    }

    // ── BenefitsAdvisorGetPlanDetails ────────────────────────────────────────

    @isTest
    static void testGetPlanDetails_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorGetPlanDetails.Request req = new BenefitsAdvisorGetPlanDetails.Request();
        req.question = 'What is the deductible?';
        req.planName = 'BlueCross PPO Select';
        req.planContext = 'Plan B deductible: $500';

        Test.startTest();
        List<BenefitsAdvisorGetPlanDetails.Response> responses =
            BenefitsAdvisorGetPlanDetails.getPlanDetails(
                new List<BenefitsAdvisorGetPlanDetails.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertNotEquals(null, responses[0].answer);
    }

    @isTest
    static void testGetPlanDetails_noPlanName() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorGetPlanDetails.Request req = new BenefitsAdvisorGetPlanDetails.Request();
        req.question = 'Which plan is HSA eligible?';
        req.planContext = 'Plan A: HSA eligible, Plan B: not HSA eligible';

        Test.startTest();
        List<BenefitsAdvisorGetPlanDetails.Response> responses =
            BenefitsAdvisorGetPlanDetails.getPlanDetails(
                new List<BenefitsAdvisorGetPlanDetails.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
    }

    // ── BenefitsAdvisorLookupDrugTier ────────────────────────────────────────

    @isTest
    static void testLookupDrugTier_success() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, getTestChatJson()));

        BenefitsAdvisorLookupDrugTier.Request req = new BenefitsAdvisorLookupDrugTier.Request();
        req.drugName = 'Metformin';
        req.planContext = 'Plan B formulary: Metformin Tier 1';
        req.topPick = 'Plan B';

        Test.startTest();
        List<BenefitsAdvisorLookupDrugTier.Response> responses =
            BenefitsAdvisorLookupDrugTier.lookupDrugTier(
                new List<BenefitsAdvisorLookupDrugTier.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertNotEquals(null, responses[0].drugTierInfo);
    }

    // ── BenefitsAdvisorService.isApiAvailable ────────────────────────────────

    @isTest
    static void testIsApiAvailable_up() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(200, '{"status":"ok"}'));

        Test.startTest();
        Boolean available = BenefitsAdvisorService.isApiAvailable();
        Test.stopTest();

        System.assertEquals(true, available);
    }

    @isTest
    static void testIsApiAvailable_down() {
        Test.setMock(HttpCalloutMock.class, new BenefitsAdvisorMock(503, ''));

        Test.startTest();
        Boolean available = BenefitsAdvisorService.isApiAvailable();
        Test.stopTest();

        System.assertEquals(false, available);
    }
}
