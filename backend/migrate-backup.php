<?php
require_once __DIR__ . '/config.php';
$db = getDB();

echo "Running migration...\n";

try {
    $db->exec("ALTER TABLE contents ADD COLUMN backup_status ENUM('pending','synced','failed') DEFAULT 'pending'");
    echo "Added backup_status column\n";
} catch (PDOException $e) {
    if (strpos($e->getMessage(), 'Duplicate column') !== false) {
        echo "backup_status already exists\n";
    } else {
        echo "Error: " . $e->getMessage() . "\n";
    }
}

try {
    $db->exec("ALTER TABLE contents ADD COLUMN backup_drive_id VARCHAR(100) DEFAULT NULL");
    echo "Added backup_drive_id column\n";
} catch (PDOException $e) {
    if (strpos($e->getMessage(), 'Duplicate column') !== false) {
        echo "backup_drive_id already exists\n";
    } else {
        echo "Error: " . $e->getMessage() . "\n";
    }
}

// Mark existing Drive-backed files as 'synced'
$updated = $db->exec("UPDATE contents SET backup_status = 'synced' WHERE drive_file_id IS NOT NULL AND backup_status = 'pending'");
echo "Marked $updated existing Drive files as synced\n";

echo "Migration complete!\n";
