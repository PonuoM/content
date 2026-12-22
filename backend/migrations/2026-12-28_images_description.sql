-- 1) Free-text description per work (separate from tags), searchable.
ALTER TABLE contents ADD COLUMN description TEXT NULL DEFAULT NULL AFTER tags;

-- 2) Extra images of one work. The main (first) image stays on contents; the rest live here.
CREATE TABLE IF NOT EXISTS content_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    content_id INT NOT NULL,
    position INT NOT NULL DEFAULT 0,
    drive_file_id VARCHAR(200) NULL DEFAULT NULL,
    file_path VARCHAR(500) NULL DEFAULT NULL,
    file_type VARCHAR(50) NULL DEFAULT NULL,
    file_size BIGINT NULL DEFAULT 0,
    merged_from INT NULL DEFAULT NULL COMMENT 'old content id when merged from a separate work',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY idx_ci_content (content_id, position),
    CONSTRAINT fk_ci_content FOREIGN KEY (content_id) REFERENCES contents (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
