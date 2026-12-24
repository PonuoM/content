<?php
/**
 * Test Management API
 * POST /api/tests/start.php          - Start a new test
 * GET  /api/tests/start.php?action=active    - Get active tests
 * GET  /api/tests/start.php?action=completed - Get completed/stopped tests
 * POST /api/tests/start.php?action=stop      - Stop a test
 * POST /api/tests/start.php?action=complete  - Complete a test (when expired)
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = getParam('action', '');

switch ($method) {
    case 'GET':
        $db = getDB();

        if ($action === 'active') {
            $user = requireAuth();
            $companyId = getCompanyId();
            $whereExtra = '';
            $params = [];
            if ($companyId) {
                $whereExtra = ' AND c.company_id = ?';
                $params[] = $companyId;
            }
            $sql = "SELECT t.*,
                    c.auto_name as content_name, c.file_path, c.work_type, c.thumbnail_path,
                    c.drive_file_id, c.backup_drive_id,
                    u.display_name as tester_name,
                    p.name as page_name, p.platform,
                    TIMESTAMPDIFF(SECOND, NOW(), t.end_date) as seconds_remaining,
                    TIMESTAMPDIFF(SECOND, t.start_date, t.end_date) as total_seconds,
                    (SELECT COUNT(*) FROM tests WHERE content_id = c.id) as total_tests
                    FROM tests t
                    JOIN contents c ON t.content_id = c.id
                    JOIN users u ON t.tester_id = u.id
                    JOIN pages p ON t.page_id = p.id
                    WHERE t.status = 'active' $whereExtra
                    ORDER BY t.end_date ASC";
            $stmt = $db->prepare($sql);
            $stmt->execute($params);
            jsonSuccess($stmt->fetchAll());
        }

        if ($action === 'completed') {
            $user = requireAuth();
            $companyId = getCompanyId();
            $whereExtra = '';
            $params = [];
            if ($companyId) {
                $whereExtra = ' AND c.company_id = ?';
                $params[] = $companyId;
            }
            $sql = "SELECT t.*,
                    c.auto_name as content_name, c.file_path, c.work_type, c.thumbnail_path,
                    c.drive_file_id, c.backup_drive_id,
                    u.display_name as tester_name,
                    p.name as page_name, p.platform,
                    cr.display_name as creator_name,
                    tr.ad_spend, tr.impressions, tr.leads, tr.orders, tr.revenue
                    FROM tests t
                    JOIN contents c ON t.content_id = c.id
                    JOIN users u ON t.tester_id = u.id
                    JOIN pages p ON t.page_id = p.id
                    JOIN users cr ON c.creator_id = cr.id
                    LEFT JOIN test_results tr ON tr.test_id = t.id
                    WHERE t.status IN ('completed', 'stopped') $whereExtra
                    ORDER BY t.updated_at DESC";
            $stmt = $db->prepare($sql);
            $stmt->execute($params);
            jsonSuccess($stmt->fetchAll());
        }

        // List all tests for a content
        $contentId = getParam('content_id');
        if (!$contentId) {
            jsonError('กรุณาระบุ content_id');
        }
        requireContentAccess(requireAuth(), $contentId);

        $sql = "SELECT t.*, 
                u.display_name as tester_name,
                p.name as page_name, p.platform,
                tr.ad_spend, tr.impressions, tr.leads, tr.orders, tr.revenue
                FROM tests t
                JOIN users u ON t.tester_id = u.id
                JOIN pages p ON t.page_id = p.id
                LEFT JOIN test_results tr ON tr.test_id = t.id
                WHERE t.content_id = ?
                ORDER BY t.created_at DESC";
        $stmt = $db->prepare($sql);
        $stmt->execute([$contentId]);
        jsonSuccess($stmt->fetchAll());
        break;

    case 'POST':
        $user = requireAuth();

        // Stop test action (early termination)
        if ($action === 'stop') {
            $input = getJsonInput();
            $testId = $input['test_id'] ?? null;
            if (!$testId) jsonError('กรุณาระบุ test_id');

            $db = getDB();
            $stmt = $db->prepare("SELECT * FROM tests WHERE id = ? AND status = 'active'");
            $stmt->execute([$testId]);
            $test = $stmt->fetch();
            if (!$test) jsonError('ไม่พบการทดสอบที่กำลังดำเนินอยู่', 404);

            if ($test['tester_id'] != $user['id']) {
                jsonError('คุณไม่มีสิทธิ์ยกเลิกการทดสอบนี้', 403);
            }

            $db->prepare("UPDATE tests SET status = 'stopped', end_date = NOW() WHERE id = ?")->execute([$testId]);

            $stmt = $db->prepare("SELECT COUNT(*) FROM tests WHERE content_id = ? AND status = 'active' AND id != ?");
            $stmt->execute([$test['content_id'], $testId]);
            if ($stmt->fetchColumn() == 0) {
                $db->prepare("UPDATE contents SET status = 'available' WHERE id = ?")->execute([$test['content_id']]);
            }

            jsonSuccess(null, 'หยุดทดสอบสำเร็จ');
        }

        // Complete test action (when expired, move to results)
        if ($action === 'complete') {
            $input = getJsonInput();
            $testId = $input['test_id'] ?? null;
            if (!$testId) jsonError('กรุณาระบุ test_id');

            $db = getDB();

            $stmt = $db->prepare("SELECT * FROM tests WHERE id = ?");
            $stmt->execute([$testId]);
            $test = $stmt->fetch();
            if (!$test) jsonError('ไม่พบการทดสอบ', 404);

            if ($test['tester_id'] != $user['id']) {
                jsonError('คุณไม่มีสิทธิ์จัดการการทดสอบนี้', 403);
            }

            if ($test['status'] === 'active') {
                $db->prepare("UPDATE tests SET status = 'completed' WHERE id = ?")->execute([$testId]);
            }

            $stmt = $db->prepare("SELECT COUNT(*) FROM tests WHERE content_id = ? AND status = 'active'");
            $stmt->execute([$test['content_id']]);
            if ($stmt->fetchColumn() == 0) {
                $db->prepare("UPDATE contents SET status = 'completed' WHERE id = ?")->execute([$test['content_id']]);
            }

            jsonSuccess(null, 'ครบกำหนดทดสอบ — ย้ายไปหน้าผลลัพธ์แล้ว');
        }

        $input = getJsonInput();

        $contentId = $input['content_id'] ?? null;
        $pageId = $input['page_id'] ?? null;
        $testDays = intval($input['test_days'] ?? 0);
        $testHours = intval($input['test_hours'] ?? 0);

        if (!$contentId || !$pageId || ($testDays < 1 && $testHours < 1)) {
            jsonError('กรุณากรอกข้อมูลให้ครบ');
        }
        requireContentAccess($user, $contentId);

        $db = getDB();

        $stmt = $db->prepare("SELECT id, status FROM contents WHERE id = ?");
        $stmt->execute([$contentId]);
        $content = $stmt->fetch();
        if (!$content) {
            jsonError('ไม่พบคอนเทนต์');
        }

        $customStartDate = $input['start_date'] ?? null;
        if (!empty($customStartDate)) {
            $startDate = date('Y-m-d H:i:s', strtotime($customStartDate));
            $totalHours = ($testDays * 24) + $testHours;
            $endDate = date('Y-m-d H:i:s', strtotime($startDate . " +$totalHours hours"));
        } else {
            $startDate = date('Y-m-d H:i:s');
            $totalHours = ($testDays * 24) + $testHours;
            $endDate = date('Y-m-d H:i:s', strtotime("+$totalHours hours"));
        }

        $stmt = $db->prepare("INSERT INTO tests 
            (content_id, tester_id, page_id, test_days, start_date, end_date) 
            VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([$contentId, $user['id'], $pageId, $testDays, $startDate, $endDate]);

        $db->prepare("UPDATE contents SET status = 'testing' WHERE id = ?")->execute([$contentId]);

        jsonSuccess(['test_id' => $db->lastInsertId()], 'เริ่มทดสอบสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
