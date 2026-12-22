<?php
/**
 * Daily Stats API
 * GET /api/reports/daily-stats.php?months=1,2,3&year=2026
 * Returns daily upload count and test count for the given months
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonError('Method not allowed', 405);
}

$db = getDB();
$companyId = getCompanyId();

$year = isset($_GET['year']) ? intval($_GET['year']) : intval(date('Y'));

// Parse months (comma-separated, e.g. "1,2,3")
$monthsRaw = isset($_GET['months']) ? $_GET['months'] : strval(date('m'));
$months = array_map('intval', array_filter(explode(',', $monthsRaw)));
if (empty($months)) $months = [intval(date('m'))];

$allDays = [];

foreach ($months as $month) {
    $daysInMonth = intval(date('t', mktime(0, 0, 0, $month, 1, $year)));

    // Uploads per day
    $uploadSql = "SELECT DAY(created_at) as day, COUNT(*) as cnt
        FROM contents
        WHERE MONTH(created_at) = :m AND YEAR(created_at) = :y";
    $uploadParams = [':m' => $month, ':y' => $year];
    if ($companyId) {
        $uploadSql .= " AND company_id = :cid";
        $uploadParams[':cid'] = $companyId;
    }
    $uploadSql .= " GROUP BY DAY(created_at)";
    $uploads = $db->prepare($uploadSql);
    $uploads->execute($uploadParams);
    $uploadMap = [];
    foreach ($uploads->fetchAll() as $r) {
        $uploadMap[intval($r['day'])] = intval($r['cnt']);
    }

    // Tests per day
    $testSql = "SELECT DAY(t.created_at) as day, COUNT(*) as cnt
        FROM tests t
        JOIN contents c ON t.content_id = c.id
        WHERE MONTH(t.created_at) = :m AND YEAR(t.created_at) = :y";
    $testParams = [':m' => $month, ':y' => $year];
    if ($companyId) {
        $testSql .= " AND c.company_id = :cid";
        $testParams[':cid'] = $companyId;
    }
    $testSql .= " GROUP BY DAY(t.created_at)";
    $tests = $db->prepare($testSql);
    $tests->execute($testParams);
    $testMap = [];
    foreach ($tests->fetchAll() as $r) {
        $testMap[intval($r['day'])] = intval($r['cnt']);
    }

    for ($d = 1; $d <= $daysInMonth; $d++) {
        $allDays[] = [
            'month' => $month,
            'day'   => $d,
            'label' => $d . '/' . $month,
            'uploads' => $uploadMap[$d] ?? 0,
            'tests'   => $testMap[$d] ?? 0,
        ];
    }
}

jsonSuccess([
    'year'   => $year,
    'months' => $months,
    'days'   => $allDays,
]);
