<?php
/**
 * Master Data API - Pages (Social Media)
 * GET    /api/master/pages.php   - List all pages
 * POST   /api/master/pages.php   - Create page
 * PUT    /api/master/pages.php   - Update page
 * DELETE /api/master/pages.php   - Delete (deactivate) page
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

switch ($method) {
    case 'GET':
        $companyId = getCompanyId();
        if ($companyId) {
            $stmt = $db->prepare("SELECT * FROM pages WHERE is_active = 1 AND company_id = ? ORDER BY name");
            $stmt->execute([$companyId]);
        } else {
            $stmt = $db->query("SELECT * FROM pages WHERE is_active = 1 ORDER BY name");
        }
        jsonSuccess($stmt->fetchAll());
        break;

    case 'POST':
        requireRole('admin');
        $input = getJsonInput();
        $name = trim($input['name'] ?? '');
        $platform = trim($input['platform'] ?? '');
        if (empty($name)) jsonError('กรุณากรอกชื่อเพจ');
        $companyId = $input['company_id'] ?? null;
        $stmt = $db->prepare("INSERT INTO pages (name, platform, company_id) VALUES (?, ?, ?)");
        $stmt->execute([$name, $platform, $companyId]);
        jsonSuccess(['id' => $db->lastInsertId()], 'เพิ่มเพจสำเร็จ');
        break;

    case 'PUT':
        requireRole('admin');
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        $name = trim($input['name'] ?? '');
        $platform = trim($input['platform'] ?? '');
        if (!$id || empty($name)) jsonError('กรุณากรอกข้อมูลให้ครบ');
        $stmt = $db->prepare("UPDATE pages SET name = ?, platform = ? WHERE id = ?");
        $stmt->execute([$name, $platform, $id]);
        jsonSuccess(null, 'แก้ไขเพจสำเร็จ');
        break;

    case 'DELETE':
        requireRole('admin');
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        if (!$id) jsonError('กรุณาระบุ ID');
        $stmt = $db->prepare("UPDATE pages SET is_active = 0 WHERE id = ?");
        $stmt->execute([$id]);
        jsonSuccess(null, 'ลบเพจสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
