<?php
/**
 * /backend/content/drive.php — Direct-to-Drive resumable upload broker
 *
 * Lets the browser PUT file bytes straight into Google Drive (bytes never land on
 * this host). Uses the server's Drive credentials (Server Refresh Token), so no
 * per-user OAuth is required.
 *
 * GET  ?action=status                 → {configured: bool}
 * POST ?action=init  {name,mime,size} → {session_uri}   (browser PUTs bytes to this)
 * POST ?action=finalize {file_id}     → {id,view,embed,thumb,download}  (sets permission)
 */
require_once __DIR__ . '/../config.php';

$action = getParam('action', 'status');

// ─── status: is server-side Drive configured? (any logged-in user may check) ──
if ($action === 'status') {
    jsonSuccess(['configured' => GDRIVE_ENABLED]);
}

$user = requireAuth();

if (!GDRIVE_ENABLED) {
    jsonError('Google Drive ยังไม่ได้เชื่อมต่อบน server (ไม่พบ credentials)', 503);
}

require_once __DIR__ . '/../lib/GoogleDriveHelper.php';

/**
 * Target folder for direct uploads — reuse the same ContentTracker_Backup folder
 * (cached in credentials/drive-config.json) that the sync/backup flow already uses,
 * so everything lives in one place.
 */
function driveTargetFolder(GoogleDriveHelper $drive): ?string {
    $cfgPath = __DIR__ . '/../credentials/drive-config.json';
    $cfg = file_exists($cfgPath) ? json_decode(file_get_contents($cfgPath), true) : [];

    if (!empty($cfg['backup_folder_id'])) {
        return $cfg['backup_folder_id'];
    }
    // Not cached yet → find or create, then cache
    $folderId = $drive->findFolderByName('ContentTracker_Backup', $cfg['root_folder_id'] ?? null);
    if (!$folderId) {
        $folderId = $drive->createFolder('ContentTracker_Backup', $cfg['root_folder_id'] ?? null);
    }
    $cfg['backup_folder_id'] = $folderId;
    file_put_contents($cfgPath, json_encode($cfg, JSON_PRETTY_PRINT));
    return $folderId;
}

$drive = new GoogleDriveHelper(GDRIVE_CREDENTIALS);
$input = getJsonInput();

if ($action === 'init') {
    $name = trim((string)($input['name'] ?? ''));
    $mime = trim((string)($input['mime'] ?? 'application/octet-stream'));
    $size = (int)($input['size'] ?? 0);
    if ($name === '') jsonError('ต้องระบุชื่อไฟล์');
    if ($size <= 0)   jsonError('ขนาดไฟล์ไม่ถูกต้อง');

    // Browser Origin — required so Google enables CORS on the session URI
    $origin = '';
    if (!empty($_SERVER['HTTP_ORIGIN'])) {
        $origin = $_SERVER['HTTP_ORIGIN'];
    } elseif (!empty($_SERVER['HTTP_HOST'])) {
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $origin = $scheme . '://' . $_SERVER['HTTP_HOST'];
    }

    try {
        $folder      = driveTargetFolder($drive);
        $sessionUri  = $drive->initResumable($name, $mime, $size, $folder, $origin);
    } catch (Exception $e) {
        jsonError($e->getMessage(), 502);
    }
    jsonSuccess(['session_uri' => $sessionUri]);
}

if ($action === 'finalize') {
    $fileId = trim((string)($input['file_id'] ?? ''));
    if ($fileId === '') jsonError('ต้องระบุ file_id');

    try {
        $links = $drive->finalize($fileId);
    } catch (Exception $e) {
        jsonError($e->getMessage(), 502);
    }
    jsonSuccess($links);
}

jsonError('action ไม่ถูกต้อง');
