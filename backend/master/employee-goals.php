<?php
/**
 * Master Data API - Employee Goals (เป้าหมายรายเดือนต่อพนักงาน × หัวข้อ)
 *
 * GET    /api/master/employee-goals.php?user_id=&year=&month=
 *        - List goals for given user/month (admin or self)
 *        - admin can omit user_id to get all users for that month
 * POST   /api/master/employee-goals.php
 *        - Upsert single goal: { user_id, topic_id, year, month, target_image, target_video }
 *        - admin only
 * DELETE /api/master/employee-goals.php
 *        - { id } admin only
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$user = requireAuth();
$db = getDB();

switch ($method) {
    case 'GET': {
        $userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : null;
        $year = isset($_GET['year']) ? (int)$_GET['year'] : (int)date('Y');
        $month = isset($_GET['month']) ? (int)$_GET['month'] : (int)date('n');

        // Non-admin can only see own goals
        if ($user['role'] !== 'admin') {
            $userId = (int)$user['id'];
        }

        $sql = "SELECT g.*, t.name AS topic_name, u.display_name AS user_name
                FROM employee_goals g
                JOIN goal_topics t ON t.id = g.topic_id
                JOIN users u ON u.id = g.user_id
                WHERE g.year = ? AND g.month = ?";
        $params = [$year, $month];
        if ($userId) {
            $sql .= " AND g.user_id = ?";
            $params[] = $userId;
        }
        $sql .= " ORDER BY u.display_name, t.name";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        jsonSuccess($stmt->fetchAll());
        break;
    }

    case 'POST': {
        requireRole('admin');
        $input = getJsonInput();
        $userId = (int)($input['user_id'] ?? 0);
        $topicId = (int)($input['topic_id'] ?? 0);
        $year = (int)($input['year'] ?? 0);
        $month = (int)($input['month'] ?? 0);
        $targetImage = max(0, (int)($input['target_image'] ?? 0));
        $targetVideo = max(0, (int)($input['target_video'] ?? 0));

        if (!$userId || !$topicId || !$year || $month < 1 || $month > 12) {
            jsonError('ข้อมูลไม่ครบหรือไม่ถูกต้อง');
        }

        // Upsert: insert or update on duplicate key
        $stmt = $db->prepare(
            "INSERT INTO employee_goals (user_id, topic_id, year, month, target_image, target_video)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                target_image = VALUES(target_image),
                target_video = VALUES(target_video)"
        );
        $stmt->execute([$userId, $topicId, $year, $month, $targetImage, $targetVideo]);
        jsonSuccess(null, 'บันทึกเป้าหมายสำเร็จ');
        break;
    }

    case 'DELETE': {
        requireRole('admin');
        $input = getJsonInput();
        $id = (int)($input['id'] ?? 0);
        if (!$id) jsonError('กรุณาระบุ ID');
        $stmt = $db->prepare("DELETE FROM employee_goals WHERE id = ?");
        $stmt->execute([$id]);
        jsonSuccess(null, 'ลบเป้าหมายสำเร็จ');
        break;
    }

    default:
        jsonError('Method not allowed', 405);
}
