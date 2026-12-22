<?php
/**
 * Content Types API — แยกต่อบริษัท (company_id) เสมอ ไม่มีรายการกลางที่ใช้ร่วมกันแล้ว
 * GET    /backend/master/content-types.php   - List types of current company (any logged-in user)
 * POST   /backend/master/content-types.php   - Create type   (admin / manage_data)
 * PUT    /backend/master/content-types.php   - Rename type   (admin / manage_data)
 * DELETE /backend/master/content-types.php   - Deactivate    (admin / manage_data)
 *
 * Requires database/migration-content-types-per-company.sql (UNIQUE(company_id, name) + copies
 * of the old global rows into every company).
 */
require_once __DIR__ . '/../config.php';

$db = getDB();
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $companyId = getScopedCompanyId();
        if (!$companyId) jsonSuccess([]);

        // Usage count = how many clips of this company use the type (content_type is stored by name)
        $stmt = $db->prepare("
            SELECT ct.id, ct.name, ct.created_at,
                   (SELECT COUNT(*) FROM contents c WHERE c.company_id = ct.company_id AND c.content_type = ct.name) AS usage_count
            FROM content_types ct
            WHERE ct.is_active = 1 AND ct.company_id = ?
            ORDER BY ct.name ASC");
        $stmt->execute([$companyId]);
        jsonSuccess($stmt->fetchAll());
        break;

    case 'POST':
        $user = requireManageData();
        $input = getJsonInput();

        // ── Merge: several types (+ all their clips) → one target type (existing or new name)
        if (($input['action'] ?? '') === 'merge') {
            $companyId = getScopedCompanyId($user);
            if (!$companyId) jsonError('กรุณาเลือกบริษัทก่อน');
            $ids = array_values(array_filter(array_map('intval', (array)($input['ids'] ?? []))));
            $target = trim($input['target_name'] ?? '');
            if (!$ids) jsonError('กรุณาเลือกประเภทที่จะรวม');
            if ($target === '') jsonError('กรุณาระบุชื่อประเภทปลายทาง');

            $in = implode(',', array_fill(0, count($ids), '?'));
            $src = $db->prepare("SELECT id, name FROM content_types WHERE company_id = ? AND is_active = 1 AND id IN ($in)");
            $src->execute(array_merge([$companyId], $ids));
            $sources = $src->fetchAll();
            if (!$sources) jsonError('ไม่พบประเภทที่เลือกในบริษัท', 404);

            $db->beginTransaction();
            try {
                // Make sure the target exists & is active (reuse / reactivate / create)
                $t = $db->prepare("SELECT id, is_active FROM content_types WHERE company_id = ? AND name = ?");
                $t->execute([$companyId, $target]);
                if ($row = $t->fetch()) {
                    $targetId = (int)$row['id'];
                    if ((int)$row['is_active'] === 0) {
                        $db->prepare("UPDATE content_types SET is_active = 1 WHERE id = ?")->execute([$targetId]);
                    }
                } else {
                    $db->prepare("INSERT INTO content_types (name, company_id, created_by) VALUES (?, ?, ?)")
                       ->execute([$target, $companyId, $user['id']]);
                    $targetId = (int)$db->lastInsertId();
                }

                $moved = 0;
                $updClips = $db->prepare("UPDATE contents SET content_type = ? WHERE company_id = ? AND content_type = ?");
                $retire   = $db->prepare("UPDATE content_types SET is_active = 0 WHERE id = ?");
                foreach ($sources as $s) {
                    if ((int)$s['id'] === $targetId) continue;
                    $updClips->execute([$target, $companyId, $s['name']]);
                    $moved += $updClips->rowCount();
                    $retire->execute([$s['id']]);
                }
                $db->commit();
            } catch (Throwable $e) {
                $db->rollBack();
                jsonError('รวมประเภทไม่สำเร็จ: ' . $e->getMessage(), 500);
            }
            jsonSuccess(['target_id' => $targetId, 'moved' => $moved], "รวมเป็น \"$target\" แล้ว ($moved ผลงาน)");
        }

        $name = trim($input['name'] ?? '');
        if ($name === '') jsonError('กรุณาระบุชื่อประเภทคอนเทนต์');
        $companyId = getScopedCompanyId($user);
        if (!$companyId) jsonError('กรุณาเลือกบริษัทก่อน');

        $check = $db->prepare("SELECT id, is_active FROM content_types WHERE name = ? AND company_id = ?");
        $check->execute([$name, $companyId]);
        if ($existing = $check->fetch()) {
            if ((int)$existing['is_active'] === 1) jsonError('มีประเภทนี้อยู่แล้ว');
            // Re-activate a previously deleted type instead of creating a duplicate
            $db->prepare("UPDATE content_types SET is_active = 1 WHERE id = ?")->execute([$existing['id']]);
            jsonSuccess(['id' => $existing['id'], 'name' => $name], 'เพิ่มประเภทคอนเทนต์สำเร็จ');
        }

        $stmt = $db->prepare("INSERT INTO content_types (name, company_id, created_by) VALUES (?, ?, ?)");
        $stmt->execute([$name, $companyId, $user['id']]);
        jsonSuccess(['id' => $db->lastInsertId(), 'name' => $name], 'เพิ่มประเภทคอนเทนต์สำเร็จ');
        break;

    case 'PUT':
        $user = requireManageData();
        $input = getJsonInput();
        $id   = $input['id'] ?? null;
        $name = trim($input['name'] ?? '');
        if (!$id || $name === '') jsonError('ข้อมูลไม่ครบ');
        $companyId = getScopedCompanyId($user);

        $cur = $db->prepare("SELECT id, name, company_id FROM content_types WHERE id = ? AND company_id = ?");
        $cur->execute([$id, $companyId]);
        $row = $cur->fetch();
        if (!$row) jsonError('ไม่พบประเภทนี้ในบริษัท', 404);
        if ($row['name'] === $name) jsonSuccess(null, 'แก้ไขสำเร็จ');

        $dup = $db->prepare("SELECT id FROM content_types WHERE name = ? AND company_id = ? AND id <> ? AND is_active = 1");
        $dup->execute([$name, $companyId, $id]);
        if ($dup->fetch()) jsonError('มีชื่อประเภทนี้อยู่แล้ว');

        $db->beginTransaction();
        try {
            // Free the name if an inactive row of the same company holds it (UNIQUE(company_id, name))
            $db->prepare("DELETE FROM content_types WHERE name = ? AND company_id = ? AND is_active = 0")->execute([$name, $companyId]);
            $db->prepare("UPDATE content_types SET name = ? WHERE id = ?")->execute([$name, $id]);
            // Clips store the type by name — rename them too so filters/reports stay consistent
            $db->prepare("UPDATE contents SET content_type = ? WHERE company_id = ? AND content_type = ?")
               ->execute([$name, $companyId, $row['name']]);
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            jsonError('แก้ไขไม่สำเร็จ: ' . $e->getMessage(), 500);
        }
        jsonSuccess(null, 'แก้ไขสำเร็จ');
        break;

    case 'DELETE':
        $user = requireManageData();
        $input = getJsonInput();
        $id = $input['id'] ?? null;
        if (!$id) jsonError('กรุณาระบุ ID');
        $companyId = getScopedCompanyId($user);

        $stmt = $db->prepare("UPDATE content_types SET is_active = 0 WHERE id = ? AND company_id = ?");
        $stmt->execute([$id, $companyId]);
        if ($stmt->rowCount() === 0) jsonError('ไม่พบประเภทนี้ในบริษัท', 404);
        jsonSuccess(null, 'ลบสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
