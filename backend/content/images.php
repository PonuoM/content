<?php
/**
 * Several images in one work.
 * The main image stays on `contents`; extra images live in `content_images`.
 *
 * GET  ?content_id=      → [{ id, src, thumb, position }] extra images (not the main one)
 * POST action=add        content_id + (drive_file_id, file_type, file_size) or multipart `file`
 * POST action=remove     image_id
 * POST action=make_main  image_id  → swaps that image with the work's main image
 * POST action=merge      main_id, ids[]  → folds separate image works into one (main_id keeps its id)
 */
require_once __DIR__ . '/../config.php';

const MAX_IMAGES = 50;

function imageRowOut(array $r): array {
    $drive = !empty($r['drive_file_id']);
    $hostOk = !empty($r['file_path']) && file_exists(UPLOAD_DIR . $r['file_path']);
    return [
        'id' => (int)$r['id'],
        'position' => (int)$r['position'],
        'src' => $hostOk ? '/uploads/' . $r['file_path'] : ($drive ? '/backend/content/stream.php?id=' . urlencode($r['drive_file_id']) : null),
        'thumb' => $hostOk ? '/uploads/' . $r['file_path'] : ($drive ? '/backend/content/thumbnail.php?id=' . urlencode($r['drive_file_id']) : null),
        'file_type' => $r['file_type'],
    ];
}

/** The work, checked for edit rights (owner or admin) and that it is an image work. */
function editableImageWork(PDO $db, array $user, int $id): array {
    $st = $db->prepare("SELECT * FROM contents WHERE id = ?");
    $st->execute([$id]);
    $c = $st->fetch();
    if (!$c) jsonError('ไม่พบผลงาน', 404);
    if ((int)$c['creator_id'] !== (int)$user['id'] && $user['role'] !== 'admin') jsonError('คุณไม่มีสิทธิ์แก้ไขผลงานนี้', 403);
    if ($c['work_type'] !== 'image') jsonError('รวมได้เฉพาะผลงานที่เป็นรูปภาพ');
    return $c;
}

function imageCount(PDO $db, int $contentId): int {
    $st = $db->prepare("SELECT COUNT(*) FROM content_images WHERE content_id = ?");
    $st->execute([$contentId]);
    return 1 + (int)$st->fetchColumn();
}

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

if ($method === 'GET') {
    $user = requireAuth();
    $contentId = (int)getParam('content_id', 0);
    if (!$contentId) jsonError('กรุณาระบุผลงาน');
    requireContentAccess($user, $contentId);
    $st = $db->prepare("SELECT * FROM content_images WHERE content_id = ? ORDER BY position, id");
    $st->execute([$contentId]);
    jsonSuccess(array_map('imageRowOut', $st->fetchAll()));
}

if ($method !== 'POST') jsonError('Method not allowed', 405);
$user = requireAuth();
$input = getJsonInput();
if (empty($input)) $input = $_POST;
$action = $input['action'] ?? '';

switch ($action) {
    case 'add': {
        $c = editableImageWork($db, $user, (int)($input['content_id'] ?? 0));
        if (imageCount($db, (int)$c['id']) >= MAX_IMAGES) jsonError('ใส่รูปได้ไม่เกิน ' . MAX_IMAGES . ' รูปต่อผลงาน');

        $driveId = trim((string)($input['drive_file_id'] ?? ''));
        $filePath = null; $type = null; $size = 0;
        if ($driveId !== '') {
            $type = (string)($input['file_type'] ?? '');
            $size = (int)($input['file_size'] ?? 0);
            if (!in_array($type, ALLOWED_IMAGE_TYPES, true)) jsonError('ใส่ได้เฉพาะไฟล์รูปภาพ');
        } elseif (!empty($_FILES['file']) && $_FILES['file']['error'] === UPLOAD_ERR_OK) {
            $f = $_FILES['file'];
            $type = mime_content_type($f['tmp_name']) ?: $f['type'];
            if (!in_array($type, ALLOWED_IMAGE_TYPES, true)) jsonError('ใส่ได้เฉพาะไฟล์รูปภาพ');
            $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION)) ?: 'jpg';
            $filePath = date('Y/m') . '/' . uniqid('content_') . '.' . preg_replace('/[^a-z0-9]/', '', $ext);
            $full = UPLOAD_DIR . $filePath;
            if (!is_dir(dirname($full))) mkdir(dirname($full), 0777, true);
            if (!move_uploaded_file($f['tmp_name'], $full)) jsonError('อัปโหลดไฟล์ไม่สำเร็จ');
            $size = (int)$f['size'];
        } else {
            jsonError('ไม่พบไฟล์');
        }
        $pos = (int)$db->query("SELECT COALESCE(MAX(position), 0) + 1 FROM content_images WHERE content_id = " . (int)$c['id'])->fetchColumn();
        $db->prepare("INSERT INTO content_images (content_id, position, drive_file_id, file_path, file_type, file_size) VALUES (?, ?, ?, ?, ?, ?)")
           ->execute([$c['id'], $pos, $driveId ?: null, $filePath, $type, $size]);
        jsonSuccess(['id' => (int)$db->lastInsertId(), 'image_count' => imageCount($db, (int)$c['id'])], 'เพิ่มรูปแล้ว');
    }

    case 'remove': {
        $st = $db->prepare("SELECT * FROM content_images WHERE id = ?");
        $st->execute([(int)($input['image_id'] ?? 0)]);
        $img = $st->fetch();
        if (!$img) jsonError('ไม่พบรูปนี้', 404);
        editableImageWork($db, $user, (int)$img['content_id']);
        $db->prepare("DELETE FROM content_images WHERE id = ?")->execute([$img['id']]);
        // Host copy only; Drive files are kept (same as deleting a whole work)
        if (!empty($img['file_path']) && file_exists(UPLOAD_DIR . $img['file_path'])) @unlink(UPLOAD_DIR . $img['file_path']);
        jsonSuccess(['image_count' => imageCount($db, (int)$img['content_id'])], 'เอารูปออกแล้ว');
    }

    case 'make_main': {
        $st = $db->prepare("SELECT * FROM content_images WHERE id = ?");
        $st->execute([(int)($input['image_id'] ?? 0)]);
        $img = $st->fetch();
        if (!$img) jsonError('ไม่พบรูปนี้', 404);
        $c = editableImageWork($db, $user, (int)$img['content_id']);
        $mainDrive = $c['backup_drive_id'] ?: ($c['drive_file_id'] ?: null);
        $db->beginTransaction();
        // old main → becomes this extra slot
        $db->prepare("UPDATE content_images SET drive_file_id = ?, file_path = ?, file_type = ?, file_size = ? WHERE id = ?")
           ->execute([$mainDrive, $c['file_path'] ?: null, $c['file_type'], $c['file_size'], $img['id']]);
        // picked image → main
        $db->prepare("UPDATE contents SET drive_file_id = ?, backup_drive_id = ?, drive_view_link = NULL, file_path = ?, file_type = ?, file_size = ?, thumbnail_path = NULL WHERE id = ?")
           ->execute([$img['drive_file_id'], $img['drive_file_id'], $img['file_path'] ?: '', $img['file_type'] ?: $c['file_type'], $img['file_size'], $c['id']]);
        $db->commit();
        jsonSuccess(null, 'ตั้งเป็นรูปหลักแล้ว');
    }

    case 'merge': {
        $mainId = (int)($input['main_id'] ?? 0);
        $ids = array_values(array_unique(array_filter(array_map('intval', (array)($input['ids'] ?? [])))));
        $ids = array_values(array_filter($ids, fn($i) => $i !== $mainId));
        if (!$mainId || !$ids) jsonError('เลือกผลงานอย่างน้อย 2 ชิ้น');
        if (count($ids) + 1 > MAX_IMAGES) jsonError('รวมได้ไม่เกิน ' . MAX_IMAGES . ' รูป');
        $main = editableImageWork($db, $user, $mainId);

        $in = implode(',', array_fill(0, count($ids), '?'));
        $st = $db->prepare("SELECT c.*, (SELECT COUNT(*) FROM tests t WHERE t.content_id = c.id) AS test_cnt FROM contents c WHERE c.id IN ($in)");
        $st->execute($ids);
        $rows = $st->fetchAll();
        if (count($rows) !== count($ids)) jsonError('ไม่พบผลงานบางชิ้น');
        $byId = [];
        foreach ($rows as $r) {
            if ($r['work_type'] !== 'image') jsonError("#{$r['id']} ไม่ใช่รูปภาพ — รวมได้เฉพาะรูปภาพ");
            if ((int)$r['company_id'] !== (int)$main['company_id']) jsonError("#{$r['id']} อยู่คนละบริษัท");
            if ((int)$r['creator_id'] !== (int)$user['id'] && $user['role'] !== 'admin') jsonError("คุณไม่มีสิทธิ์แก้ไข #{$r['id']}", 403);
            if ((int)$r['test_cnt'] > 0) jsonError("#{$r['id']} เคยถูกนำไปทดสอบแล้ว รวมไม่ได้ (ผลทดสอบจะหาย)");
            $byId[(int)$r['id']] = $r;
        }
        if (imageCount($db, $mainId) + count($ids) > MAX_IMAGES) jsonError('รวมแล้วเกิน ' . MAX_IMAGES . ' รูป');

        $db->beginTransaction();
        try {
            $pos = (int)$db->query("SELECT COALESCE(MAX(position), 0) FROM content_images WHERE content_id = $mainId")->fetchColumn();
            $ins = $db->prepare("INSERT INTO content_images (content_id, position, drive_file_id, file_path, file_type, file_size, merged_from) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $views = 0;
            foreach ($ids as $id) {          // keep the order the user picked
                $r = $byId[$id];
                $ins->execute([$mainId, ++$pos, $r['backup_drive_id'] ?: ($r['drive_file_id'] ?: null), $r['file_path'] ?: null, $r['file_type'], $r['file_size'], $id]);
                // its own extra images (if it was already a set) follow it
                $sub = $db->prepare("SELECT * FROM content_images WHERE content_id = ? ORDER BY position, id");
                $sub->execute([$id]);
                foreach ($sub->fetchAll() as $s) {
                    $ins->execute([$mainId, ++$pos, $s['drive_file_id'], $s['file_path'], $s['file_type'], $s['file_size'], $id]);
                }
                $views += (int)$r['view_count'];
            }
            $db->prepare("UPDATE contents SET view_count = view_count + ? WHERE id = ?")->execute([$views, $mainId]);
            // Remove the folded works (files are kept — they now belong to the main work).
            // gallery_items / content_images rows go with them via ON DELETE CASCADE.
            $db->prepare("DELETE FROM download_logs WHERE content_id IN ($in)")->execute($ids);
            $db->prepare("DELETE FROM contents WHERE id IN ($in)")->execute($ids);
            $db->commit();
        } catch (Exception $e) {
            $db->rollBack();
            jsonError('รวมผลงานไม่สำเร็จ: ' . $e->getMessage());
        }
        jsonSuccess(['id' => $mainId, 'image_count' => imageCount($db, $mainId)], 'รวมเป็นผลงานเดียวแล้ว');
    }

    default:
        jsonError('ไม่รู้จักคำสั่งนี้');
}
