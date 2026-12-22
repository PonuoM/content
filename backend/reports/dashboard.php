<?php
/**
 * Dashboard API
 * GET /api/reports/dashboard.php - Dashboard data for homepage
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonError('Method not allowed', 405);
}

$db = getDB();
$companyId = getCompanyId();
$companyWhere = $companyId ? "AND c.company_id = $companyId" : "";

// Summary stats
$statsWhere = $companyId ? "WHERE company_id = $companyId" : "";
$stats = $db->query("SELECT 
    COUNT(*) as total_contents,
    SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) as available,
    SUM(CASE WHEN status = 'testing' THEN 1 ELSE 0 END) as testing,
    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
    FROM contents $statsWhere")->fetch();

$testStats = $db->query("SELECT 
    COUNT(*) as total_tests,
    SUM(CASE WHEN t.status = 'active' THEN 1 ELSE 0 END) as active_tests,
    SUM(CASE WHEN t.status IN ('completed','stopped') THEN 1 ELSE 0 END) as done_tests
    FROM tests t
    JOIN contents c ON t.content_id = c.id
    WHERE 1=1 $companyWhere")->fetch();

// Top Revenue (highest earning clips)
$topRevenue = $db->query("SELECT c.id, c.auto_name, c.work_type, c.thumbnail_path, c.creator_id,
    u.display_name as creator_name,
    SUM(tr.revenue) as total_revenue
    FROM contents c
    JOIN tests t ON t.content_id = c.id
    JOIN test_results tr ON tr.test_id = t.id
    JOIN users u ON c.creator_id = u.id
    WHERE 1=1 $companyWhere
    GROUP BY c.id
    ORDER BY total_revenue DESC
    LIMIT 5")->fetchAll();

// Top Ad Spend (highest spending clips)
$topSpend = $db->query("SELECT c.id, c.auto_name, c.work_type, c.thumbnail_path, c.creator_id,
    u.display_name as creator_name,
    SUM(tr.ad_spend) as total_spend
    FROM contents c
    JOIN tests t ON t.content_id = c.id
    JOIN test_results tr ON tr.test_id = t.id
    JOIN users u ON c.creator_id = u.id
    WHERE 1=1 $companyWhere
    GROUP BY c.id
    ORDER BY total_spend DESC
    LIMIT 5")->fetchAll();

// Top Profit (revenue - ad_spend)
$topProfit = $db->query("SELECT c.id, c.auto_name, c.work_type, c.thumbnail_path, c.creator_id,
    u.display_name as creator_name,
    SUM(tr.revenue) - SUM(tr.ad_spend) as profit,
    SUM(tr.revenue) as total_revenue,
    SUM(tr.ad_spend) as total_spend
    FROM contents c
    JOIN tests t ON t.content_id = c.id
    JOIN test_results tr ON tr.test_id = t.id
    JOIN users u ON c.creator_id = u.id
    WHERE 1=1 $companyWhere
    GROUP BY c.id
    ORDER BY profit DESC
    LIMIT 5")->fetchAll();

// Tier List (S/A/B/C/D by ROAS)
$tierData = $db->query("SELECT c.id, c.auto_name, c.work_type, c.thumbnail_path, c.status, c.creator_id,
    u.display_name as creator_name,
    SUM(tr.revenue) as total_revenue,
    SUM(tr.ad_spend) as total_spend,
    CASE WHEN SUM(tr.ad_spend) > 0 THEN SUM(tr.revenue) / SUM(tr.ad_spend) ELSE 0 END as roas
    FROM contents c
    JOIN tests t ON t.content_id = c.id
    JOIN test_results tr ON tr.test_id = t.id
    JOIN users u ON c.creator_id = u.id
    WHERE 1=1 $companyWhere
    GROUP BY c.id
    HAVING total_spend > 0
    ORDER BY roas DESC")->fetchAll();

// Assign tiers
$tiers = [];
foreach ($tierData as $item) {
    $roas = floatval($item['roas']);
    if ($roas >= 5) $item['tier'] = 'S';
    elseif ($roas >= 3) $item['tier'] = 'A';
    elseif ($roas >= 2) $item['tier'] = 'B';
    elseif ($roas >= 1) $item['tier'] = 'C';
    else $item['tier'] = 'D';
    $tiers[] = $item;
}

// Recent uploads (timeline)
$recentUploads = $db->query("SELECT c.id, c.auto_name, c.work_type, c.thumbnail_path, c.content_type,
    c.created_at, c.status,
    u.display_name as creator_name
    FROM contents c
    JOIN users u ON c.creator_id = u.id
    WHERE 1=1 $companyWhere
    ORDER BY c.created_at DESC
    LIMIT 10")->fetchAll();

jsonSuccess([
    'stats' => array_merge($stats, $testStats),
    'top_revenue' => $topRevenue,
    'top_spend' => $topSpend,
    'top_profit' => $topProfit,
    'tier_list' => $tiers,
    'recent_uploads' => $recentUploads,
]);
