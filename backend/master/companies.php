<?php
/**
 * Companies API
 * GET  /api/master/companies.php       - List all companies
 * POST /api/master/companies.php       - Create a company
 * PUT  /api/master/companies.php?id=   - Update a company
 * DELETE /api/master/companies.php?id= - Delete a company
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

switch ($method) {
    case 'GET':
        $user = requireAuth();
        $rows = $db->query("SELECT id, name, is_active, uses_plant_field, created_at FROM companies ORDER BY name")->fetchAll();
        // Non-admins only get the companies they may switch to
        $rows = array_values(array_filter($rows, fn($r) => canAccessCompany($user, $r['id'])));
        jsonSuccess($rows);
        break;

    case 'POST':
        requireRole('admin');
        $input = getJsonInput();
        $name = trim($input['name'] ?? '');
        if (!$name) jsonError('กรุณาระบุชื่อบริษัท');

        $stmt = $db->prepare("INSERT INTO companies (name) VALUES (?)");
        $stmt->execute([$name]);
        jsonSuccess(['id' => $db->lastInsertId()], 'สร้างบริษัทสำเร็จ');
        break;

    case 'PUT':
        requireRole('admin');
        $id = getParam('id');
        if (!$id) jsonError('Missing id');
        $input = getJsonInput();

        $fields = [];
        $params = [];
        if (isset($input['name'])) { $fields[] = 'name = ?'; $params[] = trim($input['name']); }
        if (isset($input['is_active'])) { $fields[] = 'is_active = ?'; $params[] = (int)$input['is_active']; }

        if (empty($fields)) jsonError('ไม่มีข้อมูลที่ต้องอัปเดต');

        $params[] = $id;
        $db->prepare("UPDATE companies SET " . implode(', ', $fields) . " WHERE id = ?")->execute($params);
        jsonSuccess(null, 'อัปเดตสำเร็จ');
        break;

    case 'DELETE':
        requireRole('admin');
        $id = getParam('id');
        if (!$id) jsonError('Missing id');
        $db->prepare("DELETE FROM companies WHERE id = ?")->execute([$id]);
        jsonSuccess(null, 'ลบสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
