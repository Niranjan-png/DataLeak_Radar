import { confidentialDetectors } from './detectors/confidential.detector.js';
import { credentialDetectors } from './detectors/credentials.detector.js';
import { financialDetectors } from './detectors/financial.detector.js';
import { piiDetectors } from './detectors/pii.detector.js';

export class DetectorRegistry {
  constructor() {
    this.detectors = new Map();
  }

  register(detector) {
    if (!detector?.id || typeof detector.detect !== 'function') {
      throw new Error('Detector must provide an id and detect() function');
    }
    this.detectors.set(detector.id, { enabled: true, ...detector });
  }

  registerMany(detectors) {
    for (const detector of detectors) {
      this.register(detector);
    }
  }

  getEnabled() {
    return Array.from(this.detectors.values()).filter((d) => d.enabled);
  }

  listMetadata() {
    return Array.from(this.detectors.values()).map((d) => ({
      ruleId: d.id,
      name: d.name,
      category: d.category,
      severity: d.severity,
      enabled: d.enabled,
      description: d.description,
      remediation: d.remediation,
    }));
  }
}

export function createDefaultDetectorRegistry() {
  const registry = new DetectorRegistry();
  registry.registerMany([
    ...credentialDetectors,
    ...piiDetectors,
    ...financialDetectors,
    ...confidentialDetectors,
  ]);
  return registry;
}
