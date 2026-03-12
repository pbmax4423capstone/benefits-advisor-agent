/**
 * BenefitsAdvisorService
 *
 * Core service class for the Benefits Advisor Agentforce agent.
 * Makes HTTP callouts to the Benefits Advisor Express API server
 * (or a deployed endpoint) to leverage Claude-powered extraction,
 * deterministic scoring, and context-aware chat.
 *
 * Used by the invocable action classes that the agent topics reference.
 */
public with sharing class BenefitsAdvisorService {

    private static final String NAMED_CREDENTIAL = 'callout:Benefits_Advisor_API';

    // ── Plan Lookup ──────────────────────────────────────────────────────────

    public static String lookupPlans(String contactId) {
        // Query employee profile data from Salesforce
        Contact employee = [
            SELECT Id, FirstName, LastName, Birthdate, Email,
                   MailingCity, MailingState
            FROM Contact
            WHERE Id = :contactId
            WITH SECURITY_ENFORCED
            LIMIT 1
        ];

        // Query any stored plan documents linked to the contact
        List<ContentDocumentLink> planDocs = [
            SELECT ContentDocumentId, ContentDocument.Title,
                   ContentDocument.FileType
            FROM ContentDocumentLink
            WHERE LinkedEntityId = :contactId
              AND ContentDocument.FileType = 'PDF'
            WITH SECURITY_ENFORCED
            ORDER BY ContentDocument.CreatedDate DESC
            LIMIT 5
        ];

        Map<String, Object> response = new Map<String, Object>{
            'employeeId' => employee.Id,
            'employeeName' => employee.FirstName + ' ' + employee.LastName,
            'birthdate' => employee.Birthdate,
            'planDocuments' => planDocs.size()
        };

        return JSON.serialize(response);
    }

    // ── Recommendation ───────────────────────────────────────────────────────

    public static String getRecommendation(String plansJson, String profileJson) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CREDENTIAL + '/api/recommend');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(30000);

        Map<String, Object> body = new Map<String, Object>{
            'plans' => JSON.deserializeUntyped(plansJson),
            'profile' => JSON.deserializeUntyped(profileJson)
        };
        req.setBody(JSON.serialize(body));

        Http http = new Http();
        HttpResponse res = http.send(req);

        if (res.getStatusCode() != 200) {
            throw new BenefitsAdvisorException(
                'Recommendation API returned status ' + res.getStatusCode() + ': ' + res.getBody()
            );
        }

        return res.getBody();
    }

    // ── Cost Estimation ──────────────────────────────────────────────────────

    public static String estimateCosts(String planId, String profileJson) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CREDENTIAL + '/api/recommend');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(30000);

        Map<String, Object> body = new Map<String, Object>{
            'planId' => planId,
            'profile' => JSON.deserializeUntyped(profileJson)
        };
        req.setBody(JSON.serialize(body));

        Http http = new Http();
        HttpResponse res = http.send(req);

        if (res.getStatusCode() != 200) {
            throw new BenefitsAdvisorException(
                'Cost estimation API returned status ' + res.getStatusCode() + ': ' + res.getBody()
            );
        }

        return res.getBody();
    }

    // ── Chat / Scenario Analysis ─────────────────────────────────────────────

    public static String chat(String message, String historyJson,
                              String planContext, String userSummary,
                              String topPick, Decimal topPickSavings) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CREDENTIAL + '/api/chat');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(60000);

        Map<String, Object> body = new Map<String, Object>{
            'message' => message,
            'history' => String.isNotBlank(historyJson)
                ? (List<Object>) JSON.deserializeUntyped(historyJson)
                : new List<Object>(),
            'planContext' => planContext,
            'userSummary' => userSummary,
            'topPick' => topPick,
            'topPickSavings' => topPickSavings
        };
        req.setBody(JSON.serialize(body));

        Http http = new Http();
        HttpResponse res = http.send(req);

        if (res.getStatusCode() != 200) {
            throw new BenefitsAdvisorException(
                'Chat API returned status ' + res.getStatusCode() + ': ' + res.getBody()
            );
        }

        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
        return (String) parsed.get('reply');
    }

    // ── Health Check ─────────────────────────────────────────────────────────

    public static Boolean isApiAvailable() {
        try {
            HttpRequest req = new HttpRequest();
            req.setEndpoint(NAMED_CREDENTIAL + '/api/health');
            req.setMethod('GET');
            req.setTimeout(5000);

            Http http = new Http();
            HttpResponse res = http.send(req);
            return res.getStatusCode() == 200;
        } catch (Exception e) {
            return false;
        }
    }

    public class BenefitsAdvisorException extends Exception {}
}
