<?php
/**
 * Studio → ข้อมูลเชิงลึก for the signed-in creator.
 * GET ?days=7|28|90|365            rolling window ending today
 *  or ?month=YYYY-MM               one calendar month
 * Compared with the window of the same length right before it.
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') jsonError('Method not allowed', 405);

$user = requireAuth();
$db = getDB();
$uid = (int)$user['id'];

$companyId = getCompanyId();
$cSql = $companyId ? ' AND c.company_id = ?' : '';
$base = $companyId ? [$uid, $companyId] : [$uid];

// ── Window ────────────────────────────────────────────────
$month = (string)getParam('month', '');
if (preg_match('/^(\d{4})-(\d{2})$/', $month, $m) && checkdate((int)$m[2], 1, (int)$m[1])) {
    $from = new DateTime("{$m[1]}-{$m[2]}-01");
    $to = (clone $from)->modify('first day of next month');
    $prevFrom = (clone $from)->modify('-1 month');
    $prevTo = clone $from;
} else {
    $days = (int)getParam('days', 28);
    if (!in_array($days, [7, 28, 90, 365], true)) $days = 28;
    $to = new DateTime('tomorrow');
    $from = (clone $to)->modify("-$days days");
    $prevTo = clone $from;
    $prevFrom = (clone $from)->modify("-$days days");
}
$spanDays = (int)$from->diff($to)->days;
$bucket = $spanDays > 120 ? 'week' : 'day';   // a year as 365 daily points is unreadable
$F = 'Y-m-d H:i:s';

// ── Metrics for one window ────────────────────────────────
function metrics(PDO $db, string $cSql, array $base, DateTime $from, DateTime $to): array {
    $p = array_merge($base, [$from->format('Y-m-d H:i:s'), $to->format('Y-m-d H:i:s')]);
    $s = $db->prepare("SELECT COUNT(*) FROM contents c WHERE c.creator_id = ?$cSql AND c.created_at >= ? AND c.created_at < ?");
    $s->execute($p);
    $uploads = (int)$s->fetchColumn();

    $s = $db->prepare("SELECT COUNT(*) tests,
            COALESCE(SUM(tr.ad_spend > 0 AND tr.revenue > tr.ad_spend), 0) profitable,
            COALESCE(SUM(tr.revenue), 0) revenue,
            COALESCE(SUM(tr.ad_spend), 0) ad_spend
        FROM tests t JOIN contents c ON c.id = t.content_id
        LEFT JOIN test_results tr ON tr.test_id = t.id
        WHERE c.creator_id = ?$cSql AND t.start_date >= ? AND t.start_date < ?");
    $s->execute($p);
    $r = $s->fetch();
    return [
        'uploads' => $uploads,
        'tests' => (int)$r['tests'],
        'profitable' => (int)$r['profitable'],
        'revenue' => round((float)$r['revenue'], 2),
        'ad_spend' => round((float)$r['ad_spend'], 2),
    ];
}

$current = metrics($db, $cSql, $base, $from, $to);
$previous = metrics($db, $cSql, $base, $prevFrom, $prevTo);

// ── Series (every bucket present, zeros included) ─────────
$keyExpr = fn($col) => $bucket === 'week'
    ? "DATE_SUB(DATE($col), INTERVAL WEEKDAY($col) DAY)"   // Monday of that week
    : "DATE($col)";
$p = array_merge($base, [$from->format($F), $to->format($F)]);

$series = [];
$cursor = clone $from;
if ($bucket === 'week') $cursor->modify('-' . ((int)$cursor->format('N') - 1) . ' days');
while ($cursor < $to) {
    $series[$cursor->format('Y-m-d')] = ['date' => $cursor->format('Y-m-d'), 'uploads' => 0, 'tests' => 0, 'profitable' => 0, 'revenue' => 0.0];
    $cursor->modify($bucket === 'week' ? '+7 days' : '+1 day');
}

$s = $db->prepare("SELECT {$keyExpr('c.created_at')} k, COUNT(*) n FROM contents c
    WHERE c.creator_id = ?$cSql AND c.created_at >= ? AND c.created_at < ? GROUP BY k");
$s->execute($p);
foreach ($s->fetchAll() as $r) if (isset($series[$r['k']])) $series[$r['k']]['uploads'] = (int)$r['n'];

$s = $db->prepare("SELECT {$keyExpr('t.start_date')} k, COUNT(*) n,
        COALESCE(SUM(tr.ad_spend > 0 AND tr.revenue > tr.ad_spend), 0) prof,
        COALESCE(SUM(tr.revenue), 0) rev
    FROM tests t JOIN contents c ON c.id = t.content_id
    LEFT JOIN test_results tr ON tr.test_id = t.id
    WHERE c.creator_id = ?$cSql AND t.start_date >= ? AND t.start_date < ? GROUP BY k");
$s->execute($p);
foreach ($s->fetchAll() as $r) {
    if (!isset($series[$r['k']])) continue;
    $series[$r['k']]['tests'] = (int)$r['n'];
    $series[$r['k']]['profitable'] = (int)$r['prof'];
    $series[$r['k']]['revenue'] = round((float)$r['rev'], 2);
}

// ── Right now: running tests ──────────────────────────────
$s = $db->prepare("SELECT t.id, t.content_id, t.end_date, c.auto_name, pg.name page_name, tu.display_name tester_name
    FROM tests t JOIN contents c ON c.id = t.content_id
    LEFT JOIN pages pg ON pg.id = t.page_id
    LEFT JOIN users tu ON tu.id = t.tester_id
    WHERE c.creator_id = ?$cSql AND t.status = 'active'
    ORDER BY t.end_date ASC");
$s->execute($base);
$active = $s->fetchAll();

$s = $db->prepare("SELECT COUNT(*) FROM tests t JOIN contents c ON c.id = t.content_id
    LEFT JOIN test_results tr ON tr.test_id = t.id
    WHERE c.creator_id = ?$cSql AND t.status <> 'active' AND tr.id IS NULL");
$s->execute($base);
$awaiting = (int)$s->fetchColumn();

// ── Content: everything with activity in the window ───────
// (uploaded in the window, or tested in the window), numbers counted inside the window
$s = $db->prepare("SELECT c.id, c.auto_name, c.work_type, c.created_at, c.thumbnail_path, c.status,
        c.view_count,
        COUNT(t.id) tests,
        COUNT(tr.id) with_result,
        COALESCE(SUM(tr.ad_spend > 0 AND tr.revenue > tr.ad_spend), 0) profitable,
        COALESCE(SUM(tr.revenue), 0) revenue,
        COALESCE(SUM(tr.ad_spend), 0) ad_spend
    FROM contents c
    LEFT JOIN tests t ON t.content_id = c.id AND t.start_date >= ? AND t.start_date < ?
    LEFT JOIN test_results tr ON tr.test_id = t.id
    WHERE c.creator_id = ?$cSql
    GROUP BY c.id
    HAVING (c.created_at >= ? AND c.created_at < ?) OR tests > 0
    ORDER BY revenue DESC, tests DESC, c.created_at DESC
    LIMIT 200");
$s->execute(array_merge([$from->format($F), $to->format($F)], $base, [$from->format($F), $to->format($F)]));
$contents = [];
foreach ($s->fetchAll() as $r) {
    $ads = (float)$r['ad_spend']; $rev = (float)$r['revenue'];
    $contents[] = [
        'id' => (int)$r['id'],
        'auto_name' => $r['auto_name'],
        'work_type' => $r['work_type'],
        'created_at' => $r['created_at'],
        'status' => $r['status'],
        'view_count' => (int)$r['view_count'],
        'thumbnail_url' => $r['thumbnail_path'] ? '/uploads/' . $r['thumbnail_path'] : null,
        'tests' => (int)$r['tests'],
        'with_result' => (int)$r['with_result'],
        'profitable' => (int)$r['profitable'],
        'revenue' => round($rev, 2),
        'ad_spend' => round($ads, 2),
        'roas' => $ads > 0 ? round($rev / $ads, 2) : null,
    ];
}

jsonSuccess([
    'from' => $from->format('Y-m-d'),
    'to' => (clone $to)->modify('-1 day')->format('Y-m-d'),
    'bucket' => $bucket,
    'current' => $current,
    'previous' => $previous,
    'series' => array_values($series),
    'active_tests' => $active,
    'awaiting_results' => $awaiting,
    'contents' => $contents,
]);
