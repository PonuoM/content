-- Migration: per-company flag to control whether "plant" (พืช) concept applies
-- uses_plant_field = 1 -> show พืชหลัก / จัดการพืช UI (agriculture-style companies)
-- uses_plant_field = 0 -> hide it (non-agriculture companies)

ALTER TABLE companies
  ADD COLUMN uses_plant_field TINYINT(1) NOT NULL DEFAULT 1 AFTER name;

-- Backfill: non-agriculture companies don't use the plant concept
-- id 4 = พรีม่าเวล (อาหารเสริม), id 5 = Finishing Floor (กระเบื้องยาง)
UPDATE companies SET uses_plant_field = 0 WHERE id IN (4, 5);
