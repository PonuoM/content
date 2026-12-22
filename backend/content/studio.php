<?php
/**
 * "Studio" dashboard for the signed-in creator: own totals, last 28 days vs the 28 before,
 * and the latest tests other people ran on their work.
 * GET /backend/content/studio.php
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') jsonError('Method not allowed', 405);

$user = requireAuth();
$db = getDB();
$uid = (int)$user['id'];

$companyId = getCompanyId();
$companySql = $companyId ? ' AND c.company_id = ?' : '';
$base = $companyId ? [$uid, $companyId] : [$uid];

// ── All-time totals ─────────────────────────────────────────
$stmt = $db->prepare("SELECT COUNT(*) AS uploads,
        COALESCE(SUM(c.view_count), 0) AS views,
        SUM(c.work_type = 'video') AS videos,
        SUM(c.work_type = 'image') AS images,
        SUM(c.work_type = 'document') AS documents,
        SUM(EXISTS(SELECT 1 FROM tests t WHERE t.content_id = c.id)) AS tested
    FROM contents c WHERE c.creator_id = ?$companySql");
$stmt->execute($base);
$totals = array_map('intval', $stmt->fetch());

// ── A 28-day window: uploads, tests started on my work, results ──
function windowStats(PDO $db, string $companySql, array $base, string $from, string $to): array {
    $p = array_merge($base, [$from, $to]);

    $s = $db->prepare("SELECT COUNT(*) FROM contents c WHERE c.creator_id = ?$companySql AND c.created_at >= ? AND c.created_at < ?");
    $s->execute($p);
    $uploads = (int)$s->fetchColumn();

    $s = $db->prepare("SELECT COUNT(*) AS tests,
            COUNT(tr.id) AS with_result,
            COALESCE(SUM(tr.ad_spend > 0 AND tr.revenue > tr.ad_spend), 0) AS profitable,
            COALESCE(SUM(tr.revenue), 0) AS revenue,
            COALESCE(SUM(tr.ad_spend), 0) AS ad_spend
        FROM tests t
        JOIN contents c ON c.id = t.content_id
        LEFT JOIN test_results tr ON tr.test_id = t.id
        WHERE c.creator_id = ?$companySql AND t.start_date >= ? AND t.start_date < ?");
    $s->execute($p);
    $r = $s->fetch();

    return [
        'uploads' => $uploads,
        'tests' => (int)$r['tests'],
        'with_result' => (int)$r['with_result'],
        'profitable' => (int)$r['profitable'],
        'revenue' => round((float)$r['revenue'], 2),
        'ad_spend' => round((float)$r['ad_spend'], 2),
    ];
}

$now = new DateTime('tomorrow');
$d28 = (clone $now)->modify('-28 days');
$d56 = (clone $now)->modify('-56 days');
$fmt = 'Y-m-d 00:00:00';
$last28 = windowStats($db, $companySql, $base, $d28->format($fmt), $now->format($fmt));
$prev28 = windowStats($db, $companySql, $base, $d56->format($fmt), $d28->format($fmt));

// ── Latest tests on my work (running first, then newest) ──
$stmt = $db->prepare("SELECT t.id, t.content_id, t.status, t.start_date, t.end_date, t.test_days,
        c.auto_name, c.work_type, c.thumbnail_path,
        pg.name AS page_name, pg.platform,
        tu.display_name AS tester_name,
        tr.revenue, tr.ad_spend, tr.orders
    FROM tests t
    JOIN contents c ON c.id = t.content_id
    LEFT JOIN pages pg ON pg.id = t.page_id
    LEFT JOIN users tu ON tu.id = t.tester_id
    LEFT JOIN test_results tr ON tr.test_id = t.id
    WHERE c.creator_id = ?$companySql
    ORDER BY (t.status = 'active') DESC, t.start_date DESC
    LIMIT 12");
$stmt->execute($base);
$tests = [];
foreach ($stmt->fetchAll() as $r) {
    $ads = (float)($r['ad_spend'] ?? 0);
    $rev = (float)($r['revenue'] ?? 0);
    if ($r['revenue'] === null) $verdict = $r['status'] === 'active' ? 'running' : 'pending';
    else $verdict = ($ads > 0 && $rev > $ads) ? 'profit' : 'loss';
    $tests[] = [
        'id' => (int)$r['id'],
        'content_id' => (int)$r['content_id'],
        'auto_name' => $r['auto_name'],
        'work_type' => $r['work_type'],
        'thumbnail_url' => $r['thumbnail_path'] ? '/uploads/' . $r['thumbnail_path'] : null,
        'status' => $r['status'],
        'start_date' => $r['start_date'],
        'end_date' => $r['end_date'],
        'page_name' => $r['page_name'],
        'platform' => $r['platform'],
        'tester_name' => $r['tester_name'],
        'revenue' => $r['revenue'] === null ? null : $rev,
        'ad_spend' => $r['ad_spend'] === null ? null : $ads,
        'orders' => $r['orders'] === null ? null : (int)$r['orders'],
        'roas' => $ads > 0 ? round($rev / $ads, 2) : null,
        'verdict' => $verdict,
    ];
}

jsonSuccess([
    'totals' => $totals,
    'last28' => $last28,
    'prev28' => $prev28,
    'tests' => $tests,
]);
