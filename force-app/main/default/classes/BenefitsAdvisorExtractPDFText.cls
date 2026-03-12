/**
 * BenefitsAdvisorExtractPDFText
 *
 * Invocable action for the Benefits Advisor agent.
 * Reads a stored ContentVersion PDF and sends its text to the
 * Benefits Advisor API for Claude-powered structured extraction.
 */
public with sharing class BenefitsAdvisorExtractPDFText {

    private static final String NAMED_CREDENTIAL = 'callout:Benefits_Advisor_API';

    public class Request {
        @InvocableVariable(label='Content Document ID' description='ContentDocumentId of the stored PDF' required=true)
        public String contentDocumentId;
    }

    public class Response {
        @InvocableVariable(label='Extracted Text' description='Raw text extracted from the PDF')
        public String extractedText;

        @InvocableVariable(label='Extracted Plan JSON' description='Structured plan data extracted by Claude')
        public String extractedPlanJson;

        @InvocableVariable(label='Plan Name' description='Name of the plan extracted from the document')
        public String planName;

        @InvocableVariable(label='Carrier' description='Insurance carrier name')
        public String carrier;

        @InvocableVariable(label='Page Count' description='Estimated number of pages processed')
        public Integer pageCount;

        @InvocableVariable(label='Success' description='Whether extraction succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if extraction failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Extract PDF Text'
        description='Extract text and structured plan data from a stored policy PDF using Claude AI'
        category='Benefits Advisor'
    )
    public static List<Response> extractText(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                // Get the latest ContentVersion for this document
                ContentVersion cv = [
                    SELECT Id, Title, VersionData, ContentSize, FileType
                    FROM ContentVersion
                    WHERE ContentDocumentId = :req.contentDocumentId
                      AND IsLatest = true
                    WITH SECURITY_ENFORCED
                    LIMIT 1
                ];

                // Convert PDF binary to base64 for API transmission
                String base64Content = EncodingUtil.base64Encode(cv.VersionData);

                // Call the Benefits Advisor extraction API
                HttpRequest httpReq = new HttpRequest();
                httpReq.setEndpoint(NAMED_CREDENTIAL + '/api/extract');
                httpReq.setMethod('POST');
                httpReq.setHeader('Content-Type', 'application/json');
                httpReq.setTimeout(120000); // 2 min — PDF extraction can be slow

                Map<String, Object> body = new Map<String, Object>{
                    'pdfBase64' => base64Content,
                    'fileName' => cv.Title + '.' + cv.FileType,
                    'planId' => req.contentDocumentId
                };
                httpReq.setBody(JSON.serialize(body));

                Http http = new Http();
                HttpResponse httpRes = http.send(httpReq);

                if (httpRes.getStatusCode() == 200) {
                    Map<String, Object> result = (Map<String, Object>) JSON.deserializeUntyped(httpRes.getBody());

                    res.extractedPlanJson = httpRes.getBody();
                    res.planName = (String) result.get('planName');
                    res.carrier = (String) result.get('carrier');
                    res.extractedText = 'Plan: ' + res.planName + ' by ' + res.carrier
                        + '. Extraction complete with structured data.';

                    // Estimate page count from content size (~3KB per page for SBC docs)
                    res.pageCount = Math.max(1, cv.ContentSize / 3000);
                    res.success = true;
                } else {
                    res.success = false;
                    res.errorMessage = 'Extraction API returned status '
                        + httpRes.getStatusCode() + ': ' + httpRes.getBody();
                }
            } catch (Exception e) {
                res.success = false;
                res.errorMessage = e.getMessage();
            }
            responses.add(res);
        }

        return responses;
    }
}
