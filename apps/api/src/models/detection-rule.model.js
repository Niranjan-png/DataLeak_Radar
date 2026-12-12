import { FINDING_CATEGORIES, SEVERITY_LEVELS } from '@dataleak/shared';
import mongoose, { Schema } from 'mongoose';

const detectionRuleSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    ruleId: { type: String, required: true, maxlength: 80 },
    name: { type: String, required: true, maxlength: 160 },
    category: { type: String, enum: FINDING_CATEGORIES, required: true },
    severity: { type: String, enum: SEVERITY_LEVELS, required: true },
    enabled: { type: Boolean, default: true },
    description: { type: String, required: true, maxlength: 1000 },
    remediation: { type: String, required: true, maxlength: 1500 },
  },
  { timestamps: true, versionKey: false },
);

detectionRuleSchema.index({ organizationId: 1, ruleId: 1 }, { unique: true });

export const DetectionRuleModel =
  mongoose.models.DetectionRule ?? mongoose.model('DetectionRule', detectionRuleSchema);
