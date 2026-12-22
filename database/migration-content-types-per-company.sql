-- Migration: ประเภทคอนเทนต์ แยกบริษัทใครบริษัทมัน 100% (เลิกใช้รายการกลาง company_id IS NULL)
-- รันบน production แล้ว 2026-11-10 (ผ่าน PHP PDO)
--
-- ขั้นตอน:
--   0) backup ตารางเดิม -> content_types_bak_20261110
--   1) เปลี่ยน UNIQUE(name) -> UNIQUE(company_id, name)  (ไม่งั้นสองบริษัทจะใช้ชื่อเดียวกันไม่ได้)
--   2) แต่ละบริษัทได้ประเภทเป็นของตัวเอง = ประเภทที่ผลงานของบริษัทนั้นใช้อยู่จริง
--      (ไม่ copy รายการกลางทั้งหมดให้ทุกบริษัท เพราะจะพาของบริษัทอื่น/ขยะมาปนอีก)
--   3) ปิดรายการกลางเดิม (is_active = 0) — เก็บไว้เป็นประวัติ ไม่ลบทิ้ง

-- 0) backup
CREATE TABLE content_types_bak_20261110 AS SELECT * FROM content_types;

-- 1) unique per company
ALTER TABLE content_types DROP INDEX name;
ALTER TABLE content_types ADD UNIQUE KEY uniq_company_name (company_id, name);

-- 2) every type name a company's clips use becomes that company's own type
INSERT INTO content_types (name, company_id, is_active)
SELECT DISTINCT c.content_type, c.company_id, 1
FROM contents c
WHERE c.company_id IS NOT NULL
  AND c.content_type IS NOT NULL AND c.content_type <> ''
  AND NOT EXISTS (
      SELECT 1 FROM content_types x WHERE x.company_id = c.company_id AND x.name = c.content_type
  );

-- 3) retire the global list
UPDATE content_types SET is_active = 0 WHERE company_id IS NULL;

-- ตรวจผล
SELECT company_id, COUNT(*) AS types FROM content_types WHERE is_active = 1 GROUP BY company_id;
