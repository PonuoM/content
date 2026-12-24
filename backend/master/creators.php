<?php
/**
 * Creators API
 * GET /api/master/creators.php - List users who are creators or admins for dropdown
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET') {
    jsonError('Method not allowed', 405);
}

$user = requireAuth();
$db = getDB();

$companyId = getCompanyId();

$sql = "SELECT id, display_name as name FROM users WHERE role IN ('creator', 'admin') AND is_active = 1";
$params = [];
if ($companyId) {
    // People of this company + those allowed to work in it
    $sql .= " AND (company_id = ? OR id IN (SELECT user_id FROM user_companies WHERE company_id = ?))";
    array_push($params, $companyId, $companyId);
}
$sql .= " ORDER BY display_name ASC";

$stmt = $db->prepare($sql);
$stmt->execute($params);
jsonSuccess($stmt->fetchAll());
