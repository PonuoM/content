<?php
/**
 * Profile picture of the signed-in user
 * POST   { image_base64: "data:image/jpeg;base64,..." }  → set
 * DELETE                                                  → remove
 * The image is stored under uploads/avatars/, users.avatar keeps the relative path.
 */
require_once __DIR__ . '/../config.php';

$user = requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'];

function removeAvatarFile(?string $rel): void {
    // Only ever delete inside uploads/avatars/
    if ($rel && preg_match('#^avatars/[A-Za-z0-9_.-]+$#', $rel) && is_file(UPLOAD_DIR . $rel)) {
        @unlink(UPLOAD_DIR . $rel);
    }
}

$stmt = $db->prepare("SELECT avatar FROM users WHERE id = ?");
$stmt->execute([$user['id']]);
$oldAvatar = $stmt->fetchColumn() ?: null;

if ($method === 'POST') {
    $input = getJsonInput();
    $dataUrl = (string)($input['image_base64'] ?? '');
    if (!preg_match('#^data:image/[a-z]+;base64,#', $dataUrl)) jsonError('ไฟล์รูปไม่ถูกต้อง');

    $raw = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
    if ($raw === false || strlen($raw) > 2 * 1024 * 1024) jsonError('รูปต้องมีขนาดไม่เกิน 2 MB');

    $info = @getimagesizefromstring($raw);
    $extByMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!$info || !isset($extByMime[$info['mime']])) jsonError('รองรับเฉพาะ JPG, PNG หรือ WebP');

    $dir = UPLOAD_DIR . 'avatars/';
    if (!is_dir($dir)) mkdir($dir, 0777, true);
    $name = 'u' . (int)$user['id'] . '_' . time() . '.' . $extByMime[$info['mime']];
    if (file_put_contents($dir . $name, $raw) === false) jsonError('บันทึกรูปไม่สำเร็จ', 500);

    $rel = 'avatars/' . $name;
    $db->prepare("UPDATE users SET avatar = ? WHERE id = ?")->execute([$rel, $user['id']]);
    removeAvatarFile($oldAvatar);
    $_SESSION['user']['avatar'] = $rel;
    jsonSuccess(['avatar' => $rel], 'เปลี่ยนรูปโปรไฟล์แล้ว');
}

if ($method === 'DELETE') {
    $db->prepare("UPDATE users SET avatar = NULL WHERE id = ?")->execute([$user['id']]);
    removeAvatarFile($oldAvatar);
    $_SESSION['user']['avatar'] = null;
    jsonSuccess(['avatar' => null], 'ลบรูปโปรไฟล์แล้ว');
}

jsonError('Method not allowed', 405);
