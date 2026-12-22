<?php
/**
 * Change Password API (Current User)
 * PUT /api/auth/password.php
 */
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/password_policy.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'PUT') {
    jsonError('Method not allowed', 405);
}

$user = requireAuth();
$db = getDB();

$input = getJsonInput();
$current_password = $input['current_password'] ?? '';
$new_password = $input['new_password'] ?? '';

if (empty($current_password) || empty($new_password)) {
    jsonError('กรุณากรอกรหัสผ่านปัจจุบันและรหัสผ่านใหม่');
}

$stmt = $db->prepare("SELECT username, password_hash FROM users WHERE id = ?");
$stmt->execute([$user['id']]);
$u = $stmt->fetch();

if (!$u || !password_verify($current_password, $u['password_hash'])) {
    jsonError('รหัสผ่านปัจจุบันไม่ถูกต้อง', 400);
}

if (hash_equals($current_password, $new_password)) {
    jsonError('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม');
}
$problems = passwordPolicyErrors($new_password, $u['username']);
if ($problems) {
    jsonError(passwordPolicyMessage($problems));
}

$hash = password_hash($new_password, PASSWORD_DEFAULT);
$db->prepare("UPDATE users SET password_hash = ? WHERE id = ?")->execute([$hash, $user['id']]);

$_SESSION['user']['password_weak'] = false;
jsonSuccess(null, 'เปลี่ยนรหัสผ่านสำเร็จ');
