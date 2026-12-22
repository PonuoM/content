<?php
/**
 * Google Drive Setup — Creates the root folder and tests connectivity
 * Run once: http://localhost/content/api/setup-drive.php
 */
header('Content-Type: text/html; charset=utf-8');
require_once __DIR__ . '/lib/GoogleDriveHelper.php';

echo "<h2>Content Tracker — Google Drive Setup</h2>";
echo "<pre>";

try {
    $credPath = __DIR__ . '/credentials/service-account.json';
    
    if (!file_exists($credPath)) {
        echo "❌ Credentials file not found at: $credPath\n";
        exit;
    }
    echo "✅ Credentials file found\n";

    $creds = json_decode(file_get_contents($credPath), true);
    echo "✅ Service Account: {$creds['client_email']}\n";

    $drive = new GoogleDriveHelper($credPath);
    
    // Create root folder
    $folderId = $drive->createFolder('Content Tracker — Uploads');
    echo "✅ Root folder created — ID: $folderId\n";

    // Create subfolders
    $imagesFolderId = $drive->createFolder('Images', $folderId);
    echo "✅ Images subfolder — ID: $imagesFolderId\n";

    $videosFolderId = $drive->createFolder('Videos', $folderId);
    echo "✅ Videos subfolder — ID: $videosFolderId\n";

    echo "\n🎉 Google Drive setup complete!\n\n";
    echo "📋 Copy these values to your api/config.php:\n\n";
    echo "define('GDRIVE_FOLDER_ID', '$folderId');\n";
    echo "define('GDRIVE_IMAGES_FOLDER', '$imagesFolderId');\n";
    echo "define('GDRIVE_VIDEOS_FOLDER', '$videosFolderId');\n";
    echo "\n📁 Root folder: https://drive.google.com/drive/folders/$folderId\n";

    // Auto-save to a config file for the app
    $driveConfig = [
        'root_folder_id'   => $folderId,
        'images_folder_id' => $imagesFolderId,
        'videos_folder_id' => $videosFolderId,
        'created_at'       => date('Y-m-d H:i:s'),
    ];
    file_put_contents(__DIR__ . '/credentials/drive-config.json', json_encode($driveConfig, JSON_PRETTY_PRINT));
    echo "\n✅ Config auto-saved to api/credentials/drive-config.json\n";

} catch (Exception $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}

echo "</pre>";
