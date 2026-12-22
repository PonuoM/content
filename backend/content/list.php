<?php
/**
 * Content API — Host-primary storage
 * POST   /api/content/list.php  - Upload new content (to Host server)
 * GET    /api/content/list.php  - List all content
 * DELETE /api/content/list.php  - Delete content
 */
require_once __DIR__ . '/../config.php';

/**
 * Save a cover image sent as a data-URL (a captured video frame or a cover the
 * user uploaded). Only real JPEG/PNG/WebP images up to 5 MB are accepted.
 * Returns the path relative to UPLOAD_DIR, or null when nothing valid was sent.
 */
function saveCoverFromBase64(?string $dataUrl, string $baseName): ?string {
    if (!$dataUrl) return null;
    $raw = base64_decode(preg_replace('#^data:image/[\w+.-]+;base64,#i', '', $dataUrl), true);
    if (!$raw || strlen($raw) < 100 || strlen($raw) > 5 * 1024 * 1024) return null;
    $info = @getimagesizefromstring($raw);
    $extByMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!$info || !isset($extByMime[$info['mime']])) return null;

    $yearMonth = date('Y/m');
    $dir = UPLOAD_DIR . "thumbnails/$yearMonth/";
    if (!is_dir($dir)) mkdir($dir, 0777, true);
    $name = $baseName . '.' . $extByMime[$info['mime']];
    if (file_put_contents($dir . $name, $raw) === false) return null;
    return "thumbnails/$yearMonth/$name";
}

/** Keeps only known channel keys, in a fixed order; returns null when none. */
function normalizePlatforms($raw) {
    $allowed = ['facebook', 'instagram', 'tiktok', 'youtube', 'line', 'shopee', 'lazada'];
    $given = is_array($raw) ? $raw : explode(',', (string)$raw);
    $given = array_map(fn($v) => strtolower(trim((string)$v)), $given);
    $keep = array_values(array_filter($allowed, fn($k) => in_array($k, $given, true)));
    return $keep ? implode(',', $keep) : null;
}

/**
 * Free-form tags → normalized comma list (or null). Accepts an array or a comma/newline string.
 * Each tag: no leading '#', single spaces, no commas, at most 30 characters; at most 15 tags, no duplicates.
 */
function normalizeTags($raw) {
    $list = is_array($raw) ? $raw : preg_split('/[,\n]+/u', (string)$raw);
    $out = [];
    foreach ($list as $t) {
        $t = trim(preg_replace('/\s+/u', ' ', ltrim(trim((string)$t), '#＃')));
        if ($t === '') continue;
        $t = mb_substr($t, 0, 30);
        $key = mb_strtolower($t);
        if (isset($out[$key])) continue;
        $out[$key] = $t;
        if (count($out) >= 15) break;
    }
    return $out ? implode(',', array_values($out)) : null;
}

/**
 * Several plants / products per work. Takes "3,7" or [3,7] (or a single id) and keeps ids that exist,
 * in the order given, max 10. Returns [idsCsv|null, firstId|null, "name1, name2"].
 */
function normalizeIdList(PDO $db, string $table, $raw): array {
    $parts = is_array($raw) ? $raw : explode(',', (string)$raw);
    $ids = [];
    foreach ($parts as $p) {
        $n = (int)trim((string)$p);
        if ($n > 0 && !in_array($n, $ids, true)) $ids[] = $n;
        if (count($ids) >= 10) break;
    }
    if (!$ids) return [null, null, ''];
    $table = $table === 'plants' ? 'plants' : 'products';
    $in = implode(',', array_fill(0, count($ids), '?'));
    $st = $db->prepare("SELECT id, name FROM $table WHERE id IN ($in)");
    $st->execute($ids);
    $names = [];
    foreach ($st->fetchAll() as $r) $names[(int)$r['id']] = $r['name'];
    $ids = array_values(array_filter($ids, fn($i) => isset($names[$i])));
    if (!$ids) return [null, null, ''];
    return [implode(',', $ids), $ids[0], implode(', ', array_map(fn($i) => $names[$i], $ids))];
}

/** Free text, trimmed, max 5000 characters; empty → null. */
function normalizeDescription($raw): ?string {
    $v = trim(str_replace("\r\n", "\n", (string)$raw));
    if ($v === '') return null;
    return mb_substr($v, 0, 5000);
}

/** Accepts only the 77 Thai provinces (same list as frontend/src/lib/provinces.js). */
function normalizeProvince($raw) {
    static $list = null;
    if ($list === null) $list = ['กรุงเทพมหานคร','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่','ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี','ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','พระนครศรีอยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร','แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม','สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์','อุทัยธานี','อุบลราชธานี'];
    // Several provinces allowed: comma list or array → "a,b" (valid names only, no duplicates, max 20)
    $parts = is_array($raw) ? $raw : explode(',', (string)$raw);
    $out = [];
    foreach ($parts as $p) {
        $v = trim((string)$p);
        if ($v !== '' && in_array($v, $list, true) && !in_array($v, $out, true)) $out[] = $v;
        if (count($out) >= 20) break;
    }
    return $out ? implode(',', $out) : null;
}

/**
 * First transcript segment that contains $q → ['start' => seconds, 'snippet' => text around it,
 * 'match' => [offset, length] inside the snippet, 'count' => segments that mention it].
 */
function transcriptHit(string $segmentsJson, string $q): ?array {
    $segments = json_decode($segmentsJson, true);
    if (!is_array($segments)) return null;
    $first = null; $count = 0;
    foreach ($segments as $seg) {
        $text = (string)($seg['text'] ?? '');
        $pos = mb_stripos($text, $q);
        if ($pos === false) continue;
        $count++;
        if ($first !== null) continue;
        $from = max(0, $pos - 40);
        $snippet = mb_substr($text, $from, 120);
        $first = [
            'start' => (float)($seg['start'] ?? 0),
            'snippet' => ($from > 0 ? '…' : '') . $snippet . ($from + 120 < mb_strlen($text) ? '…' : ''),
            'match' => [($from > 0 ? 1 : 0) + ($pos - $from), mb_strlen($q)],
            'q' => $q,
        ];
    }
    if ($first) $first['count'] = $count;
    return $first;
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $db = getDB();
        $page = max(1, intval(getParam('page', 1)));
        $limit = min(50, max(1, intval(getParam('limit', 20))));
        $offset = ($page - 1) * $limit;

        $where = ['1=1'];
        $params = [];

        // Company filter
        $companyId = getCompanyId();
        if ($companyId) {
            $where[] = "c.company_id = ?";
            $params[] = $companyId;
        }

        if ($prov = normalizeProvince(getParam('province', ''))) {
            $where[] = "FIND_IN_SET(?, c.province)";
            $params[] = $prov;
        }
        if ($tag = normalizeTags(getParam('tag', ''))) {
            $where[] = "FIND_IN_SET(?, c.tags)";
            $params[] = explode(',', $tag)[0];
        }
        if ($pf = normalizePlatforms(getParam('platform', ''))) {
            $where[] = "FIND_IN_SET(?, c.platforms)";
            $params[] = explode(',', $pf)[0];
        }
        if ($type = getParam('work_type')) {
            $where[] = "c.work_type = ?";
            $params[] = $type;
        }
        if ($contentType = getParam('content_type')) {
            $where[] = "c.content_type = ?";
            $params[] = $contentType;
        }
        if ($plantId = getParam('plant_id')) {
            $where[] = "FIND_IN_SET(?, c.plant_ids)";
            $params[] = $plantId;
        }
        if ($productId = getParam('product_id')) {
            $where[] = "FIND_IN_SET(?, c.product_ids)";
            $params[] = $productId;
        }
        if ($scoresParam = getParam('scores')) {
            $scores = array_filter(array_map('intval', explode(',', $scoresParam)));
            if (!empty($scores)) {
                $placeholders = rtrim(str_repeat('?,', count($scores)), ',');
                $where[] = "c.ai_score IN ($placeholders)";
                foreach ($scores as $s) {
                    $params[] = $s;
                }
            }
        }
        if ($startDate = getParam('start_date')) {
            $where[] = "c.created_at >= ?";
            $params[] = $startDate . ' 00:00:00';
        }
        if ($endDate = getParam('end_date')) {
            $where[] = "c.created_at <= ?";
            $params[] = $endDate . ' 23:59:59';
        }
        if ($status = getParam('status')) {
            $where[] = "c.status = ?";
            $params[] = $status;
        }
        $search = trim((string)getParam('search', ''));
        if ($search !== '') {
            // "#123" or "123" also matches the content ID exactly
            $idSearch = ltrim($search, '#');
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $cond = "(c.auto_name LIKE ? OR u.display_name LIKE ? OR pr.name LIKE ? OR p.name LIKE ? OR c.content_type LIKE ? OR c.tags LIKE ? OR c.description LIKE ?"
                // what is said in the clip (speech-to-text), see content/transcripts.php
                . " OR EXISTS (SELECT 1 FROM content_transcripts ct WHERE ct.content_id = c.id AND ct.status = 'done' AND ct.text LIKE ?)";
            array_push($params, $like, $like, $like, $like, $like, $like, $like, $like);
            if (ctype_digit($idSearch)) {
                $cond .= " OR c.id = ?";
                $params[] = (int)$idSearch;
            }
            $where[] = $cond . ")";
        }
        if ($creatorId = getParam('creator_id')) {
            $where[] = "c.creator_id = ?";
            $params[] = $creatorId;
        }
        // Single item (watch page) and "up next" lists that leave the current item out
        if ($id = intval(getParam('id', 0))) {
            $where[] = "c.id = ?";
            $params[] = $id;
        }
        // Works in a gallery, in the gallery's own order
        $galleryJoin = '';
        if ($galleryId = intval(getParam('gallery_id', 0))) {
            $galleryJoin = ' JOIN gallery_items gi ON gi.content_id = c.id AND gi.gallery_id = ' . $galleryId;
        }
        if ($excludeId = intval(getParam('exclude_id', 0))) {
            $where[] = "c.id <> ?";
            $params[] = $excludeId;
        }

        $whereClause = implode(' AND ', $where);

        // Same joins as the main query: the search filter references u / p / pr
        $countStmt = $db->prepare("SELECT COUNT(*) FROM contents c$galleryJoin
                LEFT JOIN users u ON c.creator_id = u.id
                LEFT JOIN plants p ON c.plant_id = p.id
                LEFT JOIN products pr ON c.product_id = pr.id
                WHERE $whereClause");
        $countStmt->execute($params);
        $total = $countStmt->fetchColumn();

        $sort = getParam('sort', 'recent');
        $orderClause = "c.created_at DESC";
        if ($sort === 'oldest') $orderClause = "c.created_at ASC";
        if ($sort === 'views') $orderClause = "c.view_count DESC";
        if ($sort === 'downloads') $orderClause = "download_count DESC";
        if ($galleryJoin && $sort === 'gallery') $orderClause = "gi.position ASC, gi.added_at ASC";

        $sql = "SELECT c.*, 
                u.display_name as creator_name,
                u.avatar as creator_avatar,
                p.name as plant_name,
                pr.name as product_name,
                COALESCE(t_sub.active_cnt, 0) as active_tests,
                COALESCE(t_sub.total_cnt, 0) as download_count,
                1 + (SELECT COUNT(*) FROM content_images ci WHERE ci.content_id = c.id) as image_count
                FROM contents c $galleryJoin
                LEFT JOIN users u ON c.creator_id = u.id
                LEFT JOIN plants p ON c.plant_id = p.id
                LEFT JOIN products pr ON c.product_id = pr.id
                LEFT JOIN (
                    SELECT content_id, 
                           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_cnt,
                           COUNT(*) as total_cnt
                    FROM tests 
                    GROUP BY content_id
                ) t_sub ON t_sub.content_id = c.id
                WHERE $whereClause
                ORDER BY $orderClause, c.id DESC
                LIMIT $limit OFFSET $offset";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $items = $stmt->fetchAll();

        // Several plants / products per work → names of all of them ("ทุเรียน, มังคุด")
        $plantNames = $db->query("SELECT id, name FROM plants")->fetchAll(PDO::FETCH_KEY_PAIR);
        $productNames = $db->query("SELECT id, name FROM products")->fetchAll(PDO::FETCH_KEY_PAIR);
        $namesOf = function ($csv, array $map) {
            $out = [];
            foreach (explode(',', (string)$csv) as $id) { $id = (int)$id; if ($id && isset($map[$id])) $out[] = $map[$id]; }
            return $out ? implode(', ', $out) : null;
        };

        // Build view URLs — use DB columns to avoid per-row disk I/O
        foreach ($items as &$item) {
            if (!empty($item['plant_ids'])) $item['plant_name'] = $namesOf($item['plant_ids'], $plantNames) ?? $item['plant_name'];
            if (!empty($item['product_ids'])) $item['product_name'] = $namesOf($item['product_ids'], $productNames) ?? $item['product_name'];
            // Determine storage source verifying file exists
            if (!empty($item['file_path']) && file_exists(UPLOAD_DIR . $item['file_path'])) {
                $item['view_url'] = '/uploads/' . $item['file_path'];
                $item['storage'] = 'local';
            } else if (!empty($item['backup_drive_id'])) {
                $item['view_url'] = $item['backup_drive_id'];
                $item['storage'] = 'drive';
            } else {
                $item['view_url'] = null;
                $item['storage'] = 'missing';
            }

            // Thumbnail URL
            if ($item['work_type'] === 'video') {
                $item['thumbnail_url'] = !empty($item['thumbnail_path']) 
                    ? '/uploads/' . $item['thumbnail_path'] 
                    : null;
            } else if ($item['work_type'] === 'image') {
                $item['thumbnail_url'] = $item['storage'] === 'drive' 
                    ? '/backend/content/thumbnail.php?id=' . $item['view_url'] 
                    : $item['view_url'];
            } else if ($item['work_type'] === 'document') {
                // PDF documents use a generated placeholder or stored thumbnail
                $item['thumbnail_url'] = !empty($item['thumbnail_path'])
                    ? '/uploads/' . $item['thumbnail_path']
                    : null;
            } else {
                $item['thumbnail_url'] = null;
            }
        }
        unset($item);

        // Searching: for clips whose speech matched, return where in the clip it was said
        if ($search !== '' && $items) {
            $ids = array_column($items, 'id');
            $in = implode(',', array_fill(0, count($ids), '?'));
            $ts = $db->prepare("SELECT content_id, segments FROM content_transcripts
                WHERE status = 'done' AND content_id IN ($in) AND text LIKE ?");
            $ts->execute(array_merge($ids, [$like]));
            $hits = [];
            foreach ($ts->fetchAll() as $row) {
                $hit = transcriptHit((string)$row['segments'], $search);
                if ($hit) $hits[(int)$row['content_id']] = $hit;
            }
            foreach ($items as &$item) {
                if (isset($hits[(int)$item['id']])) $item['transcript_hit'] = $hits[(int)$item['id']];
            }
            unset($item);
        }

        jsonSuccess([
            'items' => $items,
            'total' => intval($total),
            'page' => $page,
            'limit' => $limit,
            'pages' => ceil($total / $limit),
        ]);
        break;

    case 'POST':
        $user = requireAuth();

        // ─── Direct-to-Drive mode ────────────────────────────────────────────
        // Browser already PUT the bytes straight into Drive (via drive.php) and
        // sends only metadata + drive_file_id. No file touches this host.
        $driveFileId = trim($_POST['drive_file_id'] ?? '');
        if ($driveFileId !== '') {
            $contentType = $_POST['content_type'] ?? '';
            if (empty($contentType)) {
                jsonError('กรุณาเลือกประเภทคอนเทนต์');
            }

            $mimeType = $_POST['file_type'] ?? 'application/octet-stream';
            $fileSize = (int)($_POST['file_size'] ?? 0);
            $driveViewLink = trim($_POST['drive_view_link'] ?? '');

            if (in_array($mimeType, ALLOWED_IMAGE_TYPES)) {
                $workType = 'image';
            } elseif (in_array($mimeType, ALLOWED_VIDEO_TYPES)) {
                $workType = 'video';
            } elseif (defined('ALLOWED_DOCUMENT_TYPES') && in_array($mimeType, ALLOWED_DOCUMENT_TYPES)) {
                $workType = 'document';
            } else {
                jsonError('ไม่รองรับประเภทไฟล์นี้');
            }

            $db = getDB();
            [$plantIdsCsv, $plantId, $plantName] = normalizeIdList($db, 'plants', $_POST['plant_ids'] ?? ($_POST['plant_id'] ?? ''));
            [$productIdsCsv, $productId, $productName] = normalizeIdList($db, 'products', $_POST['product_ids'] ?? ($_POST['product_id'] ?? ''));

            $workTypeLabel = $workType === 'image' ? 'ภาพ' : ($workType === 'video' ? 'วิดีโอ' : 'เอกสาร');
            $autoName = $_POST['clip_name'] ?? '';
            if (empty(trim($autoName))) {
                $autoName = implode(' - ', array_filter([$workTypeLabel, $contentType, $plantName, $productName]));
            }

            // Cover (captured frame or uploaded image) — tiny, kept on host
            $thumbnailPath = null;
            if ($workType === 'video' || $workType === 'document') {
                $thumbnailPath = saveCoverFromBase64($_POST['thumbnail_base64'] ?? null, uniqid('content_'));
            }

            $companyId = $_POST['company_id'] ?? $user['company_id'] ?? null;

            // No local file_path — already safe on Drive → backup_status = 'synced'
            $stmt = $db->prepare("INSERT INTO contents
                (creator_id, company_id, work_type, content_type, plant_id, product_id, platforms, province, tags, auto_name, file_path, file_type, file_size, drive_file_id, drive_view_link, thumbnail_path, backup_status, backup_drive_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 'synced', ?)");
            $stmt->execute([
                $user['id'],
                $companyId,
                $workType,
                $contentType,
                $plantId,
                $productId,
                normalizePlatforms($_POST['platforms'] ?? ''),
                normalizeProvince($_POST['province'] ?? ''),
                normalizeTags($_POST['tags'] ?? ''),
                $autoName,
                $mimeType,
                $fileSize,
                $driveFileId,
                $driveViewLink,
                $thumbnailPath,
                $driveFileId,
            ]);

            $newId = $db->lastInsertId();
            $db->prepare("UPDATE contents SET plant_ids = ?, product_ids = ?, description = ? WHERE id = ?")->execute([$plantIdsCsv, $productIdsCsv, normalizeDescription($_POST['description'] ?? ''), $newId]);
            jsonSuccess([
                'id' => $newId,
                'auto_name' => $autoName,
                'thumbnail_path' => $thumbnailPath,
                'storage' => 'drive',
            ], 'อัปโหลดขึ้น Drive สำเร็จ');
        }
        // ─── Host mode (fallback: Drive not configured) ──────────────────────

        if (!isset($_FILES['file']) || empty($_FILES['file']['name']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            // Detailed error for debugging
            $maxUpload = ini_get('upload_max_filesize');
            $maxPost = ini_get('post_max_size');
            $errorDetail = "ไม่พบไฟล์ — upload_max={$maxUpload}, post_max={$maxPost}";
            if (isset($_FILES['file']['error']) && $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
                $phpErrors = [
                    1 => 'ไฟล์ใหญ่เกิน upload_max_filesize (' . $maxUpload . ')',
                    2 => 'ไฟล์ใหญ่เกิน MAX_FILE_SIZE ในฟอร์ม',
                    3 => 'อัปโหลดไม่ครบ (partial)',
                    4 => 'ไม่ได้เลือกไฟล์',
                    6 => 'ไม่มีโฟลเดอร์ temp',
                    7 => 'เขียนไฟล์ไม่ได้',
                ];
                $code = $_FILES['file']['error'];
                $errorDetail = $phpErrors[$code] ?? "PHP upload error code: {$code}";
            }
            if (empty($_FILES)) {
                $contentLength = $_SERVER['CONTENT_LENGTH'] ?? 'unknown';
                $errorDetail = "ไฟล์ใหญ่เกิน post_max_size ({$maxPost}) — Content-Length: {$contentLength} bytes";
            }
            jsonError($errorDetail);
        }

        $file = $_FILES['file'];
        
        // Security Fix: Server-side MIME type validation
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeType = $finfo->file($file['tmp_name']);
        
        $workType = '';
        if (in_array($mimeType, ALLOWED_IMAGE_TYPES)) {
            $workType = 'image';
        } elseif (in_array($mimeType, ALLOWED_VIDEO_TYPES)) {
            $workType = 'video';
        } elseif (defined('ALLOWED_DOCUMENT_TYPES') && in_array($mimeType, ALLOWED_DOCUMENT_TYPES)) {
            $workType = 'document';
            // Enforce stricter size limit for documents
            $docMaxSize = defined('MAX_DOCUMENT_SIZE') ? MAX_DOCUMENT_SIZE : 50 * 1024 * 1024;
            if ($file['size'] > $docMaxSize) {
                jsonError('ไฟล์เอกสารใหญ่เกินไป (สูงสุด ' . ($docMaxSize / 1024 / 1024) . 'MB)');
            }
        } else {
            jsonError('ไม่รองรับประเภทไฟล์นี้ (Server-side validation failed)');
        }

        // Security Fix: Extension whitelist
        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mov', 'avi', 'pdf'];
        if (!in_array($ext, $allowedExtensions)) {
            jsonError('นามสกุลไฟล์ไม่ได้รับอนุญาต');
        }

        if ($file['size'] > MAX_FILE_SIZE) {
            jsonError('ไฟล์ใหญ่เกินไป (สูงสุด ' . (MAX_FILE_SIZE / 1024 / 1024) . 'MB)');
        }

        $contentType = $_POST['content_type'] ?? '';
        if (empty($contentType)) {
            jsonError('กรุณาเลือกประเภทคอนเทนต์');
        }

        $db = getDB();
        [$plantIdsCsv, $plantId, $plantName] = normalizeIdList($db, 'plants', $_POST['plant_ids'] ?? ($_POST['plant_id'] ?? ''));
        [$productIdsCsv, $productId, $productName] = normalizeIdList($db, 'products', $_POST['product_ids'] ?? ($_POST['product_id'] ?? ''));

        $workTypeLabel = $workType === 'image' ? 'ภาพ' : ($workType === 'video' ? 'วิดีโอ' : 'เอกสาร');
        
        $autoName = $_POST['clip_name'] ?? '';
        if (empty(trim($autoName))) {
            $autoName = implode(' - ', array_filter([$workTypeLabel, $contentType, $plantName, $productName]));
        }

        // Save to local host — organized by YYYY/MM
        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        $yearMonth = date('Y/m');
        $filename = uniqid('content_') . '.' . $ext;
        $subDir = "$yearMonth/";
        $filePath = $subDir . $filename;
        $fullPath = UPLOAD_DIR . $filePath;

        $dir = dirname($fullPath);
        if (!is_dir($dir)) {
            mkdir($dir, 0777, true);
        }

        if (!move_uploaded_file($file['tmp_name'], $fullPath)) {
            jsonError('อัปโหลดไฟล์ไม่สำเร็จ');
        }

        // === Thumbnail handling ===
        $thumbnailPath = null;
        $thumbnailDriveId = null;
        $thumbFullPath = null;

        // Priority 1: cover from the frontend (captured frame or uploaded cover image)
        if ($workType === 'video' || $workType === 'document') {
            $thumbnailPath = saveCoverFromBase64($_POST['thumbnail_base64'] ?? null, pathinfo($filename, PATHINFO_FILENAME));
        }

        // Priority 2: ffmpeg extraction (local only, skip on shared hosting)
        if (!$thumbnailPath && $workType === 'video' && function_exists('exec') && function_exists('escapeshellarg')) {
            $ffmpegBin = defined('FFMPEG_PATH') && file_exists(FFMPEG_PATH) ? FFMPEG_PATH : 'ffmpeg';

            $thumbDir = UPLOAD_DIR . "thumbnails/$yearMonth/";
            if (!is_dir($thumbDir)) {
                mkdir($thumbDir, 0777, true);
            }
            $thumbFilename = pathinfo($filename, PATHINFO_FILENAME) . '.jpg';
            $thumbFullPath = $thumbDir . $thumbFilename;
            $thumbnailPath = "thumbnails/$yearMonth/$thumbFilename";

            $ffmpegCmd = sprintf(
                '%s -y -i %s -ss 00:00:01 -vframes 1 -vf "scale=640:-2" -q:v 3 %s 2>&1',
                escapeshellarg($ffmpegBin),
                escapeshellarg($fullPath),
                escapeshellarg($thumbFullPath)
            );
            exec($ffmpegCmd, $output, $returnCode);

            if ($returnCode !== 0 || !file_exists($thumbFullPath)) {
                $ffmpegCmd = sprintf(
                    '%s -y -i %s -vframes 1 -vf "scale=640:-2" -q:v 3 %s 2>&1',
                    escapeshellarg($ffmpegBin),
                    escapeshellarg($fullPath),
                    escapeshellarg($thumbFullPath)
                );
                exec($ffmpegCmd, $output, $returnCode);
            }

            if ($returnCode !== 0 || !file_exists($thumbFullPath)) {
                $thumbnailPath = null;
                $thumbFullPath = null;
            }
        }

        // We no longer upload thumbnail to Google Drive, keep it strictly on server
        $thumbnailDriveId = null;

        // User requested to not append any numbering to autoName

        // Get company_id from user or from POST param
        $companyId = $_POST['company_id'] ?? $user['company_id'] ?? null;

        // Insert to DB — backup_status = 'pending' by default
        $stmt = $db->prepare("INSERT INTO contents 
            (creator_id, company_id, work_type, content_type, plant_id, product_id, platforms, province, tags, auto_name, file_path, file_type, file_size, thumbnail_path, backup_status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')");
        $stmt->execute([
            $user['id'],
            $companyId,
            $workType,
            $contentType,
            $plantId,
            $productId,
            normalizePlatforms($_POST['platforms'] ?? ''),
            normalizeProvince($_POST['province'] ?? ''),
            normalizeTags($_POST['tags'] ?? ''),
            $autoName,
            $filePath,
            $mimeType,
            $file['size'],
            $thumbnailPath
        ]);

        $contentId = $db->lastInsertId();
        $db->prepare("UPDATE contents SET plant_ids = ?, product_ids = ?, description = ? WHERE id = ?")->execute([$plantIdsCsv, $productIdsCsv, normalizeDescription($_POST['description'] ?? ''), $contentId]);

        jsonSuccess([
            'id' => $contentId, 
            'auto_name' => $autoName,
            'file_path' => $filePath,
            'thumbnail_path' => $thumbnailPath,
            'storage' => 'host',
        ], 'อัปโหลดสำเร็จ');
        break;

    case 'DELETE':
        $user = requireAuth();
        $input = getJsonInput();
        $contentId = $input['id'] ?? null;

        if (!$contentId) {
            jsonError('กรุณาระบุ ID คอนเทนต์');
        }

        $db = getDB();
        $stmt = $db->prepare("SELECT * FROM contents WHERE id = ?");
        $stmt->execute([$contentId]);
        $content = $stmt->fetch();

        if (!$content) {
            jsonError('ไม่พบคอนเทนต์', 404);
        }

        if ((int)$content['creator_id'] !== (int)$user['id'] && $user['role'] !== 'admin') {
            jsonError('คุณไม่มีสิทธิ์ลบคอนเทนต์นี้', 403);
        }

        // Restriction: cannot delete if has active tests or downloads
        if ((int)($content['download_count'] ?? 0) > 0) {
            jsonError('ไม่สามารถลบได้ — มีการดาวน์โหลดแล้ว');
        }
        // Check active tests
        $testStmt = $db->prepare("SELECT COUNT(*) FROM tests WHERE content_id = ? AND status = 'active'");
        $testStmt->execute([$contentId]);
        if ((int)$testStmt->fetchColumn() > 0) {
            jsonError('ไม่สามารถลบได้ — กำลังถูกทดสอบ');
        }

        // Transaction Start
        try {
            $db->beginTransaction();

            // Delete related tests first (if any)
            $stmt = $db->prepare("DELETE FROM tests WHERE content_id = ?");
            $stmt->execute([$contentId]);

            // Delete content record
            $stmt = $db->prepare("DELETE FROM contents WHERE id = ?");
            $stmt->execute([$contentId]);

            // If everything is OK, commit DB changes
            $db->commit();

            // Only AFTER DB is committed, we delete the physical file
            if (!empty($content['file_path'])) {
                $localPath = UPLOAD_DIR . $content['file_path'];
                if (file_exists($localPath)) {
                    unlink($localPath);
                }
            }

            jsonSuccess(null, 'ลบคอนเทนต์สำเร็จ');
        } catch (Exception $e) {
            $db->rollBack();
            jsonError('ไม่สามารถลบข้อมูลได้: ' . $e->getMessage());
        }
        break;

    case 'PUT':
        $user = requireAuth();
        $input = getJsonInput();

        // ── Bulk: change content_type of many selected clips at once (admin / manage_data)
        if (($input['action'] ?? '') === 'bulk_content_type') {
            $user = requireManageData();
            $db = getDB();
            $companyId = getScopedCompanyId($user);
            if (!$companyId) jsonError('กรุณาเลือกบริษัทก่อน');
            $ids = array_values(array_unique(array_filter(array_map('intval', (array)($input['ids'] ?? [])))));
            $newType = trim($input['content_type'] ?? '');
            if (!$ids) jsonError('กรุณาเลือกผลงาน');
            if (count($ids) > 1000) jsonError('เลือกได้ครั้งละไม่เกิน 1000 ชิ้น');
            if ($newType === '') jsonError('กรุณาเลือกประเภทคอนเทนต์');

            // Target type: must exist in this company, unless the caller asked to create it.
            // (requireManageData above already limits this whole action to admin / manage_data users)
            $createdType = false;
            $chk = $db->prepare("SELECT id, is_active FROM content_types WHERE company_id = ? AND name = ?");
            $chk->execute([$companyId, $newType]);
            $typeRow = $chk->fetch();
            if (!$typeRow || (int)$typeRow['is_active'] === 0) {
                if (empty($input['create_type'])) jsonError('ไม่พบประเภทนี้ในบริษัท');
                if (mb_strlen($newType) > 100) jsonError('ชื่อประเภทยาวเกิน 100 ตัวอักษร');
                if ($typeRow) {
                    $db->prepare("UPDATE content_types SET is_active = 1 WHERE id = ?")->execute([$typeRow['id']]);
                } else {
                    $db->prepare("INSERT INTO content_types (name, company_id, created_by) VALUES (?, ?, ?)")
                       ->execute([$newType, $companyId, $user['id']]);
                }
                $createdType = true;
            }

            $in = implode(',', array_fill(0, count($ids), '?'));
            $sel = $db->prepare("SELECT id, content_type, auto_name FROM contents WHERE company_id = ? AND id IN ($in)");
            $sel->execute(array_merge([$companyId], $ids));
            $rows = $sel->fetchAll();

            // auto_name is "ชื่อ - วิดีโอ - <ประเภท> - พืช - สินค้า": swap the type segment too (never the first = work name)
            $upd = $db->prepare("UPDATE contents SET content_type = ?, auto_name = ? WHERE id = ?");
            $changed = 0;
            $db->beginTransaction();
            try {
                foreach ($rows as $r) {
                    if ($r['content_type'] === $newType) continue;
                    $name = (string)$r['auto_name'];
                    if ($r['content_type'] !== '' && $r['content_type'] !== null) {
                        $parts = explode(' - ', $name);
                        for ($i = 1; $i < count($parts); $i++) {
                            if ($parts[$i] === $r['content_type']) { $parts[$i] = $newType; break; }
                        }
                        $name = implode(' - ', $parts);
                    }
                    $upd->execute([$newType, $name, $r['id']]);
                    $changed++;
                }
                $db->commit();
            } catch (Throwable $e) {
                $db->rollBack();
                jsonError('เปลี่ยนประเภทไม่สำเร็จ: ' . $e->getMessage(), 500);
            }
            $msg = ($createdType ? "สร้างประเภท \"$newType\" และ" : '') . "เปลี่ยนเป็น \"$newType\" แล้ว $changed ชิ้น";
            jsonSuccess(['changed' => $changed, 'found' => count($rows), 'created_type' => $createdType], $msg);
        }

        $contentId = $input['id'] ?? null;
        $newName = $input['clip_name'] ?? '';

        if (!$contentId) {
            jsonError('กรุณาระบุ ID คอนเทนต์');
        }
        $hasPlatforms = array_key_exists('platforms', $input);
        $hasProvince = array_key_exists('province', $input);
        $hasTags = array_key_exists('tags', $input);
        $hasPlants = array_key_exists('plant_ids', $input);
        $hasProducts = array_key_exists('product_ids', $input);
        $hasDescription = array_key_exists('description', $input);
        if (!$hasPlatforms && !$hasProvince && !$hasTags && !$hasPlants && !$hasProducts && !$hasDescription && empty(trim($newName))) {
            jsonError('กรุณาระบุชื่อคลิป');
        }

        $db = getDB();
        $stmt = $db->prepare("SELECT * FROM contents WHERE id = ?");
        $stmt->execute([$contentId]);
        $content = $stmt->fetch();

        if (!$content) {
            jsonError('ไม่พบคอนเทนต์', 404);
        }

        if ((int)$content['creator_id'] !== (int)$user['id'] && $user['role'] !== 'admin') {
            jsonError('คุณไม่มีสิทธิ์แก้ไขชื่อคอนเทนต์นี้', 403);
        }

        try {
            $saved = [];
            if ($hasPlatforms) {
                $saved['platforms'] = normalizePlatforms($input['platforms']);
                $db->prepare("UPDATE contents SET platforms = ? WHERE id = ?")->execute([$saved['platforms'], $contentId]);
            }
            if ($hasProvince) {
                $saved['province'] = normalizeProvince($input['province']);
                $db->prepare("UPDATE contents SET province = ? WHERE id = ?")->execute([$saved['province'], $contentId]);
            }
            if ($hasTags) {
                $saved['tags'] = normalizeTags($input['tags']);
                $db->prepare("UPDATE contents SET tags = ? WHERE id = ?")->execute([$saved['tags'], $contentId]);
            }
            if ($hasPlants) {
                [$csv, $first, $names] = normalizeIdList($db, 'plants', $input['plant_ids']);
                $db->prepare("UPDATE contents SET plant_ids = ?, plant_id = ? WHERE id = ?")->execute([$csv, $first, $contentId]);
                $saved['plant_ids'] = $csv; $saved['plant_id'] = $first; $saved['plant_name'] = $names ?: null;
            }
            if ($hasProducts) {
                [$csv, $first, $names] = normalizeIdList($db, 'products', $input['product_ids']);
                $db->prepare("UPDATE contents SET product_ids = ?, product_id = ? WHERE id = ?")->execute([$csv, $first, $contentId]);
                $saved['product_ids'] = $csv; $saved['product_id'] = $first; $saved['product_name'] = $names ?: null;
            }
            if (($hasPlants || $hasProducts) && empty(trim($newName))) jsonSuccess($saved, 'บันทึกพืช / สินค้าแล้ว');
            if ($hasDescription) {
                $saved['description'] = normalizeDescription($input['description']);
                $db->prepare("UPDATE contents SET description = ? WHERE id = ?")->execute([$saved['description'], $contentId]);
                if (empty(trim($newName))) jsonSuccess($saved, 'บันทึก Description แล้ว');
            }
            if ($saved && empty(trim($newName))) jsonSuccess($saved, $hasTags ? 'บันทึกแท็กแล้ว' : ($hasProvince && !$hasPlatforms ? 'บันทึกจังหวัดแล้ว' : 'บันทึกช่องทางแล้ว'));
            $stmt = $db->prepare("UPDATE contents SET auto_name = ? WHERE id = ?");
            $stmt->execute([trim($newName), $contentId]);
            jsonSuccess(null, 'แก้ไขชื่อคลิปสำเร็จ');
        } catch (Exception $e) {
            jsonError('ไม่สามารถแก้ไขชื่อคลิปได้: ' . $e->getMessage());
        }
        break;

    default:
        jsonError('Method not allowed', 405);
}
