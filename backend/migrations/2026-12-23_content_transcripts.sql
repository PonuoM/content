-- Speech-to-text of each video, for "search by what is said in the clip".
-- Filled by the transcription worker (Typhoon ASR) through backend/content/transcripts.php.
CREATE TABLE IF NOT EXISTS content_transcripts (
  content_id    INT NOT NULL PRIMARY KEY,
  status        ENUM('pending','processing','done','no_speech','failed') NOT NULL DEFAULT 'pending',
  text          MEDIUMTEXT NULL,                 -- whole transcript, used for LIKE search
  segments      MEDIUMTEXT NULL,                 -- JSON [{start,end,text}] (chunk-level, <=30 s)
  model         VARCHAR(100) NULL,
  audio_seconds DECIMAL(9,2) NULL,               -- clip length as measured by the ASR
  attempts      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  error         VARCHAR(500) NULL,
  claimed_at    DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
