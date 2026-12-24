-- Extra companies a non-admin user may switch to, on top of their own (users.company_id).
-- No row = sees only their own company, exactly as before. Admins see every company regardless.
CREATE TABLE IF NOT EXISTS user_companies (
  user_id INT NOT NULL,
  company_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, company_id),
  KEY idx_user_companies_company (company_id),
  CONSTRAINT fk_user_companies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_user_companies_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
