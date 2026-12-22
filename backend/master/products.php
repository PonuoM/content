<?php
/**
 * Master Data API - Products (Many-to-many with Plants)
 * GET    /api/master/products.php           - List all products (with plants)
 * POST   /api/master/products.php           - Create product
 * PUT    /api/master/products.php           - Update product
 * DELETE /api/master/products.php           - Delete (deactivate) product
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$db = getDB();

switch ($method) {
    case 'GET':
        $companyId = getScopedCompanyId();
        if ($companyId) {
            $stmt = $db->prepare("SELECT pr.*, (SELECT COUNT(*) FROM contents c WHERE c.product_id = pr.id) AS usage_count
                FROM products pr WHERE pr.is_active = 1 AND pr.company_id = ? ORDER BY pr.name");
            $stmt->execute([$companyId]);
        } else {
            $stmt = $db->query("SELECT pr.* FROM products pr WHERE pr.is_active = 1 ORDER BY pr.name");
        }
        $products = $stmt->fetchAll();

        // Attach plant names for each product
        $ppStmt = $db->query("SELECT pp.product_id, p.id as plant_id, p.name as plant_name 
            FROM product_plants pp 
            JOIN plants p ON pp.plant_id = p.id 
            ORDER BY p.name");
        $allPP = $ppStmt->fetchAll();

        $plantMap = [];
        foreach ($allPP as $row) {
            $plantMap[$row['product_id']][] = ['id' => $row['plant_id'], 'name' => $row['plant_name']];
        }

        foreach ($products as &$pr) {
            $pr['plants'] = $plantMap[$pr['id']] ?? [];
            // Legacy compat
            $pr['plant_name'] = implode(', ', array_column($pr['plants'], 'name'));
        }
        unset($pr);

        jsonSuccess($products);
        break;

    case 'POST':
        $user = requireManageData();
        $input = getJsonInput();
        $name = trim($input['name'] ?? '');
        $plantIds = $input['plant_ids'] ?? [];
        // Legacy: accept single plant_id too
        if (empty($plantIds) && !empty($input['plant_id'])) {
            $plantIds = [$input['plant_id']];
        }

        if (empty($name)) jsonError('กรุณากรอกชื่อสินค้า');

        $companyId = getScopedCompanyId($user);
        if (!$companyId) jsonError('กรุณาเลือกบริษัทก่อน');

        // Check duplicate — within this company only
        $check = $db->prepare("SELECT id FROM products WHERE name = ? AND is_active = 1 AND company_id = ?");
        $check->execute([$name, $companyId]);
        if ($check->fetch()) jsonError('มีสินค้าชื่อนี้อยู่แล้ว');
        $stmt = $db->prepare("INSERT INTO products (name, company_id) VALUES (?, ?)");
        $stmt->execute([$name, $companyId]);
        $newId = $db->lastInsertId();

        // Link to plants
        if (!empty($plantIds)) {
            $ins = $db->prepare("INSERT IGNORE INTO product_plants (product_id, plant_id) VALUES (?, ?)");
            foreach ($plantIds as $pid) { $ins->execute([$newId, $pid]); }
        }

        jsonSuccess(['id' => $newId], 'เพิ่มสินค้าสำเร็จ');
        break;

    case 'PUT':
        $user = requireManageData();
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        $name = trim($input['name'] ?? '');
        $plantIds = $input['plant_ids'] ?? [];
        if (!$id || empty($name)) jsonError('กรุณากรอกข้อมูลให้ครบ');
        $companyId = getScopedCompanyId($user);
        $own = $db->prepare("SELECT id FROM products WHERE id = ? AND company_id = ?");
        $own->execute([$id, $companyId]);
        if (!$own->fetch()) jsonError('ไม่พบสินค้านี้ในบริษัท', 404);
        $dup = $db->prepare("SELECT id FROM products WHERE name = ? AND is_active = 1 AND company_id = ? AND id <> ?");
        $dup->execute([$name, $companyId, $id]);
        if ($dup->fetch()) jsonError('มีสินค้าชื่อนี้อยู่แล้ว');

        $stmt = $db->prepare("UPDATE products SET name = ? WHERE id = ?");
        $stmt->execute([$name, $id]);

        // Update plant links
        $db->prepare("DELETE FROM product_plants WHERE product_id = ?")->execute([$id]);
        if (!empty($plantIds)) {
            $ins = $db->prepare("INSERT IGNORE INTO product_plants (product_id, plant_id) VALUES (?, ?)");
            foreach ($plantIds as $pid) { $ins->execute([$id, $pid]); }
        }

        jsonSuccess(null, 'แก้ไขสินค้าสำเร็จ');
        break;

    case 'DELETE':
        $user = requireManageData();
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        if (!$id) jsonError('กรุณาระบุ ID');
        $stmt = $db->prepare("UPDATE products SET is_active = 0 WHERE id = ? AND company_id = ?");
        $stmt->execute([$id, getScopedCompanyId($user)]);
        if ($stmt->rowCount() === 0) jsonError('ไม่พบสินค้านี้ในบริษัท', 404);
        jsonSuccess(null, 'ลบสินค้าสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
