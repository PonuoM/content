<?php
/**
 * Cron Auto Backup Script
 * Usage 1: CLI -> `php auto-sync.php`
 * Usage 2: Web -> `curl https://content.tracker.prima49.com/backend/cron/auto-sync.php?key=prima49-auto-backup-key`
 */
require_once __DIR__ . '/../config.php';

// Security check: Must run via CLI or provide correct key
$secretKey = 'prima49-auto-backup-key';
$isCli = (php_sapi_name() === 'cli' || defined('STDIN'));
$providedKey = $_GET['key'] ?? '';

if (!$isCli && $providedKey !== $secretKey) {
    http_response_code(403);
    echo "403 Forbidden - Access Denied\n";
    exit;
}

if (!GDRIVE_ENABLED) {
    echo "[" . date('Y-m-d H:i:s') . "] ERROR: Google Drive Service Account credentials NOT FOUND.\n";
    exit;
}

require_once __DIR__ . '/../lib/GoogleDriveHelper.php';

$db = getDB();

// Pull pending/failed uploads to backup. Max limit 10-20 per run to prevent timeout.
$batchSize = 10;
$stmt = $db->prepare("
    SELECT c.*, IFNULL(cmp.name, 'Default') as company_name 
    FROM contents c
    LEFT JOIN companies cmp ON c.company_id = cmp.id
    WHERE c.backup_status IN ('pending','failed') 
    ORDER BY c.created_at ASC LIMIT ?
");
$stmt->execute([$batchSize]);
$pendingFiles = $stmt->fetchAll();

if (empty($pendingFiles)) {
    echo "[" . date('Y-m-d H:i:s') . "] No files pending for backup.\n";
    exit;
}

echo "[" . date('Y-m-d H:i:s') . "] Starting auto-backup for " . count($pendingFiles) . " file(s)...\n";

$driveConfigPath = __DIR__ . '/../credentials/drive-config.json';
$driveConfig = file_exists($driveConfigPath) 
    ? json_decode(file_get_contents($driveConfigPath), true) 
    : [];

$drive = new GoogleDriveHelper(GDRIVE_CREDENTIALS);

// Check or Create Main Backup Folder
$backupFolderId = $driveConfig['backup_folder_id'] ?? null;
if (!$backupFolderId) {
    $backupFolderId = $drive->findFolderByName('ContentTracker_Backup', $driveConfig['root_folder_id'] ?? null);
    if (!$backupFolderId) {
        $backupFolderId = $drive->createFolder('ContentTracker_Backup', $driveConfig['root_folder_id'] ?? null);
    }
    $driveConfig['backup_folder_id'] = $backupFolderId;
    file_put_contents($driveConfigPath, json_encode($driveConfig, JSON_PRETTY_PRINT));
}

$synced = 0;
$errors = 0;
$companyFolderCache = [];

foreach ($pendingFiles as $content) {
    $localPath = UPLOAD_DIR . $content['file_path'];

    if (!file_exists($localPath)) {
        $db->prepare("UPDATE contents SET backup_status = 'failed' WHERE id = ?")->execute([$content['id']]);
        echo "  [SKIP] Local file missing: {$content['file_path']}\n";
        $errors++;
        continue;
    }

    try {
        $companyName = preg_replace('/[^a-zA-Z0-9_\-\x{0E00}-\x{0E7F} ]/u', '', $content['company_name']);
        
        if (!isset($companyFolderCache[$companyName])) {
            $companyFolderId = $drive->findFolderByName($companyName, $backupFolderId);
            if (!$companyFolderId) {
                $companyFolderId = $drive->createFolder($companyName, $backupFolderId);
            }
            $companyFolderCache[$companyName] = $companyFolderId;
        }
        $targetFolderId = $companyFolderCache[$companyName];

        echo "  [SYNCING] {$content['auto_name']} ... ";
        
        $result = $drive->uploadFile(
            $localPath,
            $content['auto_name'] . '.' . pathinfo($content['file_path'], PATHINFO_EXTENSION),
            $content['file_type'],
            $targetFolderId
        );

        $db->prepare("UPDATE contents SET backup_status = 'synced', backup_drive_id = ? WHERE id = ?")
            ->execute([$result['id'], $content['id']]);
        
        echo "OK! (Drive ID: {$result['id']})\n";

        // Optional: Auto Cleanup 
        // If you want it to delete local file immediately after sync, uncomment below:
        // unlink($localPath);

        $synced++;
    } catch (Exception $e) {
        $db->prepare("UPDATE contents SET backup_status = 'failed' WHERE id = ?")->execute([$content['id']]);
        echo "FAILED - " . $e->getMessage() . "\n";
        $errors++;
    }
}

echo "[" . date('Y-m-d H:i:s') . "] Sync Complete. Success: $synced, Failed: $errors.\n";
