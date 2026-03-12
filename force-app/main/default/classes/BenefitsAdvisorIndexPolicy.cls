/**
 * BenefitsAdvisorIndexPolicy
 *
 * Invocable action for the Benefits Advisor agent.
 * Chunks extracted policy text and stores it as ContentVersion records
 * linked to the original document for searchable retrieval.
 *
 * Each chunk is stored as a separate ContentVersion with metadata in the title
 * and chunk text in the Description field.
 */
public with sharing class BenefitsAdvisorIndexPolicy {

    private static final Integer CHUNK_SIZE = 1000;  // ~1000 chars per chunk
    private static final Integer CHUNK_OVERLAP = 200; // 200 char overlap

    public class Request {
        @InvocableVariable(label='Extracted Text' description='Full extracted text from the PDF' required=true)
        public String text;

        @InvocableVariable(label='Content Document ID' description='ContentDocumentId of the source PDF' required=true)
        public String contentDocumentId;

        @InvocableVariable(label='Filename' description='Original filename for metadata')
        public String fileName;

        @InvocableVariable(label='Policy Number' description='Policy number for scoping retrieval')
        public String policyNumber;

        @InvocableVariable(label='User ID' description='User ID for scoping retrieval')
        public String userId;
    }

    public class Response {
        @InvocableVariable(label='Chunks Indexed' description='Number of text chunks created and stored')
        public Integer chunksIndexed;

        @InvocableVariable(label='Index Name' description='Identifier for the index used')
        public String indexName;

        @InvocableVariable(label='Success' description='Whether indexing succeeded')
        public Boolean success;

        @InvocableVariable(label='Error Message' description='Error details if indexing failed')
        public String errorMessage;
    }

    @InvocableMethod(
        label='Benefits Advisor - Index Policy Text'
        description='Chunk extracted policy text and store as searchable ContentVersion records'
        category='Benefits Advisor'
    )
    public static List<Response> indexPolicy(List<Request> requests) {
        List<Response> responses = new List<Response>();

        for (Request req : requests) {
            Response res = new Response();
            try {
                if (String.isBlank(req.text)) {
                    res.success = false;
                    res.errorMessage = 'No text provided for indexing';
                    responses.add(res);
                    continue;
                }

                // Chunk the text
                List<String> chunks = chunkText(req.text, CHUNK_SIZE, CHUNK_OVERLAP);

                // Build metadata prefix for searchable titles
                String metaPrefix = 'BenefitsChunk';
                if (String.isNotBlank(req.policyNumber)) {
                    metaPrefix += '_' + req.policyNumber;
                }
                if (String.isNotBlank(req.userId)) {
                    metaPrefix += '_' + req.userId;
                }

                // Create ContentVersion for each chunk
                List<ContentVersion> versions = new List<ContentVersion>();
                for (Integer i = 0; i < chunks.size(); i++) {
                    ContentVersion cv = new ContentVersion();
                    cv.Title = metaPrefix + '_chunk' + String.valueOf(i).leftPad(3, '0')
                        + '_' + (String.isNotBlank(req.fileName) ? req.fileName : 'policy');
                    cv.Description = chunks[i];
                    cv.PathOnClient = 'chunk.txt';
                    cv.VersionData = Blob.valueOf(chunks[i]);
                    versions.add(cv);
                }

                insert versions;

                // Link each version to the user if provided
                if (String.isNotBlank(req.userId)) {
                    // Re-query to get ContentDocumentId
                    List<ContentVersion> inserted = [
                        SELECT Id, ContentDocumentId FROM ContentVersion WHERE Id IN :versions
                    ];
                    List<ContentDocumentLink> links = new List<ContentDocumentLink>();
                    for (ContentVersion cv : inserted) {
                        links.add(new ContentDocumentLink(
                            ContentDocumentId = cv.ContentDocumentId,
                            LinkedEntityId = req.userId,
                            ShareType = 'V',
                            Visibility = 'AllUsers'
                        ));
                    }
                    // Bulk insert with partial success in case some links already exist
                    Database.insert(links, false);
                }

                res.chunksIndexed = chunks.size();
                res.indexName = 'ContentVersion_' + metaPrefix;
                res.success = true;
            } catch (Exception e) {
                res.success = false;
                res.errorMessage = e.getMessage();
            }
            responses.add(res);
        }

        return responses;
    }

    /**
     * Split text into overlapping chunks of approximately the given size.
     */
    @TestVisible
    private static List<String> chunkText(String text, Integer chunkSize, Integer overlap) {
        List<String> chunks = new List<String>();
        if (String.isBlank(text)) {
            return chunks;
        }

        Integer startPos = 0;
        while (startPos < text.length()) {
            Integer chunkEnd = Math.min(startPos + chunkSize, text.length());

            // Try to break at a sentence boundary
            if (chunkEnd < text.length()) {
                Integer lastPeriod = text.lastIndexOf('. ', chunkEnd);
                if (lastPeriod > startPos + (chunkSize / 2)) {
                    chunkEnd = lastPeriod + 2;
                }
            }

            chunks.add(text.substring(startPos, chunkEnd));
            startPos = chunkEnd - overlap;
            if (startPos < 0) {
                startPos = 0;
            }
            // Prevent infinite loop
            if (chunkEnd >= text.length()) {
                break;
            }
        }

        return chunks;
    }
}
