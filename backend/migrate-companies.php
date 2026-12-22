<?php
require_once __DIR__ . '/config.php';

try {
    $db = getDB();
    
    // Create companies table
    $db->exec("CREATE TABLE IF NOT EXISTS companies (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(200) NOT NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;");

    // Insert default company
    $db->exec("INSERT IGNORE INTO companies (id, name) VALUES (1, 'Prima49')");

    // Helper to add column safely
    function addCol($db, $table, $col, $def) {
        $exists = $db->query("SHOW COLUMNS FROM `$table` LIKE '$col'")->rowCount() > 0;
        if (!$exists) {
            $db->exec("ALTER TABLE `$table` ADD COLUMN `$col` $def");
            if ($table !== 'users') { // Initialize existing data to company 1
                $db->exec("UPDATE `$table` SET `$col` = 1 WHERE `$col` IS NULL");
            }
        }
    }

    addCol($db, 'users', 'company_id', 'INT DEFAULT NULL AFTER role');
    addCol($db, 'contents', 'company_id', 'INT DEFAULT 1 AFTER creator_id');
    addCol($db, 'pages', 'company_id', 'INT DEFAULT 1 AFTER platform');
    addCol($db, 'plants', 'company_id', 'INT DEFAULT 1 AFTER name');
    addCol($db, 'products', 'company_id', 'INT DEFAULT 1 AFTER name');

    // Admin should be able to see all companies or has company_id = NULL
    
    echo "Migration Success!";
} catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
