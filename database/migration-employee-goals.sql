-- ============================================================
-- Migration: Employee Goal Tracking
-- ============================================================
-- หัวข้อเป้าหมาย (admin ตั้งชื่อเอง เช่น "แผนการอัพโหลดตามเป้า")
CREATE TABLE IF NOT EXISTS goal_topics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  company_id INT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_active (is_active),
  INDEX idx_company (company_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- เป้าหมายรายเดือนต่อพนักงาน × หัวข้อ
CREATE TABLE IF NOT EXISTS employee_goals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  topic_id INT NOT NULL,
  year SMALLINT NOT NULL,
  month TINYINT NOT NULL,
  target_image INT NOT NULL DEFAULT 0,
  target_video INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_topic_month (user_id, topic_id, year, month),
  INDEX idx_user_month (user_id, year, month),
  INDEX idx_topic_month (topic_id, year, month),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (topic_id) REFERENCES goal_topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
