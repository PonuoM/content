<?php
/**
 * Public "channel" header for one creator (like a YouTube channel page):
 * name, avatar, role, company, joined date and totals. The clip grid itself
 * comes from list.php?creator_id=…, galleries from galleries.php.
 * GET /backend/content/channel.php?id=<user id>
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') jsonError('Method not allowed', 405);

requireAuth();
$db = getDB();
$id = (int)getParam('id', 0);
if (!$id) jsonError('กรุณาระบุผู้สร้าง');

// Never expose credentials / e-mail: pick public columns only
$s = $db->prepare("SELECT u.id, u.username, u.display_name, u.avatar, u.role, u.company_id, u.is_active, u.created_at,
        co.name AS company_name
    FROM users u LEFT JOIN companies co ON co.id = u.company_id WHERE u.id = ?");
$s->execute([$id]);
$u = $s->fetch();
if (!$u) jsonError('ไม่พบผู้สร้างนี้', 404);

$companyId = getCompanyId();
$companySql = $companyId ? ' AND c.company_id = ?' : '';
$params = $companyId ? [$id, $companyId] : [$id];

$s = $db->prepare("SELECT COUNT(*) AS uploads,
        COALESCE(SUM(c.view_count), 0) AS views,
        SUM(c.work_type = 'video') AS videos,
        SUM(c.work_type = 'image') AS images,
        SUM(c.work_type = 'document') AS documents,
        MIN(c.created_at) AS first_upload,
        MAX(c.created_at) AS last_upload
    FROM contents c WHERE c.creator_id = ?$companySql");
$s->execute($params);
$t = $s->fetch();

$gSql = $companyId ? ' AND g.company_id = ?' : '';
$s = $db->prepare("SELECT COUNT(*) FROM galleries g WHERE g.owner_id = ?$gSql");
$s->execute($params);

jsonSuccess([
    'id' => (int)$u['id'],
    'username' => $u['username'],
    'display_name' => $u['display_name'],
    'avatar' => $u['avatar'],
    'role' => $u['role'],
    'company_name' => $u['company_name'],
    'is_active' => (bool)$u['is_active'],
    'joined_at' => $u['created_at'],
    'uploads' => (int)$t['uploads'],
    'views' => (int)$t['views'],
    'videos' => (int)$t['videos'],
    'images' => (int)$t['images'],
    'documents' => (int)$t['documents'],
    'first_upload' => $t['first_upload'],
    'last_upload' => $t['last_upload'],
    'galleries' => (int)$s->fetchColumn(),
]);
