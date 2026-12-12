import { describe, expect, it } from 'vitest';
import { runDetectionPipeline } from '../detection/pipeline.js';

const TEST_HMAC_KEY = 'unit-test-hmac-key-at-least-32-characters-long';

describe('@dataleak/worker detection engine & risk scoring', () => {
  it('detects synthetic credentials, PII, financial cards/IBAN, and confidential indicators with redaction', () => {
    const fakeAws = ['AKIA', 'IOSFODNN7', 'EXAMPLE'].join('');
    const fakeGithub = ['ghp', 'FakeSyntheticToken1234567890abcd'].join('_');
    const fakeDbUri = [
      'postgres://',
      'svc_app:',
      'FakePass9876',
      '@prod-db.internal:5432/orders',
    ].join('');
    const fakeCard = '4532015112830366'; // Luhn-valid synthetic test PAN
    const fakeIban = 'DE89370400440532013000'; // Mod-97 valid test IBAN
    const fakeSsn = '123-45-6789';
    const fakeEmail = 'alice.hart@acme-security.internal';

    const segments = [
      { location: 'line:1', lineNumber: 1, text: `AWS_ACCESS_KEY_ID=${fakeAws}` },
      { location: 'line:2', lineNumber: 2, text: `GITHUB_TOKEN=${fakeGithub}` },
      { location: 'line:3', lineNumber: 3, text: `DATABASE_URL=${fakeDbUri}` },
      { location: 'line:4', lineNumber: 4, text: `billing_card=${fakeCard}` },
      { location: 'line:5', lineNumber: 5, text: `treasury_iban=${fakeIban}` },
      { location: 'line:6', lineNumber: 6, text: `employee ssn=${fakeSsn} email=${fakeEmail}` },
      { location: 'line:7', lineNumber: 7, text: 'INTERNAL USE ONLY - Q4 Board Memo' },
    ];

    const findings = runDetectionPipeline({
      segments,
      organizationId: '507f1f77bcf86cd799439011',
      sourceName: 'prod-config.txt',
      sourceType: 'DOCUMENT',
      filePath: 'prod-config.txt',
      hmacKey: TEST_HMAC_KEY,
    });

    const ruleIds = findings.map((f) => f.ruleId);
    expect(ruleIds).toEqual(
      expect.arrayContaining([
        'CRED-AWS-ACCESS-KEY',
        'CRED-GITHUB-TOKEN',
        'CRED-DB-CONNECTION',
        'FIN-PAYMENT-CARD',
        'FIN-IBAN',
        'PII-US-SSN',
        'PII-EMAIL',
        'CONF-CLASSIFICATION-MARKER',
      ]),
    );

    // Raw secrets must NEVER appear in redactedEvidence
    const serialized = JSON.stringify(findings);
    expect(serialized).not.toContain(fakeAws);
    expect(serialized).not.toContain(fakeGithub);
    expect(serialized).not.toContain('FakePass9876');
    expect(serialized).not.toContain(fakeCard);
    expect(serialized).not.toContain(fakeIban);
    expect(serialized).not.toContain(fakeSsn);

    // Explainable risk breakdown & conservative classification
    for (const f of findings) {
      expect(f.riskScore).toBeGreaterThanOrEqual(0);
      expect(f.riskScore).toBeLessThanOrEqual(100);
      expect(f.riskBreakdown.rationale.length).toBeGreaterThanOrEqual(3);
      expect(['DETECTED', 'POTENTIALLY_EXPOSED']).toContain(f.exposureClassification);
      expect(f.fingerprint).toHaveLength(64);
    }
  });

  it('suppresses placeholders, invalid checksums, invalid SSNs, and low-entropy false positives', () => {
    const negativeSegments = [
      { location: 'line:1', lineNumber: 1, text: 'API_KEY=${YOUR_API_KEY}' },
      { location: 'line:2', lineNumber: 2, text: 'password=changeme123' },
      { location: 'line:3', lineNumber: 3, text: 'secret_key=xxxxxxxxxxxxxxxxxxxx' },
      { location: 'line:4', lineNumber: 4, text: 'card=4532015112830367' }, // Fails Luhn
      { location: 'line:5', lineNumber: 5, text: 'iban=DE00370400440532013000' }, // Fails mod-97
      { location: 'line:6', lineNumber: 6, text: 'ssn=000-12-3456 and 666-11-2222' }, // Invalid SSN
      { location: 'line:7', lineNumber: 7, text: 'contact=noreply@example.com release 2026-12-12' },
    ];

    const findings = runDetectionPipeline({
      segments: negativeSegments,
      organizationId: '507f1f77bcf86cd799439011',
      sourceName: 'docs-template.txt',
      hmacKey: TEST_HMAC_KEY,
    });

    expect(findings).toHaveLength(0);
  });

  it('deduplicates repeated exposures via keyed HMAC fingerprints isolated per organization', () => {
    const fakeAws = ['AKIA', 'IOSFODNN7', 'EXAMPLE'].join('');
    const line = `AWS_ACCESS_KEY_ID=${fakeAws}`;
    const segments = [
      { location: 'line:1', lineNumber: 1, text: line },
      { location: 'line:9', lineNumber: 9, text: line },
    ];

    const org1Findings = runDetectionPipeline({
      segments,
      organizationId: '507f1f77bcf86cd799439011',
      sourceName: 'dup.txt',
      hmacKey: TEST_HMAC_KEY,
    });
    const org2Findings = runDetectionPipeline({
      segments,
      organizationId: '507f1f77bcf86cd799439022',
      sourceName: 'dup.txt',
      hmacKey: TEST_HMAC_KEY,
    });

    expect(org1Findings).toHaveLength(1);
    expect(org1Findings[0].occurrenceIncrement).toBe(2);
    expect(org1Findings[0].fingerprint).not.toBe(org2Findings[0].fingerprint);
  });

  it('achieves high precision and recall on a synthetic labeled evaluation dataset', () => {
    const fakeStripeKey = ['sk', 'live', 'SyntheticTest9876543210abc'].join('_');
    const fakeSlackToken = ['xoxb', '123456789012', '123456789012', 'FakeSlackSecret'].join('-');
    const labeledDataset = [
      { text: `STRIPE_KEY=${fakeStripeKey}`, expectedPositive: true },
      { text: `SLACK_BOT=${fakeSlackToken}`, expectedPositive: true },
      { text: '-----BEGIN RSA PRIVATE KEY-----', expectedPositive: true },
      { text: 'phone: +1-415-555-0199', expectedPositive: true },
      { text: 'card_pan=5425233430109903', expectedPositive: true }, // Luhn valid
      { text: 'STRICTLY CONFIDENTIAL M&A Draft', expectedPositive: true },
      { text: 'STRIPE_KEY=placeholder_your_api_key', expectedPositive: false },
      { text: 'password=111111111111', expectedPositive: false },
      { text: 'card_pan=5425233430109904', expectedPositive: false }, // Luhn invalid
      { text: 'version=2026.12.12-build.4410', expectedPositive: false },
      { text: 'sender=noreply@example.com', expectedPositive: false },
      { text: 'normal application startup log completed in 12ms', expectedPositive: false },
    ];

    let tp = 0;
    let fp = 0;
    let fn = 0;

    for (let i = 0; i < labeledDataset.length; i += 1) {
      const sample = labeledDataset[i];
      const detected = runDetectionPipeline({
        segments: [{ location: `sample:${i}`, lineNumber: i + 1, text: sample.text }],
        organizationId: '507f1f77bcf86cd799439011',
        sourceName: 'eval.txt',
        hmacKey: TEST_HMAC_KEY,
      });

      const predictedPositive = detected.length > 0;
      if (predictedPositive && sample.expectedPositive) tp += 1;
      if (predictedPositive && !sample.expectedPositive) fp += 1;
      if (!predictedPositive && sample.expectedPositive) fn += 1;
    }

    const precision = tp / (tp + fp);
    const recall = tp / (tp + fn);

    expect(precision).toBe(1);
    expect(recall).toBe(1);
  });
});
