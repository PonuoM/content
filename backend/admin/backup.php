<?php
/**
 * Backup API — Admin only
 * GET  ?action=status  — Backup statistics
 * POST ?action=sync    — Sync pending files to Google Drive
 * GET  ?action=export  — Download all files as ZIP
 */
require_once __DIR__ . '/../config.php';

$user = requireRole('admin');
$action = getParam('action', 'status');

switch ($action) {
    case 'status':
        $db = getDB();
        
        $total = $db->query("SELECT COUNT(*) FROM contents")->fetchColumn();
        $synced = $db->query("SELECT COUNT(*) FROM contents WHERE backup_status = 'synced'")->fetchColumn();
        $pending = $db->query("SELECT COUNT(*) FROM contents WHERE backup_status = 'pending'")->fetchColumn();
        $failed = $db->query("SELECT COUNT(*) FROM contents WHERE backup_status = 'failed'")->fetchColumn();
        
        // Total file size
        $totalSize = $db->query("SELECT COALESCE(SUM(file_size), 0) FROM contents")->fetchColumn();
        $syncedSize = $db->query("SELECT COALESCE(SUM(file_size), 0) FROM contents WHERE backup_status = 'synced'")->fetchColumn();
        
        // Last sync time
        $lastSync = $db->query("SELECT MAX(updated_at) FROM contents WHERE backup_status = 'synced'")->fetchColumn();
        
        // Drive configured?
        $driveConfigured = GDRIVE_ENABLED;
        
        jsonSuccess([
            'total_files' => intval($total),
            'synced' => intval($synced),
            'pending' => intval($pending),
            'failed' => intval($failed),
            'total_size' => intval($totalSize),
            'synced_size' => intval($syncedSize),
            'last_sync' => $lastSync,
            'drive_configured' => $driveConfigured,
        ]);
        break;

    case 'sync':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            jsonError('Method not allowed', 405);
        }
        
        $input = getJsonInput();
        $frontendToken = $input['access_token'] ?? null;
        
        if (!GDRIVE_ENABLED && !$frontendToken) {
            jsonError('Google Drive ยังไม่ได้เชื่อมต่อ — กรุณา Login ด้วย Google');
        }
        
        $db = getDB();
        
        // Get pending files (max 10 per sync call)
        $batchSize = intval(getParam('batch', 10));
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
            jsonSuccess(['synced' => 0, 'message' => 'ไม่มีไฟล์ที่ต้อง backup'], 'ข้อมูลครบถ้วนแล้ว');
            break;
        }
        
        require_once __DIR__ . '/../lib/GoogleDriveHelper.php';
        
        // Load drive config
        $driveConfigPath = __DIR__ . '/../credentials/drive-config.json';
        $driveConfig = file_exists($driveConfigPath) 
            ? json_decode(file_get_contents($driveConfigPath), true) 
            : [];
            
        // Init driver
        if ($frontendToken) {
            $drive = new GoogleDriveHelper($frontendToken, null, true);
        } else {
            $drive = new GoogleDriveHelper(GDRIVE_CREDENTIALS);
        }
        
        // Ensure backup folder exists on Drive
        $backupFolderId = $driveConfig['backup_folder_id'] ?? null;
        if (!$backupFolderId) {
            $backupFolderId = $drive->findFolderByName('ContentTracker_Backup', $driveConfig['root_folder_id'] ?? null);
            if (!$backupFolderId) {
                try {
                    $backupFolderId = $drive->createFolder('ContentTracker_Backup', $driveConfig['root_folder_id'] ?? null);
                } catch (Exception $e) {
                    jsonError('ไม่สามารถสร้างโฟลเดอร์ Backup บน Drive: ' . $e->getMessage());
                }
            }
            $driveConfig['backup_folder_id'] = $backupFolderId;
            file_put_contents($driveConfigPath, json_encode($driveConfig, JSON_PRETTY_PRINT));
        }
        
        $synced = 0;
        $errors = [];
        $companyFolderCache = [];

        foreach ($pendingFiles as $content) {
            $localPath = UPLOAD_DIR . $content['file_path'];

            if (!file_exists($localPath)) {
                // File missing locally — mark as failed
                $db->prepare("UPDATE contents SET backup_status = 'failed' WHERE id = ?")->execute([$content['id']]);
                $errors[] = "File missing: {$content['file_path']}";
                continue;
            }

            try {
                // Determine target folder (Company Subfolder)
                $companyName = preg_replace('/[^a-zA-Z0-9_\-\x{0E00}-\x{0E7F} ]/u', '', $content['company_name']);
                
                if (!isset($companyFolderCache[$companyName])) {
                    $companyFolderId = $drive->findFolderByName($companyName, $backupFolderId);
                    if (!$companyFolderId) {
                        $companyFolderId = $drive->createFolder($companyName, $backupFolderId);
                    }
                    $companyFolderCache[$companyName] = $companyFolderId;
                }
                
                $targetFolderId = $companyFolderCache[$companyName];

                $result = $drive->uploadFile(
                    $localPath,
                    $content['auto_name'] . '.' . pathinfo($content['file_path'], PATHINFO_EXTENSION),
                    $content['file_type'],
                    $targetFolderId
                );
                
                // We no longer sync thumbnails to Drive, they stay purely on local server
                $thumbDriveId = null;

                $db->prepare("UPDATE contents SET backup_status = 'synced', backup_drive_id = ? WHERE id = ?")
                    ->execute([$result['id'], $content['id']]);
                
                $synced++;
            } catch (Exception $e) {
                $db->prepare("UPDATE contents SET backup_status = 'failed' WHERE id = ?")->execute([$content['id']]);
                $errors[] = "Failed: {$content['auto_name']} — " . $e->getMessage();
            }
        }
        
        jsonSuccess([
            'synced' => $synced,
            'errors' => $errors,
            'remaining' => count($pendingFiles) - $synced,
        ], "Backup สำเร็จ $synced ไฟล์");
        break;

    case 'cleanup':
        $db = getDB();
        
        // Find all synced files
        $syncedFiles = $db->query("SELECT * FROM contents WHERE backup_status = 'synced'")->fetchAll();
        $cleaned = 0;
        $freedBytes = 0;
        
        foreach ($syncedFiles as $content) {
            $localPath = UPLOAD_DIR . $content['file_path'];
            if (file_exists($localPath)) {
                $freedBytes += filesize($localPath);
                unlink($localPath);
                $cleaned++;
            }
        }
        
        jsonSuccess([
            'cleaned_files' => $cleaned,
            'freed_mb' => round($freedBytes / 1024 / 1024, 2)
        ], "ลบไฟล์ออกจากเครื่องสำเร็จ $cleaned ไฟล์ (ได้พื้นที่คืน " . round($freedBytes / 1024 / 1024, 2) . " MB)");
        break;

    case 'export':
        $db = getDB();
        $contents = $db->query("SELECT * FROM contents ORDER BY created_at ASC")->fetchAll();
        
        if (empty($contents)) {
            jsonError('ไม่มีไฟล์ให้ export');
        }
        
        // Create CSV metadata
        $csvData = "ID,AutoName,WorkType,ContentType,FilePath,FileSize,BackupStatus,CreatedAt\n";
        foreach ($contents as $c) {
            $csvData .= "{$c['id']},\"{$c['auto_name']}\",{$c['work_type']},{$c['content_type']},{$c['file_path']},{$c['file_size']},{$c['backup_status']},{$c['created_at']}\n";
        }
        
        $zipFile = tempnam(sys_get_temp_dir(), 'backup_') . '.zip';
        $zip = new ZipArchive();
        
        if ($zip->open($zipFile, ZipArchive::CREATE) !== true) {
            jsonError('ไม่สามารถสร้างไฟล์ ZIP');
        }
        
        $zip->addFromString('metadata.csv', $csvData);
        
        foreach ($contents as $c) {
            $localPath = UPLOAD_DIR . $c['file_path'];
            if (file_exists($localPath)) {
                $zip->addFile($localPath, 'files/' . $c['file_path']);
            }
        }
        
        $zip->close();
        
        // Send ZIP
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="content_backup_' . date('Ymd_His') . '.zip"');
        header('Content-Length: ' . filesize($zipFile));
        header('Content-Transfer-Encoding: binary');
        
        // Clear JSON content type
        header_remove('Content-Type');
        header('Content-Type: application/zip');
        
        readfile($zipFile);
        unlink($zipFile);
        exit;

    case 'verify':
        // Check if synced files still exist on Drive
        $db = getDB();
        $frontendToken = getJsonInput()['access_token'] ?? null;
        
        $syncedFiles = $db->query("SELECT id, backup_drive_id FROM contents WHERE backup_status = 'synced' AND backup_drive_id IS NOT NULL")->fetchAll();
        
        if (empty($syncedFiles)) {
            jsonSuccess(['restored' => 0], 'ไม่มีไฟล์ที่ต้องตรวจสอบ');
        }
        
        require_once __DIR__ . '/../lib/GoogleDriveHelper.php';
        
        if ($frontendToken) {
            $drive = new GoogleDriveHelper($frontendToken, null, true);
        } else {
            $drive = new GoogleDriveHelper(GDRIVE_CREDENTIALS);
        }
        
        $restored = 0;
        $accessToken = $drive->getAccessToken();
        
        foreach ($syncedFiles as $file) {
            // Use Drive v3 API to fetch the file metadata
            $ch = curl_init('https://www.googleapis.com/drive/v3/files/' . trim($file['backup_drive_id']) . '?fields=id,trashed');
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HTTPHEADER => [
                    'Authorization: Bearer ' . $accessToken,
                    'Accept: application/json'
                ],
                CURLOPT_SSL_VERIFYPEER => false
            ]);
            
            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            
            $resData = json_decode($response, true);
            if ($httpCode === 404 || (isset($resData['trashed']) && $resData['trashed'] == true)) {
                // File doesn't exist on drive anymore or has been moved to trash
                $db->prepare("UPDATE contents SET backup_status = 'pending', backup_drive_id = NULL WHERE id = ?")->execute([$file['id']]);
                $restored++;
            }
        }
        
        jsonSuccess(['restored' => $restored], "ตรวจสอบเสร็จสิ้น คืนค่าสถานะให้ $restored ไฟล์");
        break;

    default:
        jsonError('Unknown action: ' . $action);
}
