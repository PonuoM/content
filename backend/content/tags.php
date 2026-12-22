<?php
/**
 * Tags in use, most-used first — for tag suggestions while typing and the "popular tags" chips.
 *   GET ?q=ใบ&limit=20   → [{name, count}]
 */
require_once __DIR__ . '/../config.php';

requireAuth();
if ($_SERVER['REQUEST_METHOD'] !== 'GET') jsonError('Method not allowed', 405);

$db = getDB();
$where = "tags IS NOT NULL AND tags <> ''";
$params = [];
if ($companyId = getCompanyId()) {
    $where .= " AND company_id = ?";
    $params[] = $companyId;
}
$stmt = $db->prepare("SELECT tags FROM contents WHERE $where");
$stmt->execute($params);

$counts = [];   // lowercased key → [display name, count]
foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $row) {
    foreach (explode(',', $row) as $t) {
        $t = trim($t);
        if ($t === '') continue;
        $k = mb_strtolower($t);
        if (!isset($counts[$k])) $counts[$k] = [$t, 0];
        $counts[$k][1]++;
    }
}

$q = mb_strtolower(trim(ltrim((string)getParam('q', ''), '#')));
$limit = min(100, max(1, (int)getParam('limit', 30)));
$out = [];
foreach ($counts as $k => [$name, $n]) {
    if ($q !== '' && mb_strpos($k, $q) === false) continue;
    $out[] = ['name' => $name, 'count' => $n, 'starts' => $q !== '' && mb_strpos($k, $q) === 0];
}
// Prefix matches first, then by use
usort($out, fn($a, $b) => [$b['starts'], $b['count'], $a['name']] <=> [$a['starts'], $a['count'], $b['name']]);
$out = array_map(fn($t) => ['name' => $t['name'], 'count' => $t['count']], array_slice($out, 0, $limit));
jsonSuccess($out);
