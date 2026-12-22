<?php
/**
 * View tracking API
 * POST /api/content/view.php  { content_id }  — increments view_count
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonError('Method not allowed', 405);
}

$input = getJsonInput();
$contentId = intval($input['content_id'] ?? 0);

if (!$contentId) jsonError('กรุณาระบุ content_id');

$db = getDB();
$db->prepare("UPDATE contents SET view_count = view_count + 1 WHERE id = ?")->execute([$contentId]);

jsonSuccess(['view_count' => $db->query("SELECT view_count FROM contents WHERE id = $contentId")->fetchColumn()]);
