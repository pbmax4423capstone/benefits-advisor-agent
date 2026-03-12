/**
 * BenefitsAdvisorStorePDF
 *
 * Invocable action for the Benefits Advisor agent.
 * Accepts a base64-encoded PDF, stores it as a Salesforce ContentVersion,
 * and links it to the employee's Contact record.
 */
public with sharing class BenefitsAdvisorStorePDF {

    public class Request {
        @InvocableVariable(label='File Name' description='Original filename of the uploaded PDF' required=true)
        public String fileName;

        @InvocableVariable(label='Base64 Body' description='Base64-encoded PDF file content' required=true)
        public String base64Body;

        @InvocableVariable(label='Contact ID' description='Contact to link the file to')
        public String contactId;

        @InvocableVariable(label='Policy Number' description='Optional policy number for metadata tagging')
        public String policyNumber;
    }

    public class Response {
        @InvocableVariable(label='Content Document ID' description='ID of the created ContentDocument')
        public String contentDocumentId;

        @InvocableVariable(label='Content Version ID' description='ID of the created ContentVersion')
        public String contentVersionId;

        @InvocableVariable(label='Stored Filename' description='Name the file was stored under')
        public String storedFilename;

        @InvocableVariable(label='File Size Bytes' description='Size of the stored file in bytes')
        public Integer fileSizeBytes;

        @InvocableVariable(label='Success' description='Whether the upload succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if upload failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Store Policy PDF'
        description='Upload and store a policy PDF as a Salesforce File, optionally linked to a Contact'
        category='Benefits Advisor'
    )
    public static List<Response> storePDF(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                // Validate filename
                String safeName = req.fileName;
                if (String.isBlank(safeName)) {
                    safeName = 'policy-upload.pdf';
                }
                if (!safeName.toLowerCase().endsWith('.pdf')) {
                    safeName += '.pdf';
                }

                // Decode and create ContentVersion
                Blob fileBody = EncodingUtil.base64Decode(req.base64Body);

                ContentVersion cv = new ContentVersion(
                    Title = safeName.removeEnd('.pdf'),
                    PathOnClient = safeName,
                    VersionData = fileBody,
                    Description = String.isNotBlank(req.policyNumber)
                        ? 'Benefits Policy PDF — Policy #' + req.policyNumber
                        : 'Benefits Policy PDF — uploaded via Benefits Advisor'
                );
                insert cv;

                // Re-query to get ContentDocumentId
                cv = [
                    SELECT Id, ContentDocumentId, ContentSize
                    FROM ContentVersion
                    WHERE Id = :cv.Id
                    WITH SECURITY_ENFORCED
                    LIMIT 1
                ];

                // Link to Contact if provided
                if (String.isNotBlank(req.contactId)) {
                    ContentDocumentLink cdl = new ContentDocumentLink(
                        ContentDocumentId = cv.ContentDocumentId,
                        LinkedEntityId = req.contactId,
                        ShareType = 'V',
                        Visibility = 'AllUsers'
                    );
                    insert cdl;
                }

                res.contentDocumentId = cv.ContentDocumentId;
                res.contentVersionId = cv.Id;
                res.storedFilename = safeName;
                res.fileSizeBytes = cv.ContentSize;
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
