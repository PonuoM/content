<?php
/**
 * Galleries — YouTube-style playlists of works
 *
 * GET    ?                         galleries of the company (newest first)   [&owner=me]
 * GET    ?id=5                     one gallery (items come from list.php?gallery_id=5)
 * GET    ?content_id=9             my galleries + whether each one holds content 9  ("save to" dialog)
 * POST   {action:'create', name, description?, content_ids?[]}
 * POST   {action:'add',    gallery_id, content_ids[]}
 * POST   {action:'remove', gallery_id, content_id}
 * PUT    {id, name, description?}
 * DELETE {id}
 * Editing: the gallery owner or an admin.
 */
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'];
$companyId = getCompanyId();

// Same thumbnail rules as content/list.php
function coverUrl(?array $c): ?string {
    if (!$c) return null;
    if (!empty($c['thumbnail_path'])) return '/uploads/' . $c['thumbnail_path'];
    if ($c['work_type'] === 'image') {
        if (!empty($c['file_path']) && file_exists(UPLOAD_DIR . $c['file_path'])) return '/uploads/' . $c['file_path'];
        if (!empty($c['backup_drive_id'])) return '/backend/content/thumbnail.php?id=' . $c['backup_drive_id'];
    }
    return null;
}

function loadGallery(PDO $db, int $id): ?array {
    $s = $db->prepare("SELECT * FROM galleries WHERE id = ?");
    $s->execute([$id]);
    return $s->fetch() ?: null;
}

function canEdit(array $g, array $user): bool {
    return (int)$g['owner_id'] === (int)$user['id'] || $user['role'] === 'admin';
}

function addItems(PDO $db, int $galleryId, array $contentIds, array $user): int {
    $ids = array_values(array_unique(array_filter(array_map('intval', $contentIds))));
    foreach ($ids as $cid) requireContentAccess($user, $cid);
    if (!$ids) return 0;
    $s = $db->prepare("SELECT COALESCE(MAX(position), 0) FROM gallery_items WHERE gallery_id = ?");
    $s->execute([$galleryId]);
    $pos = (int)$s->fetchColumn();
    $ins = $db->prepare("INSERT IGNORE INTO gallery_items (gallery_id, content_id, position) VALUES (?, ?, ?)");
    $n = 0;
    foreach ($ids as $cid) { $ins->execute([$galleryId, $cid, ++$pos]); $n += $ins->rowCount(); }
    $db->prepare("UPDATE galleries SET updated_at = NOW() WHERE id = ?")->execute([$galleryId]);
    return $n;
}

function decorate(PDO $db, array $rows): array {
    if (!$rows) return [];
    $first = $db->prepare("SELECT c.work_type, c.thumbnail_path, c.file_path, c.backup_drive_id
        FROM gallery_items gi JOIN contents c ON c.id = gi.content_id
        WHERE gi.gallery_id = ? ORDER BY gi.position, gi.added_at LIMIT 1");
    foreach ($rows as &$g) {
        $first->execute([$g['id']]);
        $g['cover_url'] = coverUrl($first->fetch() ?: null);
        $g['item_count'] = (int)$g['item_count'];
        $g['id'] = (int)$g['id'];
        $g['owner_id'] = (int)$g['owner_id'];
    }
    unset($g);
    return $rows;
}

$baseSelect = "SELECT g.*, u.display_name AS owner_name, u.avatar AS owner_avatar,
        (SELECT COUNT(*) FROM gallery_items gi WHERE gi.gallery_id = g.id) AS item_count,
        (SELECT SUM(c.work_type = 'video') FROM gallery_items gi JOIN contents c ON c.id = gi.content_id WHERE gi.gallery_id = g.id) AS video_count
    FROM galleries g LEFT JOIN users u ON u.id = g.owner_id";

switch ($method) {
    case 'GET':
        if ($id = (int)getParam('id', 0)) {
            $s = $db->prepare("$baseSelect WHERE g.id = ?");
            $s->execute([$id]);
            $g = $s->fetch();
            if (!$g || ($companyId && $g['company_id'] && (int)$g['company_id'] !== $companyId)) jsonError('ไม่พบแกลเลอรี่', 404);
            $g = decorate($db, [$g])[0];
            $g['can_edit'] = canEdit($g, $user);
            jsonSuccess($g);
        }

        $where = ['1=1']; $params = [];
        if ($companyId) { $where[] = 'g.company_id = ?'; $params[] = $companyId; }

        // "Save to gallery" dialog: my galleries (admins: all) and whether the work is in each
        if ($contentId = (int)getParam('content_id', 0)) {
            if ($user['role'] !== 'admin') { $where[] = 'g.owner_id = ?'; $params[] = (int)$user['id']; }
            $s = $db->prepare("SELECT g.id, g.name, g.owner_id,
                    EXISTS(SELECT 1 FROM gallery_items gi WHERE gi.gallery_id = g.id AND gi.content_id = ?) AS has_item,
                    (SELECT COUNT(*) FROM gallery_items gi WHERE gi.gallery_id = g.id) AS item_count
                FROM galleries g WHERE " . implode(' AND ', $where) . " ORDER BY g.updated_at DESC");
            $s->execute(array_merge([$contentId], $params));
            $rows = array_map(fn($r) => ['id' => (int)$r['id'], 'name' => $r['name'], 'has_item' => (bool)$r['has_item'], 'item_count' => (int)$r['item_count'], 'owner_id' => (int)$r['owner_id']], $s->fetchAll());
            jsonSuccess($rows);
        }

        if (getParam('owner') === 'me') { $where[] = 'g.owner_id = ?'; $params[] = (int)$user['id']; }
        elseif ($ownerId = (int)getParam('owner_id', 0)) { $where[] = 'g.owner_id = ?'; $params[] = $ownerId; }
        $s = $db->prepare("$baseSelect WHERE " . implode(' AND ', $where) . " ORDER BY g.updated_at DESC LIMIT 200");
        $s->execute($params);
        jsonSuccess(decorate($db, $s->fetchAll()));
        break;

    case 'POST':
        $in = getJsonInput();
        $action = $in['action'] ?? '';

        if ($action === 'create') {
            $name = trim((string)($in['name'] ?? ''));
            if ($name === '' || mb_strlen($name) > 200) jsonError('กรุณาตั้งชื่อแกลเลอรี่ (ไม่เกิน 200 ตัวอักษร)');
            foreach ((array)($in['content_ids'] ?? []) as $cid) requireContentAccess($user, $cid);   // before creating anything
            $db->prepare("INSERT INTO galleries (company_id, owner_id, name, description) VALUES (?, ?, ?, ?)")
               ->execute([$companyId ?: ($user['company_id'] ?? null), $user['id'], $name, trim((string)($in['description'] ?? '')) ?: null]);
            $gid = (int)$db->lastInsertId();
            $added = addItems($db, $gid, (array)($in['content_ids'] ?? []), $user);
            jsonSuccess(['id' => $gid, 'added' => $added], 'สร้างแกลเลอรี่แล้ว');
        }

        $g = loadGallery($db, (int)($in['gallery_id'] ?? 0));
        if (!$g) jsonError('ไม่พบแกลเลอรี่', 404);
        if (!canEdit($g, $user)) jsonError('แก้ไขได้เฉพาะเจ้าของแกลเลอรี่หรือแอดมิน', 403);

        if ($action === 'add') {
            $n = addItems($db, (int)$g['id'], (array)($in['content_ids'] ?? []), $user);
            jsonSuccess(['added' => $n], "เพิ่มเข้าแกลเลอรี่แล้ว");
        }
        if ($action === 'remove') {
            $db->prepare("DELETE FROM gallery_items WHERE gallery_id = ? AND content_id = ?")->execute([$g['id'], (int)($in['content_id'] ?? 0)]);
            $db->prepare("UPDATE galleries SET updated_at = NOW() WHERE id = ?")->execute([$g['id']]);
            jsonSuccess(null, 'นำออกจากแกลเลอรี่แล้ว');
        }
        jsonError('action ไม่ถูกต้อง');
        break;

    case 'PUT':
        $in = getJsonInput();
        $g = loadGallery($db, (int)($in['id'] ?? 0));
        if (!$g) jsonError('ไม่พบแกลเลอรี่', 404);
        if (!canEdit($g, $user)) jsonError('แก้ไขได้เฉพาะเจ้าของแกลเลอรี่หรือแอดมิน', 403);
        $name = trim((string)($in['name'] ?? $g['name']));
        if ($name === '' || mb_strlen($name) > 200) jsonError('กรุณาตั้งชื่อแกลเลอรี่ (ไม่เกิน 200 ตัวอักษร)');
        $desc = array_key_exists('description', $in) ? (trim((string)$in['description']) ?: null) : $g['description'];
        $db->prepare("UPDATE galleries SET name = ?, description = ? WHERE id = ?")->execute([$name, $desc, $g['id']]);
        jsonSuccess(null, 'บันทึกแล้ว');
        break;

    case 'DELETE':
        $in = getJsonInput();
        $g = loadGallery($db, (int)($in['id'] ?? 0));
        if (!$g) jsonError('ไม่พบแกลเลอรี่', 404);
        if (!canEdit($g, $user)) jsonError('ลบได้เฉพาะเจ้าของแกลเลอรี่หรือแอดมิน', 403);
        $db->prepare("DELETE FROM galleries WHERE id = ?")->execute([$g['id']]);   // items go with it (ON DELETE CASCADE)
        jsonSuccess(null, 'ลบแกลเลอรี่แล้ว (ผลงานยังอยู่ครบ)');
        break;

    default:
        jsonError('Method not allowed', 405);
}
