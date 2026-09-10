-- Add per-second token billing for voice and video calls.
ALTER TYPE "UsageUnit" ADD VALUE IF NOT EXISTS 'second';

-- Prevent ambiguous billing rules for the same feature and usage unit.
CREATE UNIQUE INDEX "master_token_config_feature_name_usage_unit_key"
  ON "master_token_config"("feature_name", "usage_unit");
