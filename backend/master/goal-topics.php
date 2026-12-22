<?php
/**
 * Master Data API - Goal Topics (หัวข้อเป้าหมาย)
 * GET    /api/master/goal-topics.php  - List all active topics
 * POST   /api/master/goal-topics.php  - Create topic (admin)
 * PUT    /api/master/goal-topics.php  - Update topic (admin)
 * DELETE /api/master/goal-topics.php  - Soft delete topic (admin)
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

switch ($method) {
    case 'GET':
        requireAuth();
        $companyId = getCompanyId();
        if ($companyId) {
            $stmt = $db->prepare("SELECT * FROM goal_topics WHERE is_active = 1 AND (company_id = ? OR company_id IS NULL) ORDER BY name");
            $stmt->execute([$companyId]);
        } else {
            $stmt = $db->query("SELECT * FROM goal_topics WHERE is_active = 1 ORDER BY name");
        }
        jsonSuccess($stmt->fetchAll());
        break;

    case 'POST':
        requireRole('admin');
        $input = getJsonInput();
        $name = trim($input['name'] ?? '');
        if (empty($name)) jsonError('กรุณากรอกชื่อหัวข้อ');

        $companyId = isset($input['company_id']) ? (int)$input['company_id'] : null;

        // Check duplicate within scope
        if ($companyId) {
            $check = $db->prepare("SELECT id FROM goal_topics WHERE name = ? AND is_active = 1 AND (company_id = ? OR company_id IS NULL)");
            $check->execute([$name, $companyId]);
        } else {
            $check = $db->prepare("SELECT id FROM goal_topics WHERE name = ? AND is_active = 1");
            $check->execute([$name]);
        }
        if ($existing = $check->fetch()) {
            jsonSuccess(['id' => $existing['id']], 'มีอยู่แล้ว');
            break;
        }

        $stmt = $db->prepare("INSERT INTO goal_topics (name, company_id) VALUES (?, ?)");
        $stmt->execute([$name, $companyId]);
        jsonSuccess(['id' => $db->lastInsertId()], 'เพิ่มหัวข้อสำเร็จ');
        break;

    case 'PUT':
        requireRole('admin');
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        $name = trim($input['name'] ?? '');
        if (!$id || empty($name)) jsonError('กรุณากรอกข้อมูลให้ครบ');
        $stmt = $db->prepare("UPDATE goal_topics SET name = ? WHERE id = ?");
        $stmt->execute([$name, $id]);
        jsonSuccess(null, 'แก้ไขหัวข้อสำเร็จ');
        break;

    case 'DELETE':
        requireRole('admin');
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        if (!$id) jsonError('กรุณาระบุ ID');
        $stmt = $db->prepare("UPDATE goal_topics SET is_active = 0 WHERE id = ?");
        $stmt->execute([$id]);
        jsonSuccess(null, 'ลบหัวข้อสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
