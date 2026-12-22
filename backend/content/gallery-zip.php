<?php
/**
 * Download a whole gallery as one ZIP, streamed (no temp file, no memory buffering).
 *
 * GET ?id=5&check=1   → JSON {count, missing, total_size, too_big}   (pre-flight for the button)
 * GET ?id=5           → application/zip stream
 *
 * Files are stored (no compression — videos/images are already compressed) and written with
 * data descriptors, so each file's CRC/size are emitted after its bytes. No ZIP64, so the archive
 * is capped at ~3.8 GB; bigger galleries get too_big=true and the UI tells the user to download
 * files one by one.
 */
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/GoogleDriveHelper.php';

const ZIP_LIMIT = 3800000000;

$user = requireAuth();
$db = getDB();
$companyId = getCompanyId();

$id = (int)getParam('id', 0);
$s = $db->prepare("SELECT * FROM galleries WHERE id = ?");
$s->execute([$id]);
$g = $s->fetch();
if (!$g || ($companyId && $g['company_id'] && (int)$g['company_id'] !== $companyId)) jsonError('ไม่พบแกลเลอรี่', 404);

$s = $db->prepare("SELECT c.id, c.auto_name, c.work_type, c.file_path, c.file_type, c.file_size, c.backup_drive_id
    FROM gallery_items gi JOIN contents c ON c.id = gi.content_id
    WHERE gi.gallery_id = ? ORDER BY gi.position, gi.added_at");
$s->execute([$id]);
$rows = $s->fetchAll();

// Same storage rules as list.php: host file first, then the Drive copy
$MIME_EXT = ['video/mp4' => 'mp4', 'video/quicktime' => 'mov', 'video/webm' => 'webm', 'image/jpeg' => 'jpg', 'image/png' => 'png',
             'image/webp' => 'webp', 'image/gif' => 'gif', 'application/pdf' => 'pdf'];
$items = [];
$missing = 0;
$total = 0;
foreach ($rows as $r) {
    $local = (!empty($r['file_path']) && file_exists(UPLOAD_DIR . $r['file_path'])) ? UPLOAD_DIR . $r['file_path'] : null;
    $drive = !$local && !empty($r['backup_drive_id']) ? $r['backup_drive_id'] : null;
    if (!$local && !$drive) { $missing++; continue; }
    $mime = strtolower(trim(explode(';', (string)$r['file_type'])[0]));
    $ext = $MIME_EXT[$mime] ?? strtolower(pathinfo((string)$r['file_path'], PATHINFO_EXTENSION));
    if (!preg_match('/^[a-z0-9]{2,4}$/', $ext)) $ext = ['video' => 'mp4', 'image' => 'jpg', 'document' => 'pdf'][$r['work_type']] ?? 'bin';
    $size = $local ? (int)filesize($local) : (int)$r['file_size'];
    $total += $size;
    $items[] = ['row' => $r, 'local' => $local, 'drive' => $drive, 'ext' => $ext];
}

if (getParam('check')) {
    jsonSuccess(['count' => count($items), 'missing' => $missing, 'total_size' => $total, 'too_big' => $total > ZIP_LIMIT]);
}
if (!$items) jsonError('แกลเลอรี่นี้ไม่มีไฟล์ให้ดาวน์โหลด');
if ($total > ZIP_LIMIT) jsonError('แกลเลอรี่ใหญ่เกิน 3.8 GB — กรุณาดาวน์โหลดทีละไฟล์');

session_write_close();
set_time_limit(0);
ignore_user_abort(false);

$token = null;
if (array_filter($items, fn($i) => $i['drive'])) {
    if (!GDRIVE_ENABLED) jsonError('ยังไม่ได้เชื่อม Google Drive', 503);
    try { $token = (new GoogleDriveHelper(GDRIVE_CREDENTIALS))->getAccessToken(); }
    catch (Exception $e) { jsonError('เชื่อม Google Drive ไม่สำเร็จ', 500); }
}

// Log one download per item, like the single-file download button
try {
    $log = $db->prepare("INSERT INTO download_logs (content_id, user_id, action) VALUES (?, ?, 'download')");
    foreach ($items as $it) $log->execute([$it['row']['id'], $user['id']]);
} catch (Exception $e) { /* logging must never block the download */ }

$safe = fn($t) => trim(preg_replace('/[\\\\\/:*?"<>|\x00-\x1f]+/u', ' ', (string)$t)) ?: 'file';
$zipName = $safe($g['name']) . '.zip';

header_remove('Content-Type');
header('Content-Type: application/zip');
header("Content-Disposition: attachment; filename=\"gallery-$id.zip\"; filename*=UTF-8''" . rawurlencode($zipName));
header('Cache-Control: no-store');
header('X-Accel-Buffering: no');
while (ob_get_level()) ob_end_clean();

$offset = 0;
$central = '';
$entries = 0;
$failed = [];
$t = getdate();
$dosTime = ($t['hours'] << 11) | ($t['minutes'] << 5) | intdiv($t['seconds'], 2);
$dosDate = (($t['year'] - 1980) << 9) | ($t['mon'] << 5) | $t['mday'];

$out = function (string $bytes) use (&$offset) { echo $bytes; $offset += strlen($bytes); };

$addEntry = function (string $name, callable $writeBody) use (&$offset, &$central, &$entries, $out, $dosTime, $dosDate) {
    $flags = 0x0808; // bit 3: sizes/CRC follow in a data descriptor · bit 11: UTF-8 names
    $start = $offset;
    $out(pack('VvvvvvVVVvv', 0x04034b50, 20, $flags, 0, $dosTime, $dosDate, 0, 0, 0, strlen($name), 0) . $name);
    $crc = hash_init('crc32b');
    $size = 0;
    $ok = $writeBody(function (string $chunk) use ($crc, &$size, $out) {
        hash_update($crc, $chunk);
        $size += strlen($chunk);
        $out($chunk);
        flush();
    });
    $crcVal = hexdec(hash_final($crc));
    $out(pack('VVVV', 0x08074b50, $crcVal, $size, $size));
    $central .= pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, $flags, 0, $dosTime, $dosDate, $crcVal, $size, $size,
        strlen($name), 0, 0, 0, 0, 0, $start) . $name;
    $entries++;
    return $ok;
};

$used = [];
foreach ($items as $n => $it) {
    if (connection_aborted()) exit;
    $base = sprintf('%02d - %s', $n + 1, mb_substr($safe($it['row']['auto_name']), 0, 120));
    $name = $base . '.' . $it['ext'];
    for ($k = 2; isset($used[$name]); $k++) $name = "$base ($k)." . $it['ext'];
    $used[$name] = true;

    $ok = $addEntry($name, function (callable $emit) use ($it, $token) {
        if ($it['local']) {
            $fh = fopen($it['local'], 'rb');
            if (!$fh) return false;
            while (!feof($fh)) { $chunk = fread($fh, 1 << 20); if ($chunk === false) break; $emit($chunk); }
            fclose($fh);
            return true;
        }
        // Drive: stream the bytes straight through; refuse to write an error page into the zip
        $status = 0;
        $ch = curl_init('https://www.googleapis.com/drive/v3/files/' . urlencode($it['drive']) . '?alt=media');
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => ["Authorization: Bearer $token"],
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_HEADERFUNCTION => function ($c, $h) use (&$status) {
                if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) $status = (int)$m[1];
                return strlen($h);
            },
            CURLOPT_WRITEFUNCTION => function ($c, $data) use (&$status, $emit) {
                if ($status !== 200) return -1; // abort: not file bytes
                $emit($data);
                return strlen($data);
            },
        ]);
        curl_exec($ch);
        curl_close($ch);
        return $status === 200;
    });
    if (!$ok) $failed[] = $name;
}

if ($failed) {
    $note = "ไฟล์ต่อไปนี้ดาวน์โหลดไม่สำเร็จ (ไฟล์ใน zip จะว่างเปล่า) — ลองดาวน์โหลดทีละไฟล์จากหน้าผลงาน:\r\n" . implode("\r\n", $failed) . "\r\n";
    $addEntry('_ไฟล์ที่ดาวน์โหลดไม่สำเร็จ.txt', function (callable $emit) use ($note) { $emit($note); return true; });
}

$cdStart = $offset;
$out($central);
$out(pack('VvvvvVVv', 0x06054b50, 0, 0, $entries, $entries, strlen($central), $cdStart, 0));
flush();
