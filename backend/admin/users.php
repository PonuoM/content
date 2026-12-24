<?php
/**
 * User Management API (Admin only)
 * GET    /api/admin/users.php         - List all users
 * POST   /api/admin/users.php         - Create user
 * PUT    /api/admin/users.php         - Update user
 * DELETE /api/admin/users.php         - Deactivate user
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];

// All actions require admin
$currentUser = requireRole('admin');

$db = getDB();

/** Replace the extra companies a user may switch to (their own company is always allowed). */
function saveExtraCompanies(PDO $db, int $userId, array $ids): void {
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    $db->prepare("DELETE FROM user_companies WHERE user_id = ?")->execute([$userId]);
    $ins = $db->prepare("INSERT INTO user_companies (user_id, company_id)
        SELECT u.id, c.id FROM users u JOIN companies c ON c.id = ? AND c.is_active = 1
        WHERE u.id = ? AND (u.company_id IS NULL OR u.company_id <> c.id)");
    foreach ($ids as $cid) $ins->execute([$cid, $userId]);
}

// Default permissions per role
function getDefaultPermissions(string $role): array {
    switch ($role) {
        case 'admin':
            return ['dashboard','my_clips','all_clips','active_tests','results','reports','manage_data','manage_team','manage_companies'];
        case 'tester':
            return ['dashboard','all_clips','active_tests','results','reports'];
        case 'creator':
        default:
            return ['dashboard','my_clips','all_clips','reports'];
    }
}

// Employee management is scoped to the currently selected company — an admin
// only ever sees/manages/creates users within their own company here.
$companyId = getCompanyId();

switch ($method) {
    case 'GET':
        if ($companyId) {
            $stmt = $db->prepare("SELECT id, username, display_name, email, role, permissions, company_id, gmail, is_active, created_at, updated_at FROM users WHERE company_id = ? ORDER BY id ASC");
            $stmt->execute([$companyId]);
        } else {
            $stmt = $db->query("SELECT id, username, display_name, email, role, permissions, company_id, gmail, is_active, created_at, updated_at FROM users ORDER BY id ASC");
        }
        $users = $stmt->fetchAll();

        $extra = [];
        foreach ($db->query("SELECT user_id, company_id FROM user_companies ORDER BY company_id") as $r) {
            $extra[(int)$r['user_id']][] = (int)$r['company_id'];
        }

        // Parse permissions JSON & add defaults
        foreach ($users as &$u) {
            $u['extra_company_ids'] = $extra[(int)$u['id']] ?? [];
            $u['permissions'] = $u['permissions'] ? json_decode($u['permissions'], true) : null;
            $u['effective_permissions'] = $u['permissions'] ?? getDefaultPermissions($u['role']);
        }
        unset($u);

        jsonSuccess($users);
        break;

    case 'POST':
        $input = getJsonInput();
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $displayName = trim($input['display_name'] ?? '');
        $role = $input['role'] ?? 'creator';
        $permissions = $input['permissions'] ?? null;

        if (!$username || !$password || !$displayName) {
            jsonError('กรุณากรอก username, password, display_name');
        }
        if (!in_array($role, ['creator','tester','admin'])) {
            jsonError('role ไม่ถูกต้อง');
        }

        // Check duplicate
        $stmt = $db->prepare("SELECT id FROM users WHERE username = ?");
        $stmt->execute([$username]);
        if ($stmt->fetch()) {
            jsonError('username นี้ถูกใช้แล้ว');
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        // If no custom permissions, save defaults to DB
        $effectivePerms = $permissions ?? getDefaultPermissions($role);
        $permJson = json_encode($effectivePerms);
        // New employees always belong to the admin's own (currently selected) company —
        // client-supplied company_id is ignored so an admin can't plant a user in
        // another company just by knowing its id.

        try {
            $defaultGmail = 'prima.thanu.s@gmail.com';
            $stmt = $db->prepare("INSERT INTO users (username, password_hash, display_name, role, permissions, company_id, gmail) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$username, $hash, $displayName, $role, $permJson, $companyId, $defaultGmail]);
            $newId = (int)$db->lastInsertId();
            if (!empty($input['extra_company_ids'])) saveExtraCompanies($db, $newId, (array)$input['extra_company_ids']);
            jsonSuccess(['id' => $newId], 'สร้าง user สำเร็จ');
        } catch (PDOException $e) {
            jsonError('DB Error: ' . $e->getMessage(), 500);
        }
        break;

    case 'PUT':
        $input = getJsonInput();
        $userId = $input['id'] ?? null;
        if (!$userId) jsonError('กรุณาระบุ id');

        $stmt = $db->prepare("SELECT * FROM users WHERE id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        if (!$user) jsonError('ไม่พบ user', 404);
        if ($companyId && (int)$user['company_id'] !== (int)$companyId) {
            jsonError('ไม่มีสิทธิ์แก้ไข user บริษัทอื่น', 403);
        }

        $sets = [];
        $params = [];

        if (isset($input['display_name']) && trim($input['display_name'])) {
            $sets[] = "display_name = ?";
            $params[] = trim($input['display_name']);
        }
        if (isset($input['role']) && in_array($input['role'], ['creator','tester','admin'])) {
            $sets[] = "role = ?";
            $params[] = $input['role'];
        }
        if (array_key_exists('permissions', $input)) {
            $sets[] = "permissions = ?";
            $params[] = $input['permissions'] ? json_encode($input['permissions']) : null;
        }
        if (isset($input['is_active'])) {
            $sets[] = "is_active = ?";
            $params[] = $input['is_active'] ? 1 : 0;
        }
        if (isset($input['password']) && $input['password']) {
            $sets[] = "password_hash = ?";
            $params[] = password_hash($input['password'], PASSWORD_DEFAULT);
        }
        // Move the employee to another company. Admins can already switch to any
        // company, so any admin may move a user — target must be an active company.
        if (isset($input['company_id']) && (int)$input['company_id'] !== (int)$user['company_id']) {
            $stmt = $db->prepare("SELECT id FROM companies WHERE id = ? AND is_active = 1");
            $stmt->execute([(int)$input['company_id']]);
            if (!$stmt->fetch()) jsonError('ไม่พบบริษัทปลายทาง');
            $sets[] = "company_id = ?";
            $params[] = (int)$input['company_id'];
        }

        $hasExtra = array_key_exists('extra_company_ids', $input);
        if (empty($sets) && !$hasExtra) {
            jsonError('ไม่มีข้อมูลที่ต้องอัปเดต');
        }

        $db->beginTransaction();
        try {
            if ($sets) {
                $params[] = $userId;
                $sql = "UPDATE users SET " . implode(', ', $sets) . " WHERE id = ?";
                $db->prepare($sql)->execute($params);
            }
            // After the update above, so a move to another company is already in place
            if ($hasExtra) saveExtraCompanies($db, (int)$userId, (array)$input['extra_company_ids']);
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            jsonError('บันทึกไม่สำเร็จ: ' . $e->getMessage(), 500);
        }

        jsonSuccess(null, 'อัปเดต user สำเร็จ');
        break;

    case 'DELETE':
        $input = getJsonInput();
        $userId = $input['id'] ?? null;
        if (!$userId) jsonError('กรุณาระบุ id');
        if ($userId == $currentUser['id']) jsonError('ไม่สามารถลบตัวเองได้');

        if ($companyId) {
            $stmt = $db->prepare("SELECT company_id FROM users WHERE id = ?");
            $stmt->execute([$userId]);
            $target = $stmt->fetch();
            if (!$target) jsonError('ไม่พบ user', 404);
            if ((int)$target['company_id'] !== (int)$companyId) {
                jsonError('ไม่มีสิทธิ์ปิดการใช้งาน user บริษัทอื่น', 403);
            }
        }

        $db->prepare("UPDATE users SET is_active = 0 WHERE id = ?")->execute([$userId]);
        jsonSuccess(null, 'ปิดการใช้งาน user สำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
