<?php
/**
 * Migration: Add Google Drive columns to contents table
 * Run once: http://localhost/content/api/migrate-drive.php
 */
header('Content-Type: text/html; charset=utf-8');
require_once __DIR__ . '/config.php';

echo "<h2>Migration — Add Google Drive Columns</h2><pre>";

try {
    $db = getDB();
    
    // Check if columns already exist
    $columns = $db->query("SHOW COLUMNS FROM contents")->fetchAll(PDO::FETCH_COLUMN);
    
    if (!in_array('drive_file_id', $columns)) {
        $db->exec("ALTER TABLE contents ADD COLUMN drive_file_id VARCHAR(200) DEFAULT NULL AFTER file_size");
        echo "✅ Added 'drive_file_id' column\n";
    } else {
        echo "ℹ️ 'drive_file_id' already exists\n";
    }
    
    if (!in_array('drive_view_link', $columns)) {
        $db->exec("ALTER TABLE contents ADD COLUMN drive_view_link VARCHAR(500) DEFAULT NULL AFTER drive_file_id");
        echo "✅ Added 'drive_view_link' column\n";
    } else {
        echo "ℹ️ 'drive_view_link' already exists\n";
    }
    
    echo "\n🎉 Migration complete!\n";
} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}

echo "</pre>";
