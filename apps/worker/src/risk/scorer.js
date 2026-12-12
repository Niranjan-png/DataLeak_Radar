const SEVERITY_WEIGHTS = {
  CRITICAL: 40,
  HIGH: 30,
  MEDIUM: 20,
  LOW: 10,
};

const CATEGORY_IMPACT_WEIGHTS = {
  CREDENTIALS: 15,
  FINANCIAL: 14,
  PII: 11,
  CONFIDENTIAL: 8,
};

/**
 * Computes an explainable 0-100 risk score and initial exposure classification.
 * Keeps severity, confidence, and riskScore as independent values.
 */
export function assessFindingRisk({
  severity,
  category,
  confidence,
  lineText = '',
  sourceType = 'DOCUMENT',
  sourceName = '',
}) {
  const severityScore = SEVERITY_WEIGHTS[severity] ?? 10;
  const impactScore = CATEGORY_IMPACT_WEIGHTS[category] ?? 8;
  const confidenceScore = Math.round((Math.min(100, Math.max(0, confidence)) / 100) * 25);

  const combinedContext = `${sourceName} ${lineText}`.toLowerCase();
  const isProdOrLive = /\b(?:prod|production|live|master|main|public)\b/.test(combinedContext);
  const isStagingOrDev = /\b(?:dev|staging|local|sandbox)\b/.test(combinedContext);

  let exposureContextScore = sourceType === 'GITHUB' ? 14 : 8;
  const rationale = [
    `Severity ${severity} contributes ${severityScore}/40 points.`,
    `Category ${category} potential impact contributes ${impactScore}/15 points.`,
    `Detection confidence (${confidence}%) contributes ${confidenceScore}/25 points.`,
  ];

  if (isProdOrLive) {
    exposureContextScore = Math.min(20, exposureContextScore + 6);
    rationale.push('Production/live context indicator increases exposure context score.');
  } else if (isStagingOrDev) {
    exposureContextScore = Math.max(4, exposureContextScore - 2);
    rationale.push('Non-production/staging context slightly reduces exposure context weight.');
  } else {
    rationale.push(
      `Source type (${sourceType}) sets baseline exposure context to ${exposureContextScore}/20.`,
    );
  }

  const riskScore = Math.min(
    100,
    severityScore + exposureContextScore + confidenceScore + impactScore,
  );

  // Never classify every detection as a confirmed incident or breach.
  const exposureClassification =
    sourceType === 'GITHUB' || exposureContextScore >= 14 ? 'POTENTIALLY_EXPOSED' : 'DETECTED';

  return {
    riskScore,
    exposureClassification,
    riskBreakdown: {
      severityScore,
      exposureContextScore,
      confidenceScore,
      impactScore,
      rationale,
    },
  };
}
