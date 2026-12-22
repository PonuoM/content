<?php
/**
 * Reports API
 * GET /api/reports/summary.php - Get performance summary
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'GET') {
    jsonError('Method not allowed', 405);
}

$db = getDB();
$companyId = getCompanyId();
$companyWhere = $companyId ? "AND c.company_id = $companyId" : "";

// Overall stats
$stats = $db->query("SELECT 
    COUNT(*) as total_contents,
    SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) as available,
    SUM(CASE WHEN status = 'testing' THEN 1 ELSE 0 END) as testing,
    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
    (SELECT COUNT(DISTINCT t2.content_id) FROM tests t2 JOIN contents c2 ON t2.content_id = c2.id WHERE t2.status IN ('completed','stopped') " . ($companyId ? "AND c2.company_id = $companyId" : "") . ") as tested_contents,
    AVG(ai_score) as avg_score
    FROM contents" . ($companyId ? " WHERE company_id = $companyId" : ""))->fetch();

// Top performing content
$topContent = $db->query("SELECT c.id, c.auto_name, c.ai_score, c.ai_insight, c.work_type,
    c.file_path, c.thumbnail_path, c.backup_drive_id,
    SUM(tr.revenue) as total_revenue,
    SUM(tr.ad_spend) as total_spend,
    SUM(tr.leads) as total_leads,
    SUM(tr.orders) as total_orders,
    CASE WHEN SUM(tr.ad_spend) > 0 THEN SUM(tr.revenue) / SUM(tr.ad_spend) ELSE 0 END as roas
    FROM contents c
    JOIN tests t ON t.content_id = c.id
    JOIN test_results tr ON tr.test_id = t.id
    WHERE 1=1 $companyWhere
    GROUP BY c.id
    ORDER BY roas DESC
    LIMIT 10")->fetchAll();
foreach ($topContent as &$tc) {
    if (!empty($tc['thumbnail_path'])) $tc['thumbnail_url'] = '/uploads/' . $tc['thumbnail_path'];
    elseif ($tc['work_type'] === 'image' && !empty($tc['file_path']) && file_exists(UPLOAD_DIR . $tc['file_path'])) $tc['thumbnail_url'] = '/uploads/' . $tc['file_path'];
    elseif ($tc['work_type'] === 'image' && !empty($tc['backup_drive_id'])) $tc['thumbnail_url'] = '/backend/content/thumbnail.php?id=' . urlencode($tc['backup_drive_id']);
    else $tc['thumbnail_url'] = null;
    unset($tc['backup_drive_id']);
}
unset($tc);

// By content type
$byType = $db->query("SELECT c.content_type,
    COUNT(DISTINCT c.id) as count,
    SUM(tr.revenue) as total_revenue,
    SUM(tr.ad_spend) as total_spend,
    SUM(tr.leads) as total_leads,
    AVG(c.ai_score) as avg_score
    FROM contents c
    LEFT JOIN tests t ON t.content_id = c.id
    LEFT JOIN test_results tr ON tr.test_id = t.id
    WHERE c.content_type != '' AND c.content_type IS NOT NULL $companyWhere
    GROUP BY c.content_type
    ORDER BY total_revenue DESC")->fetchAll();

// By plant
$byPlant = $db->query("SELECT p.name as plant_name,
    COUNT(DISTINCT c.id) as count,
    SUM(tr.revenue) as total_revenue,
    SUM(tr.ad_spend) as total_spend,
    SUM(tr.leads) as total_leads,
    AVG(c.ai_score) as avg_score
    FROM contents c
    LEFT JOIN plants p ON c.plant_id = p.id
    LEFT JOIN tests t ON t.content_id = c.id
    LEFT JOIN test_results tr ON tr.test_id = t.id
    WHERE c.plant_id IS NOT NULL $companyWhere
    GROUP BY c.plant_id
    ORDER BY total_revenue DESC")->fetchAll();

jsonSuccess([
    'stats' => $stats,
    'top_content' => $topContent,
    'by_type' => $byType,
    'by_plant' => $byPlant,
]);
