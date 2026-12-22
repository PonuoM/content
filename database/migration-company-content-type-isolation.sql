-- Migration: let a company opt OUT of the shared/global content_types list entirely
-- content_types_isolated = 0 (default) -> behaves as before: sees global (company_id IS NULL) + its own
-- content_types_isolated = 1           -> sees ONLY its own company-specific content_types, no global fallback

ALTER TABLE companies
  ADD COLUMN content_types_isolated TINYINT(1) NOT NULL DEFAULT 0 AFTER uses_plant_field;

-- พรีม่าเวล (id 4) wants its own independent list, built up manually over time
UPDATE companies SET content_types_isolated = 1 WHERE id = 4;
