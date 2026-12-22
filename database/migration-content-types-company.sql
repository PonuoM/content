-- Migration: scope content_types per company + track creator
-- content_type ที่ company_id เป็น NULL = ใช้ร่วมกันได้ทุกบริษัท (global)
-- content_type ที่ company_id มีค่า = เฉพาะบริษัทนั้นเท่านั้น
-- created_by = audit เฉย ๆ (ใครสร้าง) ไม่ใช้กรองการมองเห็น

ALTER TABLE content_types
  ADD COLUMN company_id INT DEFAULT NULL AFTER name,
  ADD COLUMN created_by INT DEFAULT NULL AFTER company_id,
  ADD CONSTRAINT fk_content_types_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_content_types_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

-- Backfill: ผูก 3 รายการเฉพาะอาหารเสริมให้เป็นของ พรีม่าเวล (company_id = 4)
-- หมายเหตุ: ใช้ id ตรง ๆ (production: 29,30,31 = แอดอาหารเสริม/สาระอาหารเสริม/สคริปต์อาหารเสริม)
-- เพราะ mysql.exe client บน Windows ส่ง WHERE name IN ('ข้อความไทย', ...) ผ่าน stdin/CLI แล้ว match ไม่ติด
-- (เจอปัญหานี้ตอน migrate จริงบน production — ใช้ id แทนจะชัวร์กว่า)
UPDATE content_types SET company_id = 4 WHERE id IN (29, 30, 31);

-- ที่เหลือปล่อย company_id = NULL (global) ตามค่า default อยู่แล้ว ไม่ต้องทำอะไรเพิ่ม
