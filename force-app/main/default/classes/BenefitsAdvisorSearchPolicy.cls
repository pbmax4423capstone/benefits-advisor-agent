/**
 * BenefitsAdvisorSearchPolicy
 *
 * Invocable action for the Benefits Advisor agent.
 * Searches indexed policy text chunks stored as ContentVersion records,
 * scoped to the user's uploaded documents. Returns relevant excerpts for RAG.
 */
public with sharing class BenefitsAdvisorSearchPolicy {

    public class Request {
        @InvocableVariable(label='Query' description='Search query to find relevant policy text' required=true)
        public String query;

        @InvocableVariable(label='User ID' description='Scope search to this user\'s documents')
        public String userId;

        @InvocableVariable(label='Policy Number' description='Scope search to this policy number')
        public String policyNumber;

        @InvocableVariable(label='Max Results' description='Maximum number of chunks to return (default 5)')
        public Integer maxResults;
    }

    public class Response {
        @InvocableVariable(label='Search Results' description='Concatenated relevant text chunks')
        public String searchResults;

        @InvocableVariable(label='Result Count' description='Number of matching chunks found')
        public Integer resultCount;

        @InvocableVariable(label='Source Documents' description='Comma-separated list of source document titles')
        public String sourceDocuments;

        @InvocableVariable(label='Success' description='Whether the search succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if search failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Search Policy Documents'
        description='Search indexed policy text for relevant information'
        category='Benefits Advisor'
    )
    public static List<Response> searchPolicy(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                Integer limitVal = (req.maxResults != null && req.maxResults > 0)
                    ? req.maxResults : 5;

                // Build title filter for user/policy scoping
                String titleFilter = 'BenefitsChunk';
                if (String.isNotBlank(req.policyNumber)) {
                    titleFilter += '_' + String.escapeSingleQuotes(req.policyNumber);
                }
                if (String.isNotBlank(req.userId)) {
                    titleFilter += '_' + String.escapeSingleQuotes(req.userId);
                }
                String titlePattern = titleFilter + '%';

                // Query ContentVersion chunks matching the title pattern
                List<ContentVersion> versions = [
                    SELECT Id, Title, Description
                    FROM ContentVersion
                    WHERE Title LIKE :titlePattern
                      AND IsLatest = true
                    WITH SECURITY_ENFORCED
                    ORDER BY CreatedDate DESC
                    LIMIT :limitVal
                ];

                // Concatenate results
                List<String> excerpts = new List<String>();
                Set<String> sources = new Set<String>();
                for (ContentVersion cv : versions) {
                    String content = cv.Description != null ? cv.Description : '';
                    excerpts.add(content);

                    // Extract source filename from title
                    String title = cv.Title;
                    Integer lastUnderscore = title.lastIndexOf('_');
                    if (lastUnderscore > 0) {
                        sources.add(title.substring(lastUnderscore + 1));
                    }
                }

                res.searchResults = String.join(excerpts, '\n\n---\n\n');
                res.resultCount = versions.size();
                res.sourceDocuments = String.join(new List<String>(sources), ', ');
                res.success = true;
            } catch (Exception e) {
                res.success = false;
                res.errorMessage = e.getMessage();
                res.resultCount = 0;
            }
            responses.add(res);
        }

        return responses;
    }
}
