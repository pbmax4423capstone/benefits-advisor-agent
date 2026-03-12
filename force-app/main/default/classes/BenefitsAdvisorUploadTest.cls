/**
 * BenefitsAdvisorUploadTest
 *
 * Test coverage for the Benefits Advisor upload-related invocable actions:
 * - BenefitsAdvisorStorePDF
 * - BenefitsAdvisorExtractPDFText
 * - BenefitsAdvisorIndexPolicy
 * - BenefitsAdvisorSearchPolicy
 */
@IsTest
private class BenefitsAdvisorUploadTest {

    // ── Mock HTTP callout ────────────────────────────────────────────────────

    private class ExtractPDFMock implements HttpCalloutMock {
        private final Integer statusCode;
        private final String responseBody;

        public ExtractPDFMock(Integer statusCode, String responseBody) {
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
            FirstName = 'Benefits',
            LastName = 'TestUpload',
            Email = 'benefits.upload@example.com'
        );
        insert c;
        return c;
    }

    private static ContentVersion createTestPDF() {
        ContentVersion cv = new ContentVersion(
            Title = 'Test Policy',
            PathOnClient = 'test-policy.pdf',
            VersionData = Blob.valueOf('fake pdf content for testing')
        );
        insert cv;
        cv = [SELECT Id, ContentDocumentId, ContentSize FROM ContentVersion WHERE Id = :cv.Id LIMIT 1];
        return cv;
    }

    private static String getExtractSuccessJson() {
        return '{"planName":"BlueCross PPO Gold","carrier":"BlueCross BlueShield",'
            + '"deductible":500,"outOfPocketMax":3000,"premium":450}';
    }

    // ── BenefitsAdvisorStorePDF ──────────────────────────────────────────────

    @IsTest
    static void testStorePDF_successWithContact() {
        Contact c = createTestContact();

        BenefitsAdvisorStorePDF.Request req = new BenefitsAdvisorStorePDF.Request();
        req.fileName = 'employee-plan.pdf';
        req.base64Body = EncodingUtil.base64Encode(Blob.valueOf('fake pdf bytes'));
        req.contactId = c.Id;
        req.policyNumber = 'POL-12345';

        Test.startTest();
        List<BenefitsAdvisorStorePDF.Response> responses =
            BenefitsAdvisorStorePDF.storePDF(new List<BenefitsAdvisorStorePDF.Request>{ req });
        Test.stopTest();

        System.assertEquals(1, responses.size());
        System.assertEquals(true, responses[0].success);
        System.assertNotEquals(null, responses[0].contentDocumentId);
        System.assertNotEquals(null, responses[0].contentVersionId);
        System.assertEquals('employee-plan.pdf', responses[0].storedFilename);
        System.assert(responses[0].fileSizeBytes > 0);

        // Verify ContentDocumentLink was created for the Contact
        List<ContentDocumentLink> links = [
            SELECT Id FROM ContentDocumentLink
            WHERE ContentDocumentId = :responses[0].contentDocumentId
              AND LinkedEntityId = :c.Id
        ];
        System.assertEquals(1, links.size());
    }

    @IsTest
    static void testStorePDF_successWithoutContact() {
        BenefitsAdvisorStorePDF.Request req = new BenefitsAdvisorStorePDF.Request();
        req.fileName = 'standalone-upload';
        req.base64Body = EncodingUtil.base64Encode(Blob.valueOf('pdf content'));

        Test.startTest();
        List<BenefitsAdvisorStorePDF.Response> responses =
            BenefitsAdvisorStorePDF.storePDF(new List<BenefitsAdvisorStorePDF.Request>{ req });
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertNotEquals(null, responses[0].contentDocumentId);
        // Filename should have .pdf appended since it was missing
        System.assertEquals('standalone-upload.pdf', responses[0].storedFilename);
    }

    @IsTest
    static void testStorePDF_missingPDFData() {
        BenefitsAdvisorStorePDF.Request req = new BenefitsAdvisorStorePDF.Request();
        req.fileName = 'bad-file.pdf';
        req.base64Body = null;

        Test.startTest();
        List<BenefitsAdvisorStorePDF.Response> responses =
            BenefitsAdvisorStorePDF.storePDF(new List<BenefitsAdvisorStorePDF.Request>{ req });
        Test.stopTest();

        System.assertEquals(false, responses[0].success);
        System.assertNotEquals(null, responses[0].errorMessage);
    }

    // ── BenefitsAdvisorExtractPDFText ────────────────────────────────────────

    @IsTest
    static void testExtractPDFText_success() {
        ContentVersion cv = createTestPDF();

        Test.setMock(HttpCalloutMock.class, new ExtractPDFMock(200, getExtractSuccessJson()));

        BenefitsAdvisorExtractPDFText.Request req = new BenefitsAdvisorExtractPDFText.Request();
        req.contentDocumentId = cv.ContentDocumentId;

        Test.startTest();
        List<BenefitsAdvisorExtractPDFText.Response> responses =
            BenefitsAdvisorExtractPDFText.extractText(
                new List<BenefitsAdvisorExtractPDFText.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertEquals('BlueCross PPO Gold', responses[0].planName);
        System.assertEquals('BlueCross BlueShield', responses[0].carrier);
        System.assertNotEquals(null, responses[0].extractedPlanJson);
        System.assert(responses[0].extractedText.contains('BlueCross PPO Gold'));
        System.assert(responses[0].pageCount >= 1);
    }

    @IsTest
    static void testExtractPDFText_missingContentDocumentId() {
        Test.setMock(HttpCalloutMock.class, new ExtractPDFMock(200, getExtractSuccessJson()));

        BenefitsAdvisorExtractPDFText.Request req = new BenefitsAdvisorExtractPDFText.Request();
        req.contentDocumentId = '069000000000000AAA'; // Non-existent

        Test.startTest();
        List<BenefitsAdvisorExtractPDFText.Response> responses =
            BenefitsAdvisorExtractPDFText.extractText(
                new List<BenefitsAdvisorExtractPDFText.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(false, responses[0].success);
        System.assertNotEquals(null, responses[0].errorMessage);
    }

    @IsTest
    static void testExtractPDFText_apiError() {
        ContentVersion cv = createTestPDF();

        Test.setMock(HttpCalloutMock.class, new ExtractPDFMock(500, '{"error":"Extraction service unavailable"}'));

        BenefitsAdvisorExtractPDFText.Request req = new BenefitsAdvisorExtractPDFText.Request();
        req.contentDocumentId = cv.ContentDocumentId;

        Test.startTest();
        List<BenefitsAdvisorExtractPDFText.Response> responses =
            BenefitsAdvisorExtractPDFText.extractText(
                new List<BenefitsAdvisorExtractPDFText.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(false, responses[0].success);
        System.assert(responses[0].errorMessage.contains('500'));
    }

    // ── BenefitsAdvisorIndexPolicy ───────────────────────────────────────────

    @IsTest
    static void testIndexPolicy_successMultipleChunks() {
        // Build text large enough to produce multiple chunks (CHUNK_SIZE=1000, OVERLAP=200)
        // Keep sentences short so each chunk stays under Description's 1000-char limit
        String longText = '';
        for (Integer i = 0; i < 60; i++) {
            longText += 'Benefit item ' + i + ' covers care. ';
        }

        BenefitsAdvisorIndexPolicy.Request req = new BenefitsAdvisorIndexPolicy.Request();
        req.text = longText;
        req.contentDocumentId = '069000000000000AAA';
        req.fileName = 'gold-plan.pdf';
        req.policyNumber = 'POL-999';

        Test.startTest();
        List<BenefitsAdvisorIndexPolicy.Response> responses =
            BenefitsAdvisorIndexPolicy.indexPolicy(
                new List<BenefitsAdvisorIndexPolicy.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success, 'IndexPolicy failed: ' + responses[0].errorMessage);
        System.assert(responses[0].chunksIndexed > 1, 'Expected multiple chunks, got: ' + responses[0].chunksIndexed);
        System.assert(responses[0].indexName.contains('POL-999'));

        // Verify ContentVersion records were created
        List<ContentVersion> chunks = [
            SELECT Id, Title, Description FROM ContentVersion
            WHERE Title LIKE 'BenefitsChunk_POL-999%'
        ];
        System.assertEquals(responses[0].chunksIndexed, chunks.size());
    }

    @IsTest
    static void testIndexPolicy_emptyTextInput() {
        BenefitsAdvisorIndexPolicy.Request req = new BenefitsAdvisorIndexPolicy.Request();
        req.text = '';
        req.contentDocumentId = '069000000000000AAA';

        Test.startTest();
        List<BenefitsAdvisorIndexPolicy.Response> responses =
            BenefitsAdvisorIndexPolicy.indexPolicy(
                new List<BenefitsAdvisorIndexPolicy.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(false, responses[0].success);
        System.assertEquals('No text provided for indexing', responses[0].errorMessage);
    }

    // ── BenefitsAdvisorSearchPolicy ──────────────────────────────────────────

    @IsTest
    static void testSearchPolicy_successWithResults() {
        // Create indexed chunks to search against
        List<ContentVersion> chunks = new List<ContentVersion>();
        for (Integer i = 0; i < 3; i++) {
            chunks.add(new ContentVersion(
                Title = 'BenefitsChunk_chunk' + String.valueOf(i).leftPad(3, '0') + '_testplan',
                Description = 'Deductible information chunk ' + i + ': The annual deductible is $500.',
                PathOnClient = 'chunk.txt',
                VersionData = Blob.valueOf('chunk content ' + i)
            ));
        }
        insert chunks;

        BenefitsAdvisorSearchPolicy.Request req = new BenefitsAdvisorSearchPolicy.Request();
        req.query = 'deductible';
        req.maxResults = 5;

        Test.startTest();
        List<BenefitsAdvisorSearchPolicy.Response> responses =
            BenefitsAdvisorSearchPolicy.searchPolicy(
                new List<BenefitsAdvisorSearchPolicy.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertEquals(3, responses[0].resultCount);
        System.assert(responses[0].searchResults.contains('deductible'));
        System.assertNotEquals(null, responses[0].sourceDocuments);
    }

    @IsTest
    static void testSearchPolicy_noResultsFound() {
        // No indexed chunks exist — search returns zero results
        BenefitsAdvisorSearchPolicy.Request req = new BenefitsAdvisorSearchPolicy.Request();
        req.query = 'nonexistent policy term';

        Test.startTest();
        List<BenefitsAdvisorSearchPolicy.Response> responses =
            BenefitsAdvisorSearchPolicy.searchPolicy(
                new List<BenefitsAdvisorSearchPolicy.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertEquals(0, responses[0].resultCount);
    }

    @IsTest
    static void testSearchPolicy_withPolicyNumberFilter() {
        // Create chunks scoped to a specific policy number
        List<ContentVersion> chunks = new List<ContentVersion>();
        chunks.add(new ContentVersion(
            Title = 'BenefitsChunk_POL-555_chunk000_myplan',
            Description = 'Coverage details for POL-555: full dental included.',
            PathOnClient = 'chunk.txt',
            VersionData = Blob.valueOf('POL-555 chunk')
        ));
        chunks.add(new ContentVersion(
            Title = 'BenefitsChunk_POL-999_chunk000_otherplan',
            Description = 'Coverage details for POL-999: no dental.',
            PathOnClient = 'chunk.txt',
            VersionData = Blob.valueOf('POL-999 chunk')
        ));
        insert chunks;

        BenefitsAdvisorSearchPolicy.Request req = new BenefitsAdvisorSearchPolicy.Request();
        req.query = 'dental';
        req.policyNumber = 'POL-555';

        Test.startTest();
        List<BenefitsAdvisorSearchPolicy.Response> responses =
            BenefitsAdvisorSearchPolicy.searchPolicy(
                new List<BenefitsAdvisorSearchPolicy.Request>{ req }
            );
        Test.stopTest();

        System.assertEquals(true, responses[0].success);
        System.assertEquals(1, responses[0].resultCount);
        System.assert(responses[0].searchResults.contains('POL-555'));
    }
}
