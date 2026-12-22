<?php
/**
 * Admin Tool — Generate thumbnails for existing videos that don't have one
 * Run via browser: /backend/admin/generate-thumbnails.php
 */
require_once __DIR__ . '/../config.php';

// Allow CLI and browser access
if (php_sapi_name() !== 'cli') {
    header('Content-Type: text/plain; charset=utf-8');
}

set_time_limit(300);

$db = getDB();

// Resolve UPLOAD_DIR to absolute path (fix ../ issues on Windows)
$uploadDir = realpath(UPLOAD_DIR);
if (!$uploadDir) {
    die("ERROR: UPLOAD_DIR does not exist: " . UPLOAD_DIR . "\n");
}
$uploadDir = str_replace('\\', '/', $uploadDir) . '/';

// Find videos
$stmt = $db->query("
    SELECT id, file_path, thumbnail_path, backup_drive_id 
    FROM contents 
    WHERE work_type = 'video'
    ORDER BY id DESC
");
$videos = $stmt->fetchAll();

$generated = 0;
$skipped = 0;
$failed = 0;

echo "=== Generate Video Thumbnails ===\n";
echo "Upload Dir: $uploadDir\n";
echo "Found " . count($videos) . " video(s)\n\n";

foreach ($videos as $video) {
    $localPath = $uploadDir . $video['file_path'];
    
    // Skip if thumbnail already exists
    if (!empty($video['thumbnail_path']) && file_exists($uploadDir . $video['thumbnail_path'])) {
        $skipped++;
        echo "[SKIP] ID={$video['id']} — thumbnail exists\n";
        continue;
    }
    
    // Need the local video file
    if (!file_exists($localPath)) {
        $failed++;
        echo "[MISS] ID={$video['id']} — local file missing: $localPath\n";
        continue;
    }
    
    // Generate thumbnail directory
    $yearMonth = dirname($video['file_path']); // e.g. "2026/03"
    $thumbDir = $uploadDir . "thumbnails/$yearMonth/";
    if (!is_dir($thumbDir)) {
        mkdir($thumbDir, 0777, true);
    }
    
    $thumbFilename = pathinfo($video['file_path'], PATHINFO_FILENAME) . '.jpg';
    $thumbFullPath = $thumbDir . $thumbFilename;
    $thumbnailPath = "thumbnails/$yearMonth/$thumbFilename";
    
    echo "[TRY]  ID={$video['id']} src=$localPath\n";
    
    // Copy file to temp to avoid permission issues with original
    $tempFile = sys_get_temp_dir() . '/thumb_src_' . uniqid() . '.' . pathinfo($localPath, PATHINFO_EXTENSION);
    $tempThumb = sys_get_temp_dir() . '/thumb_out_' . uniqid() . '.jpg';
    
    if (!copy($localPath, $tempFile)) {
        $failed++;
        echo "[FAIL] ID={$video['id']} — cannot copy to temp\n";
        continue;
    }
    
    // Extract frame at 1 second
    $cmd = sprintf(
        '%s -y -i %s -ss 00:00:01 -vframes 1 -vf "scale=640:-2" -q:v 3 %s 2>&1',
        escapeshellarg(FFMPEG_PATH),
        escapeshellarg($tempFile),
        escapeshellarg($tempThumb)
    );
    exec($cmd, $output, $returnCode);
    
    // Fallback to first frame
    if ($returnCode !== 0 || !file_exists($tempThumb)) {
        $output = [];
        $cmd = sprintf(
            '%s -y -i %s -vframes 1 -vf "scale=640:-2" -q:v 3 %s 2>&1',
            escapeshellarg(FFMPEG_PATH),
            escapeshellarg($tempFile),
            escapeshellarg($tempThumb)
        );
        exec($cmd, $output, $returnCode);
    }
    
    // Clean up temp source
    @unlink($tempFile);
    
    if ($returnCode === 0 && file_exists($tempThumb)) {
        // Move thumbnail to final location
        if (copy($tempThumb, $thumbFullPath)) {
            @unlink($tempThumb);
            $update = $db->prepare("UPDATE contents SET thumbnail_path = ? WHERE id = ?");
            $update->execute([$thumbnailPath, $video['id']]);
            $generated++;
            echo "[OK]   ID={$video['id']} — $thumbnailPath\n";
        } else {
            @unlink($tempThumb);
            $failed++;
            echo "[FAIL] ID={$video['id']} — cannot copy thumbnail to uploads\n";
        }
    } else {
        @unlink($tempThumb);
        $failed++;
        $lastLines = array_slice($output, -3);
        echo "[FAIL] ID={$video['id']} — ffmpeg RC=$returnCode: " . implode(' | ', $lastLines) . "\n";
    }
}

echo "\n=== Done ===\n";
echo "Generated: $generated | Skipped: $skipped | Failed: $failed\n";
