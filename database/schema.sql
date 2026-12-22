-- Content Performance & Testing Tracking System
-- Database Schema

CREATE DATABASE IF NOT EXISTS content_tracking
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE content_tracking;

-- ============================================================
-- Users
-- ============================================================
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(200) NOT NULL,
  email VARCHAR(200) DEFAULT NULL,
  role ENUM('creator', 'tester', 'admin') NOT NULL DEFAULT 'creator',
  avatar VARCHAR(500) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- Master Data
-- ============================================================
CREATE TABLE plants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  plant_id INT NOT NULL,
  name VARCHAR(200) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE pages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  platform VARCHAR(100) DEFAULT NULL,
  url VARCHAR(500) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- Content (ผลงานคอนเทนต์)
-- ============================================================
CREATE TABLE contents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  creator_id INT NOT NULL,
  work_type ENUM('image', 'video') NOT NULL,
  content_type VARCHAR(100) NOT NULL COMMENT 'e.g. คลิปขาย, ให้ความรู้, โปรโมชั่น',
  plant_id INT DEFAULT NULL,
  product_id INT DEFAULT NULL,
  auto_name VARCHAR(500) NOT NULL COMMENT 'Generated: work_type + content_type + plant + product',
  file_path VARCHAR(500) NOT NULL,
  file_type VARCHAR(50) NOT NULL,
  file_size BIGINT DEFAULT 0,
  thumbnail_path VARCHAR(500) DEFAULT NULL,
  view_count INT NOT NULL DEFAULT 0,
  status ENUM('available', 'testing', 'completed') NOT NULL DEFAULT 'available',
  ai_score TINYINT DEFAULT NULL COMMENT 'AI rating 1-5',
  ai_insight TEXT DEFAULT NULL COMMENT 'AI analysis summary',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (creator_id) REFERENCES users(id),
  FOREIGN KEY (plant_id) REFERENCES plants(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB;

-- ============================================================
-- Tests (การทดสอบ)
-- ============================================================
CREATE TABLE tests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  content_id INT NOT NULL,
  tester_id INT NOT NULL,
  page_id INT NOT NULL,
  test_days INT NOT NULL COMMENT 'จำนวนวันทดสอบ',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL COMMENT 'คำนวณอัตโนมัติ: start_date + test_days',
  status ENUM('active', 'completed', 'stopped') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (content_id) REFERENCES contents(id),
  FOREIGN KEY (tester_id) REFERENCES users(id),
  FOREIGN KEY (page_id) REFERENCES pages(id)
) ENGINE=InnoDB;

-- ============================================================
-- Test Results (ผลลัพธ์การทดสอบ)
-- ============================================================
CREATE TABLE test_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  test_id INT NOT NULL UNIQUE,
  ad_spend DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'งบประมาณที่ใช้ไป',
  impressions INT NOT NULL DEFAULT 0 COMMENT 'ยอดการมองเห็น',
  leads INT NOT NULL DEFAULT 0 COMMENT 'จำนวนการทัก/ส่งข้อความ',
  orders INT NOT NULL DEFAULT 0 COMMENT 'จำนวนออเดอร์',
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'ยอดขาย',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- Goal Tracking (เป้าหมายพนักงาน)
-- ============================================================
CREATE TABLE goal_topics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  company_id INT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_active (is_active),
  INDEX idx_company (company_id)
) ENGINE=InnoDB;

CREATE TABLE employee_goals (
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
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (topic_id) REFERENCES goal_topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- Seed Data
-- ============================================================
INSERT INTO users (username, password_hash, display_name, role) VALUES
  ('admin', '$2y$10$placeholder_hash_for_admin', 'ผู้ดูแลระบบ', 'admin'),
  ('creator1', '$2y$10$placeholder_hash_for_creator', 'ผู้สร้าง 1', 'creator'),
  ('tester1', '$2y$10$placeholder_hash_for_tester', 'ผู้ทดสอบ 1', 'tester');

INSERT INTO plants (name) VALUES
  ('ข้าว'), ('อ้อย'), ('มันสำปะหลัง'), ('ข้าวโพด'), ('ยางพารา'), ('ปาล์มน้ำมัน');

INSERT INTO pages (name, platform) VALUES
  ('เพจหลัก - Facebook', 'Facebook'),
  ('เพจโปรโมชั่น - Facebook', 'Facebook'),
  ('TikTok Official', 'TikTok'),
  ('YouTube Channel', 'YouTube');
