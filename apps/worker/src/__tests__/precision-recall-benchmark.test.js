import { describe, expect, it } from 'vitest';
import { runDetectionPipeline } from '../detection/pipeline.js';

const BENCHMARK_HMAC_KEY = 'benchmark-hmac-key-minimum-32-characters-long-5678';

describe('Phase 8 Benchmark: Synthetic Labeled Dataset Precision & Recall', () => {
  it('measures precision, recall, F1, and zero secret leakage across 28 labeled samples', () => {
    const awsKey = ['AKIA', 'W7X9K2M4', 'P8Q3R5T1'].join('');
    const ghToken = ['ghp', 'BenchmarkToken9876543210XyZ12'].join('_');
    const stripeKey = ['sk', 'live', 'BenchmarkKey5544332211AbCd'].join('_');
    const slackToken = ['xoxb', '554433221100', '998877665544', 'BenchSecret99'].join('-');
    const googleKey = ['AIza', 'SyBenchMarkFakeKey12345678901234567'].join('');
    const dbUri = ['mongodb+srv://', 'app_svc:', 'BenchPass#981', '@cluster.internal/prod'].join(
      '',
    );
    const jwtBearer = [
      'Bearer ',
      'eyJhbGciOiJIUzI1NiJ9',
      '.eyJzdWIiOiJiZW5jaCJ9',
      '.SignatureBenchMarkValue123',
    ].join('');

    const labeledDataset = [
      // Positives (14): Credentials (8), PII (3), Financial (2), Confidential (1)
      { id: 'POS-AWS', text: `AWS_ACCESS_KEY_ID=${awsKey}`, expected: true, secret: awsKey },
      { id: 'POS-GH', text: `GITHUB_TOKEN=${ghToken}`, expected: true, secret: ghToken },
      { id: 'POS-STRIPE', text: `STRIPE_SECRET=${stripeKey}`, expected: true, secret: stripeKey },
      { id: 'POS-SLACK', text: `SLACK_TOKEN=${slackToken}`, expected: true, secret: slackToken },
      { id: 'POS-GCP', text: `GOOGLE_API_KEY=${googleKey}`, expected: true, secret: googleKey },
      { id: 'POS-DB', text: `MONGODB_URI=${dbUri}`, expected: true, secret: 'BenchPass#981' },
      {
        id: 'POS-JWT',
        text: `Authorization: ${jwtBearer}`,
        expected: true,
        secret: 'SignatureBenchMarkValue123',
      },
      { id: 'POS-PEM', text: '-----BEGIN OPENSSH PRIVATE KEY-----', expected: true, secret: null },
      {
        id: 'POS-EMAIL',
        text: 'payroll_contact=maria.chen@meridian-fintech.internal',
        expected: true,
        secret: null,
      },
      {
        id: 'POS-PHONE',
        text: 'executive mobile: +1-415-890-3344',
        expected: true,
        secret: null,
      },
      { id: 'POS-SSN', text: 'tax_identifier=412-55-8891', expected: true, secret: '412-55-8891' },
      {
        id: 'POS-CARD',
        text: 'corporate_card=4532015112830366',
        expected: true,
        secret: '4532015112830366',
      },
      {
        id: 'POS-IBAN',
        text: 'settlement_iban=DE89370400440532013000',
        expected: true,
        secret: 'DE89370400440532013000',
      },
      {
        id: 'POS-CONF',
        text: 'INTERNAL USE ONLY — Acquisition Valuation Schedule',
        expected: true,
        secret: null,
      },

      // Negatives (14): Placeholders, invalid checksums, low-entropy, generic emails, normal logs
      { id: 'NEG-TMPL', text: 'STRIPE_KEY=${STRIPE_API_KEY}', expected: false },
      { id: 'NEG-CHANGE', text: 'db_password=changeme_please', expected: false },
      { id: 'NEG-YOUR', text: 'api_key=your_api_key_here', expected: false },
      { id: 'NEG-REPEAT', text: 'secret_key=aaaaaaaaaaaaaaaaaaaa', expected: false },
      { id: 'NEG-X', text: 'access_token=xxxxxxxxxxxxxxxxxxxx', expected: false },
      { id: 'NEG-LUHN', text: 'card_candidate=4532015112830367', expected: false },
      { id: 'NEG-IBAN', text: 'iban_candidate=DE00370400440532013000', expected: false },
      { id: 'NEG-SSN-000', text: 'mock_ssn=000-45-6789', expected: false },
      { id: 'NEG-SSN-666', text: 'mock_ssn=666-12-9999', expected: false },
      { id: 'NEG-NOREPLY', text: 'notifications=noreply@example.com', expected: false },
      { id: 'NEG-TESTEMAIL', text: 'qa_alias=test@test.com', expected: false },
      { id: 'NEG-DATE', text: 'release_tag=2026-12-13-rc1', expected: false },
      {
        id: 'NEG-URL',
        text: 'docs_url=https://docs.meridian.example/getting-started',
        expected: false,
      },
      {
        id: 'NEG-LOG',
        text: 'HTTP GET /api/v1/health completed in 4ms with status 200',
        expected: false,
      },
    ];

    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;

    for (let i = 0; i < labeledDataset.length; i += 1) {
      const sample = labeledDataset[i];
      const findings = runDetectionPipeline({
        segments: [{ location: `benchmark:${i + 1}`, lineNumber: i + 1, text: sample.text }],
        organizationId: '507f1f77bcf86cd799439011',
        sourceName: 'benchmark-suite.txt',
        sourceType: 'DOCUMENT',
        filePath: 'benchmark-suite.txt',
        hmacKey: BENCHMARK_HMAC_KEY,
      });

      const predicted = findings.length > 0;
      if (predicted && sample.expected) tp += 1;
      else if (predicted && !sample.expected) fp += 1;
      else if (!predicted && sample.expected) fn += 1;
      else tn += 1;

      if (sample.secret) {
        const serialized = JSON.stringify(findings);
        expect(serialized).not.toContain(sample.secret);
      }
    }

    const precision = tp / (tp + fp);
    const recall = tp / (tp + fn);
    const f1 = (2 * precision * recall) / (precision + recall);

    expect(tp).toBe(14);
    expect(tn).toBe(14);
    expect(fp).toBe(0);
    expect(fn).toBe(0);
    expect(precision).toBe(1);
    expect(recall).toBe(1);
    expect(f1).toBe(1);
  });
});
