<?php
/**
 * Master Data API - Plants
 * GET    /api/master/plants.php       - List all plants
 * POST   /api/master/plants.php       - Create plant (admin / manage_data) — scoped per company
 * PUT    /api/master/plants.php       - Update plant
 * DELETE /api/master/plants.php       - Delete (deactivate) plant
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

switch ($method) {
    case 'GET':
        $companyId = getScopedCompanyId();
        if ($companyId) {
            $stmt = $db->prepare("SELECT p.*,
                    (SELECT COUNT(*) FROM contents c WHERE c.plant_id = p.id) AS usage_count,
                    (SELECT COUNT(*) FROM product_plants pp JOIN products pr ON pr.id = pp.product_id AND pr.is_active = 1 WHERE pp.plant_id = p.id) AS product_count
                FROM plants p WHERE p.is_active = 1 AND p.company_id = ? ORDER BY p.name");
            $stmt->execute([$companyId]);
        } else {
            $stmt = $db->query("SELECT * FROM plants WHERE is_active = 1 ORDER BY name");
        }
        jsonSuccess($stmt->fetchAll());
        break;

    case 'POST':
        $user = requireManageData();
        $input = getJsonInput();
        $name = trim($input['name'] ?? '');
        if (empty($name)) jsonError('กรุณากรอกชื่อพืช');
        $companyId = getScopedCompanyId($user);
        if (!$companyId) jsonError('กรุณาเลือกบริษัทก่อน');
        // Check duplicate — within this company only
        $check = $db->prepare("SELECT id FROM plants WHERE name = ? AND is_active = 1 AND company_id = ?");
        $check->execute([$name, $companyId]);
        if ($check->fetch()) jsonError('มีพืชชื่อนี้อยู่แล้ว');
        $stmt = $db->prepare("INSERT INTO plants (name, company_id) VALUES (?, ?)");
        $stmt->execute([$name, $companyId]);
        jsonSuccess(['id' => $db->lastInsertId()], 'เพิ่มพืชสำเร็จ');
        break;

    case 'PUT':
        $user = requireManageData();
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        $name = trim($input['name'] ?? '');
        if (!$id || empty($name)) jsonError('กรุณากรอกข้อมูลให้ครบ');
        $companyId = getScopedCompanyId($user);
        $dup = $db->prepare("SELECT id FROM plants WHERE name = ? AND is_active = 1 AND company_id = ? AND id <> ?");
        $dup->execute([$name, $companyId, $id]);
        if ($dup->fetch()) jsonError('มีพืชชื่อนี้อยู่แล้ว');
        $own = $db->prepare("SELECT id FROM plants WHERE id = ? AND company_id = ?");
        $own->execute([$id, $companyId]);
        if (!$own->fetch()) jsonError('ไม่พบพืชนี้ในบริษัท', 404);
        $stmt = $db->prepare("UPDATE plants SET name = ? WHERE id = ?");
        $stmt->execute([$name, $id]);
        jsonSuccess(null, 'แก้ไขพืชสำเร็จ');
        break;

    case 'DELETE':
        $user = requireManageData();
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        if (!$id) jsonError('กรุณาระบุ ID');
        $stmt = $db->prepare("UPDATE plants SET is_active = 0 WHERE id = ? AND company_id = ?");
        $stmt->execute([$id, getScopedCompanyId($user)]);
        if ($stmt->rowCount() === 0) jsonError('ไม่พบพืชนี้ในบริษัท', 404);
        jsonSuccess(null, 'ลบพืชสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
