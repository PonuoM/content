<?php
/**
 * Employee Report API
 * GET /api/reports/employee.php?user_id=&year=&month=
 *
 * Returns per-employee monthly performance:
 *   - upload count by work_type (image/video) for the month
 *   - per-topic targets (image, video)
 *   - performance: tested contents + profitable (revenue > ad_spend) + totals
 *   - content_type breakdown for the month
 *
 * Permission:
 *   admin -> any user_id (or omit user_id to list ALL creators with summary)
 *   creator/tester -> forced to self
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET') jsonError('Method not allowed', 405);

$user = requireAuth();
$db = getDB();

$year = isset($_GET['year']) ? (int)$_GET['year'] : (int)date('Y');
$month = isset($_GET['month']) ? (int)$_GET['month'] : (int)date('n');
$userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : null;

if ($month < 1 || $month > 12) jsonError('เดือนไม่ถูกต้อง');

// Non-admin forced to self
$isAdmin = ($user['role'] === 'admin');
if (!$isAdmin) {
    $userId = (int)$user['id'];
}

$companyId = getCompanyId();

// Month range for filtering
$monthStart = sprintf('%04d-%02d-01 00:00:00', $year, $month);
$monthEnd = date('Y-m-d 23:59:59', strtotime("$monthStart +1 month -1 day"));

// ===== Helper: get one user's report =====
function getEmployeeReport(PDO $db, int $userId, int $year, int $month, string $monthStart, string $monthEnd, ?int $companyId, bool $withDetail = false): array {
    $companyWhereContent = $companyId ? "AND c.company_id = " . (int)$companyId : "";

    // User info
    $stmt = $db->prepare("SELECT id, display_name, role, avatar FROM users WHERE id = ?");
    $stmt->execute([$userId]);
    $userInfo = $stmt->fetch();
    if (!$userInfo) return [];

    // Upload counts by work_type for the month
    $stmt = $db->prepare("
        SELECT
            SUM(CASE WHEN work_type = 'image' THEN 1 ELSE 0 END) AS uploaded_image,
            SUM(CASE WHEN work_type = 'video' THEN 1 ELSE 0 END) AS uploaded_video,
            COUNT(*) AS uploaded_total
        FROM contents c
        WHERE c.creator_id = ?
          AND c.created_at BETWEEN ? AND ?
          $companyWhereContent
    ");
    $stmt->execute([$userId, $monthStart, $monthEnd]);
    $uploads = $stmt->fetch() ?: ['uploaded_image' => 0, 'uploaded_video' => 0, 'uploaded_total' => 0];

    // Content type breakdown (for the month)
    $stmt = $db->prepare("
        SELECT content_type, work_type, COUNT(*) AS cnt
        FROM contents c
        WHERE c.creator_id = ?
          AND c.created_at BETWEEN ? AND ?
          $companyWhereContent
        GROUP BY content_type, work_type
        ORDER BY cnt DESC
    ");
    $stmt->execute([$userId, $monthStart, $monthEnd]);
    $byType = $stmt->fetchAll();

    // Goals (targets) for the month per topic
    $stmt = $db->prepare("
        SELECT g.id AS goal_id, g.topic_id, t.name AS topic_name,
               g.target_image, g.target_video
        FROM employee_goals g
        JOIN goal_topics t ON t.id = g.topic_id
        WHERE g.user_id = ? AND g.year = ? AND g.month = ?
        ORDER BY t.name
    ");
    $stmt->execute([$userId, $year, $month]);
    $goals = $stmt->fetchAll();

    // Performance: count contents (created this month by this user) that have any test,
    // and the subset whose total revenue exceeds total ad_spend ("profitable").
    // One aggregated row per content, so a clip tested several times is not counted twice.
    $stmt = $db->prepare("
        SELECT
            COUNT(agg.content_id) AS tested_count,
            COALESCE(SUM(agg.result_cnt > 0), 0) AS with_result_count,
            COALESCE(SUM(agg.ad_spend > 0 AND agg.revenue > agg.ad_spend), 0) AS profitable_count,
            COALESCE(SUM(agg.revenue), 0) AS total_revenue,
            COALESCE(SUM(agg.ad_spend), 0) AS total_ad_spend
        FROM contents c
        LEFT JOIN (
            SELECT t2.content_id,
                   COUNT(tr.id) AS result_cnt,
                   COALESCE(SUM(tr.revenue), 0) AS revenue,
                   COALESCE(SUM(tr.ad_spend), 0) AS ad_spend
            FROM tests t2
            LEFT JOIN test_results tr ON tr.test_id = t2.id
            GROUP BY t2.content_id
        ) agg ON agg.content_id = c.id
        WHERE c.creator_id = ?
          AND c.created_at BETWEEN ? AND ?
          $companyWhereContent
    ");
    $stmt->execute([$userId, $monthStart, $monthEnd]);
    $perf = $stmt->fetch() ?: ['tested_count' => 0, 'with_result_count' => 0, 'profitable_count' => 0, 'total_revenue' => 0, 'total_ad_spend' => 0];

    $detail = $withDetail ? getEmployeeDetail($db, $userId, $monthStart, $monthEnd, $companyWhereContent) : [];

    return $detail + [
        'user' => $userInfo,
        'period' => ['year' => $year, 'month' => $month],
        'uploads' => [
            'image' => (int)$uploads['uploaded_image'],
            'video' => (int)$uploads['uploaded_video'],
            'total' => (int)$uploads['uploaded_total'],
        ],
        'goals' => array_map(function ($g) use ($uploads) {
            $ti = (int)$g['target_image'];
            $tv = (int)$g['target_video'];
            $ai = (int)$uploads['uploaded_image'];
            $av = (int)$uploads['uploaded_video'];
            return [
                'goal_id' => (int)$g['goal_id'],
                'topic_id' => (int)$g['topic_id'],
                'topic_name' => $g['topic_name'],
                'target_image' => $ti,
                'target_video' => $tv,
                'actual_image' => $ai,
                'actual_video' => $av,
                'progress_image' => $ti > 0 ? round($ai / $ti * 100, 1) : null,
                'progress_video' => $tv > 0 ? round($av / $tv * 100, 1) : null,
                'hit_image' => $ti > 0 && $ai >= $ti,
                'hit_video' => $tv > 0 && $av >= $tv,
            ];
        }, $goals),
        'performance' => [
            'tested_count' => (int)$perf['tested_count'],
            'with_result_count' => (int)$perf['with_result_count'],
            'profitable_count' => (int)$perf['profitable_count'],
            'total_revenue' => (float)$perf['total_revenue'],
            'total_ad_spend' => (float)$perf['total_ad_spend'],
            'net' => (float)$perf['total_revenue'] - (float)$perf['total_ad_spend'],
        ],
        'by_type' => $byType,
    ];
}

/** Verdict for a set of tests: untested / pending (no result yet) / profit / loss */
function testVerdict(array $tests): string {
    if (!$tests) return 'untested';
    $withResult = array_filter($tests, fn($t) => $t['result'] !== null);
    if (!$withResult) return 'pending';
    $rev = array_sum(array_map(fn($t) => $t['result']['revenue'], $withResult));
    $ads = array_sum(array_map(fn($t) => $t['result']['ad_spend'], $withResult));
    return ($ads > 0 && $rev > $ads) ? 'profit' : 'loss';
}

/**
 * Single-employee detail:
 *   clips     - every content this user uploaded in the month, each with its tests + results
 *   tests_run - tests this user started in the month (marketing side), with results
 */
function getEmployeeDetail(PDO $db, int $userId, string $monthStart, string $monthEnd, string $companyWhereContent): array {
    $testSelect = "
        SELECT t.id, t.content_id, t.status, t.start_date, t.end_date, t.test_days,
               pg.name AS page_name, pg.platform, tu.display_name AS tester_name,
               tr.id AS result_id, tr.ad_spend, tr.impressions, tr.leads, tr.orders, tr.revenue
        FROM tests t
        LEFT JOIN pages pg ON pg.id = t.page_id
        LEFT JOIN users tu ON tu.id = t.tester_id
        LEFT JOIN test_results tr ON tr.test_id = t.id";
    $shapeTest = function (array $r): array {
        $result = null;
        if ($r['result_id'] !== null) {
            $ads = (float)$r['ad_spend'];
            $rev = (float)$r['revenue'];
            $result = [
                'ad_spend' => $ads, 'revenue' => $rev,
                'impressions' => (int)$r['impressions'], 'leads' => (int)$r['leads'], 'orders' => (int)$r['orders'],
                'roas' => $ads > 0 ? round($rev / $ads, 2) : null,
            ];
        }
        return [
            'id' => (int)$r['id'], 'content_id' => (int)$r['content_id'], 'status' => $r['status'],
            'start_date' => $r['start_date'], 'end_date' => $r['end_date'], 'test_days' => (int)$r['test_days'],
            'page_name' => $r['page_name'], 'platform' => $r['platform'], 'tester_name' => $r['tester_name'],
            'result' => $result,
        ];
    };
    $thumbOf = function (array $c): ?string {
        if (!empty($c['thumbnail_path'])) return '/uploads/' . $c['thumbnail_path'];
        if ($c['work_type'] !== 'image') return null;
        if (!empty($c['file_path']) && file_exists(UPLOAD_DIR . $c['file_path'])) return '/uploads/' . $c['file_path'];
        if (!empty($c['backup_drive_id'])) return '/backend/content/thumbnail.php?id=' . urlencode($c['backup_drive_id']);
        return null;
    };

    // Clips uploaded this month
    $stmt = $db->prepare("
        SELECT c.id, c.auto_name, c.work_type, c.content_type, c.status, c.created_at,
               c.thumbnail_path, c.file_path, c.backup_drive_id, c.view_count, pr.name AS product_name
        FROM contents c
        LEFT JOIN products pr ON pr.id = c.product_id
        WHERE c.creator_id = ? AND c.created_at BETWEEN ? AND ? $companyWhereContent
        ORDER BY c.created_at DESC
    ");
    $stmt->execute([$userId, $monthStart, $monthEnd]);
    $clips = $stmt->fetchAll();

    $testsByContent = [];
    if ($clips) {
        $ids = array_column($clips, 'id');
        $in = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $db->prepare("$testSelect WHERE t.content_id IN ($in) ORDER BY t.start_date");
        $stmt->execute($ids);
        foreach ($stmt->fetchAll() as $r) $testsByContent[(int)$r['content_id']][] = $shapeTest($r);
    }
    $clips = array_map(function ($c) use ($testsByContent, $thumbOf) {
        $tests = $testsByContent[(int)$c['id']] ?? [];
        $rev = 0; $ads = 0; $orders = 0;
        foreach ($tests as $t) {
            if ($t['result'] === null) continue;
            $rev += $t['result']['revenue']; $ads += $t['result']['ad_spend']; $orders += $t['result']['orders'];
        }
        return [
            'id' => (int)$c['id'], 'auto_name' => $c['auto_name'], 'work_type' => $c['work_type'],
            'content_type' => $c['content_type'], 'product_name' => $c['product_name'], 'status' => $c['status'],
            'created_at' => $c['created_at'], 'view_count' => (int)$c['view_count'],
            'thumbnail_url' => $thumbOf($c),
            'tests' => $tests,
            'totals' => ['revenue' => $rev, 'ad_spend' => $ads, 'orders' => $orders, 'roas' => $ads > 0 ? round($rev / $ads, 2) : null],
            'verdict' => testVerdict($tests),
        ];
    }, $clips);

    // Tests this user started this month (whoever made the clip)
    $stmt = $db->prepare("$testSelect
        JOIN contents c ON c.id = t.content_id
        WHERE t.tester_id = ? AND t.start_date BETWEEN ? AND ? $companyWhereContent
        ORDER BY t.start_date DESC");
    $stmt->execute([$userId, $monthStart, $monthEnd]);
    $testsRun = $stmt->fetchAll();
    $contentInfo = [];
    if ($testsRun) {
        $ids = array_values(array_unique(array_map('intval', array_column($testsRun, 'content_id'))));
        $in = implode(',', array_fill(0, count($ids), '?'));
        $s2 = $db->prepare("SELECT c.id, c.auto_name, c.work_type, c.thumbnail_path, c.file_path, c.backup_drive_id,
                                   u.display_name AS creator_name
                            FROM contents c LEFT JOIN users u ON u.id = c.creator_id WHERE c.id IN ($in)");
        $s2->execute($ids);
        foreach ($s2->fetchAll() as $c) $contentInfo[(int)$c['id']] = $c;
    }
    $testsRun = array_map(function ($r) use ($shapeTest, $contentInfo, $thumbOf) {
        $t = $shapeTest($r);
        $c = $contentInfo[$t['content_id']] ?? null;
        $t['content'] = $c ? [
            'id' => (int)$c['id'], 'auto_name' => $c['auto_name'], 'work_type' => $c['work_type'],
            'creator_name' => $c['creator_name'], 'thumbnail_url' => $thumbOf($c),
        ] : null;
        $t['verdict'] = testVerdict([$t]);
        return $t;
    }, $testsRun);

    return ['clips' => $clips, 'tests_run' => $testsRun];
}

// Single user mode
if ($userId) {
    $report = getEmployeeReport($db, $userId, $year, $month, $monthStart, $monthEnd, $companyId, true);
    if (!$report) jsonError('ไม่พบพนักงาน', 404);
    jsonSuccess($report);
}

// Admin overview: all creators with brief summary
$companyWhereUser = "";
$params = [];
if ($companyId) {
    // Users have no company_id by default in schema, so skip company filter on users
    // (already filtered by content's company_id in helper)
}

$stmt = $db->prepare("
    SELECT id, display_name, role, avatar
    FROM users
    WHERE role IN ('creator', 'admin') AND is_active = 1
    ORDER BY display_name
");
$stmt->execute();
$users = $stmt->fetchAll();

$summaries = [];
foreach ($users as $u) {
    $r = getEmployeeReport($db, (int)$u['id'], $year, $month, $monthStart, $monthEnd, $companyId);
    if (!$r) continue;
    // Aggregate targets across all topics
    $totalTargetImage = array_sum(array_column($r['goals'], 'target_image'));
    $totalTargetVideo = array_sum(array_column($r['goals'], 'target_video'));
    $summaries[] = [
        'user' => $r['user'],
        'uploads' => $r['uploads'],
        'targets' => [
            'image' => $totalTargetImage,
            'video' => $totalTargetVideo,
            'total' => $totalTargetImage + $totalTargetVideo,
        ],
        'topic_count' => count($r['goals']),
        'performance' => $r['performance'],
    ];
}

jsonSuccess([
    'period' => ['year' => $year, 'month' => $month],
    'employees' => $summaries,
]);
