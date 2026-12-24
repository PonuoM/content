<?php
/**
 * Download Log API
 * POST — Log a download/test action
 * GET  — Get download count for a content by current user
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $user = requireAuth();
        $contentId = intval(getParam('content_id'));
        if (!$contentId) jsonError('Missing content_id');
        requireContentAccess($user, $contentId);

        $db = getDB();

        // Get user's download count for this content
        $stmt = $db->prepare("SELECT COUNT(*) as my_downloads FROM download_logs WHERE content_id = ? AND user_id = ? AND action = 'download'");
        $stmt->execute([$contentId, $user['id']]);
        $myDownloads = $stmt->fetch()['my_downloads'];

        // Get total download count
        $stmt = $db->prepare("SELECT COUNT(*) as total_downloads FROM download_logs WHERE content_id = ? AND action = 'download'");
        $stmt->execute([$contentId]);
        $totalDownloads = $stmt->fetch()['total_downloads'];

        // Get user's test count
        $stmt = $db->prepare("SELECT COUNT(*) as my_tests FROM download_logs WHERE content_id = ? AND user_id = ? AND action = 'test'");
        $stmt->execute([$contentId, $user['id']]);
        $myTests = $stmt->fetch()['my_tests'];

        jsonSuccess([
            'my_downloads' => intval($myDownloads),
            'total_downloads' => intval($totalDownloads),
            'my_tests' => intval($myTests),
        ]);
        break;

    case 'POST':
        $user = requireAuth();
        $input = getJsonInput();
        if (empty($input)) {
            // Try form data
            $input = $_POST;
        }
        $contentId = intval($input['content_id'] ?? 0);
        $action = $input['action'] ?? 'download';
        if (!$contentId) jsonError('Missing content_id');
        if (!in_array($action, ['download', 'test'])) jsonError('Invalid action');
        requireContentAccess($user, $contentId);

        $db = getDB();
        $stmt = $db->prepare("INSERT INTO download_logs (content_id, user_id, action) VALUES (?, ?, ?)");
        $stmt->execute([$contentId, $user['id'], $action]);

        // Update the counter on the main contents table
        $db->prepare("UPDATE contents SET download_count = download_count + 1 WHERE id = ?")->execute([$contentId]);

        // Return updated counts
        $stmt = $db->prepare("SELECT COUNT(*) as my_downloads FROM download_logs WHERE content_id = ? AND user_id = ? AND action = 'download'");
        $stmt->execute([$contentId, $user['id']]);
        $myDownloads = $stmt->fetch()['my_downloads'];

        jsonSuccess([
            'my_downloads' => intval($myDownloads),
            'logged' => true,
        ], 'บันทึกสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
