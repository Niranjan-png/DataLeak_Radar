import { assessFindingRisk } from '../risk/scorer.js';
import { isLikelyFalsePositive } from './false-positive.js';
import { computeFindingFingerprint } from './fingerprint.js';
import { buildRedactedEvidence } from './redactor.js';
import { createDefaultDetectorRegistry } from './registry.js';

/**
 * Executes the full detection pipeline over normalized document segments:
 * Rule execution -> Candidate validation -> False-positive reduction ->
 * Deduplication -> Risk assessment -> Full-line Redaction.
 *
 * Raw sensitive values are NEVER returned in finding payloads.
 */
export function runDetectionPipeline({
  segments,
  organizationId,
  sourceName,
  sourceType = 'DOCUMENT',
  filePath,
  registry = createDefaultDetectorRegistry(),
  hmacKey,
}) {
  const detectors = registry.getEnabled();
  const dedupedByFingerprint = new Map();

  for (const segment of segments) {
    const matchedValuesOnLine = new Set();
    const validLineHits = [];

    for (const detector of detectors) {
      const candidates = detector.detect(segment, { matchedValues: matchedValuesOnLine });

      for (const candidate of candidates) {
        const rawMatch = candidate.rawMatch;
        if (!rawMatch) continue;

        if (
          isLikelyFalsePositive({
            candidate: rawMatch,
            lineText: segment.text,
            category: detector.category,
            ruleId: detector.id,
          })
        ) {
          continue;
        }

        matchedValuesOnLine.add(rawMatch);
        validLineHits.push({ detector, candidate, rawMatch });
      }
    }

    const allLineMatches = validLineHits.map((hit) => ({
      rawMatch: hit.rawMatch,
      category: hit.detector.category,
      ruleId: hit.detector.id,
    }));

    for (const { detector, candidate, rawMatch } of validLineHits) {
      const fingerprint = computeFindingFingerprint({
        organizationId,
        ruleId: detector.id,
        rawValue: rawMatch,
        ...(hmacKey ? { hmacKey } : {}),
      });

      if (dedupedByFingerprint.has(fingerprint)) {
        const existing = dedupedByFingerprint.get(fingerprint);
        existing.occurrenceIncrement += 1;
        continue;
      }

      const confidence = candidate.confidence ?? 80;
      const risk = assessFindingRisk({
        severity: detector.severity,
        category: detector.category,
        confidence,
        lineText: segment.text,
        sourceType,
        sourceName,
      });

      const redactedEvidence = buildRedactedEvidence({
        rawMatch,
        lineText: segment.text,
        category: detector.category,
        ruleId: detector.id,
        allLineMatches,
      });

      dedupedByFingerprint.set(fingerprint, {
        ruleId: detector.id,
        ruleName: detector.name,
        category: detector.category,
        severity: detector.severity,
        confidence,
        riskScore: risk.riskScore,
        riskBreakdown: risk.riskBreakdown,
        exposureClassification: risk.exposureClassification,
        fingerprint,
        filePath: filePath || sourceName,
        lineNumber: segment.lineNumber ?? null,
        location: segment.location ?? null,
        redactedEvidence,
        detectionExplanation: candidate.explanation ?? detector.description,
        remediationSuggestion: detector.remediation,
        occurrenceIncrement: 1,
      });
    }
  }

  return Array.from(dedupedByFingerprint.values());
}
