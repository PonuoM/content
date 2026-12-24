<?php
/**
 * Test Results API
 * POST /api/tests/results.php - Submit test results
 * GET  /api/tests/results.php?test_id=X - Get test results
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $user = requireAuth();
        $testId = getParam('test_id');
        if (!$testId) {
            jsonError('กรุณาระบุ test_id');
        }

        $db = getDB();
        $sql = "SELECT tr.*, t.content_id, t.start_date, t.end_date, t.test_days,
                c.auto_name as content_name, c.ai_score, c.ai_insight,
                u.display_name as tester_name,
                p.name as page_name
                FROM test_results tr
                JOIN tests t ON tr.test_id = t.id
                JOIN contents c ON t.content_id = c.id
                JOIN users u ON t.tester_id = u.id
                JOIN pages p ON t.page_id = p.id
                WHERE tr.test_id = ?";
        $stmt = $db->prepare($sql);
        $stmt->execute([$testId]);
        $result = $stmt->fetch();

        if (!$result) {
            jsonError('ไม่พบผลลัพธ์', 404);
        }
        requireContentAccess($user, $result['content_id']);

        jsonSuccess($result);
        break;

    case 'POST':
        $user = requireAuth();
        $input = getJsonInput();

        $testId = $input['test_id'] ?? null;
        $adSpend = floatval($input['ad_spend'] ?? 0);
        $impressions = intval($input['impressions'] ?? 0);
        $leads = intval($input['leads'] ?? 0);
        $orders = intval($input['orders'] ?? 0);
        $revenue = floatval($input['revenue'] ?? 0);

        if (!$testId) {
            jsonError('กรุณาระบุ test_id');
        }

        $db = getDB();

        // Verify test exists and belongs to user
        $stmt = $db->prepare("SELECT * FROM tests WHERE id = ? AND tester_id = ?");
        $stmt->execute([$testId, $user['id']]);
        $test = $stmt->fetch();

        if (!$test) {
            jsonError('ไม่พบการทดสอบ หรือไม่ใช่เจ้าของ');
        }

        // Insert or update results
        $stmt = $db->prepare("INSERT INTO test_results (test_id, ad_spend, impressions, leads, orders, revenue) 
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE 
            ad_spend = VALUES(ad_spend), impressions = VALUES(impressions),
            leads = VALUES(leads), orders = VALUES(orders), revenue = VALUES(revenue)");
        $stmt->execute([$testId, $adSpend, $impressions, $leads, $orders, $revenue]);

        // Update test status to completed (if active)
        $db->prepare("UPDATE tests SET status = 'completed' WHERE id = ? AND status = 'active'")->execute([$testId]);

        // === Auto-calculate AI Score based on average ROAS ===
        $stmt = $db->prepare("SELECT AVG(CASE WHEN tr.ad_spend > 0 THEN tr.revenue / tr.ad_spend ELSE 0 END) as avg_roas,
            SUM(tr.revenue) as total_rev, SUM(tr.ad_spend) as total_spend,
            SUM(tr.leads) as total_leads, COUNT(*) as test_count
            FROM test_results tr
            JOIN tests t ON tr.test_id = t.id
            WHERE t.content_id = ?");
        $stmt->execute([$test['content_id']]);
        $perf = $stmt->fetch();

        $avgRoas = floatval($perf['avg_roas'] ?? 0);
        if ($avgRoas >= 5) { $aiScore = 5; $insight = 'ดีมาก — ROAS เฉลี่ย ' . number_format($avgRoas, 1) . 'x'; }
        elseif ($avgRoas >= 3) { $aiScore = 4; $insight = 'ดี — ROAS เฉลี่ย ' . number_format($avgRoas, 1) . 'x'; }
        elseif ($avgRoas >= 2) { $aiScore = 3; $insight = 'ปานกลาง — ROAS เฉลี่ย ' . number_format($avgRoas, 1) . 'x'; }
        elseif ($avgRoas >= 1) { $aiScore = 2; $insight = 'พอใช้ — ROAS เฉลี่ย ' . number_format($avgRoas, 1) . 'x'; }
        else { $aiScore = 1; $insight = 'แย่ — ROAS เฉลี่ย ' . number_format($avgRoas, 1) . 'x'; }

        $insight .= ' (จาก ' . intval($perf['test_count']) . ' การทดสอบ)';

        $db->prepare("UPDATE contents SET ai_score = ?, ai_insight = ? WHERE id = ?")->execute([$aiScore, $insight, $test['content_id']]);

        // Check if all tests for this content are done
        $stmt = $db->prepare("SELECT COUNT(*) FROM tests WHERE content_id = ? AND status = 'active'");
        $stmt->execute([$test['content_id']]);
        $activeCount = $stmt->fetchColumn();

        if ($activeCount == 0) {
            $db->prepare("UPDATE contents SET status = 'completed' WHERE id = ?")->execute([$test['content_id']]);
        }

        jsonSuccess(null, 'บันทึกผลลัพธ์สำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
