<?php
/**
 * Gmail Linking API
 * PUT    /api/auth/gmail.php  — Link Gmail to user account
 * DELETE /api/auth/gmail.php  — Unlink Gmail
 * GET    /api/auth/gmail.php  — Get linked Gmail
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$user = requireAuth();

switch ($method) {
    case 'GET':
        $db = getDB();
        $stmt = $db->prepare("SELECT gmail FROM users WHERE id = ?");
        $stmt->execute([$user['id']]);
        $gmail = $stmt->fetchColumn();
        jsonSuccess(['gmail' => $gmail ?: null]);
        break;

    case 'PUT':
        $input = getJsonInput();
        $gmail = trim($input['gmail'] ?? '');

        if (empty($gmail) || !filter_var($gmail, FILTER_VALIDATE_EMAIL)) {
            jsonError('กรุณาระบุ Gmail ที่ถูกต้อง');
        }

        $db = getDB();
        $stmt = $db->prepare("UPDATE users SET gmail = ? WHERE id = ?");
        $stmt->execute([$gmail, $user['id']]);

        // Update session
        $_SESSION['user']['gmail'] = $gmail;

        jsonSuccess(['gmail' => $gmail], 'ผูก Gmail สำเร็จ');
        break;

    case 'DELETE':
        $db = getDB();
        $stmt = $db->prepare("UPDATE users SET gmail = NULL WHERE id = ?");
        $stmt->execute([$user['id']]);

        // Update session
        $_SESSION['user']['gmail'] = null;

        jsonSuccess(null, 'ยกเลิกผูก Gmail สำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
