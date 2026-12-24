<?php
/**
 * Clip transcripts ("search by what is said in the clip").
 *
 * For signed-in users:
 *   GET ?content_id=123                       → transcript + segments of one clip (watch page)
 *
 * For the transcription worker (Typhoon ASR on the VPS), authenticated with
 * "Authorization: Bearer <token>" (or "X-Worker-Token: <token>") where the token is the content of
 * backend/credentials/transcribe-token.txt (no file = worker API switched off):
 *   GET  ?action=next&limit=5                 → claim the next videos to transcribe
 *   POST {action:'result', content_id, text, segments:[{start,end,text}], model, duration}
 *   POST {action:'fail',   content_id, error}
 *   GET  ?action=stats                        → backlog counts
 */
require_once __DIR__ . '/../config.php';

const TRANSCRIBE_MAX_ATTEMPTS = 3;
const TRANSCRIBE_CLAIM_MINUTES = 30;   // a claim not finished in this time is offered again

function workerToken(): ?string {
    $f = __DIR__ . '/../credentials/transcribe-token.txt';
    if (!is_file($f)) return null;
    $t = trim((string)file_get_contents($f));
    return strlen($t) >= 32 ? $t : null;
}

function isWorkerRequest(): bool {
    // Some Apache/PHP-FPM setups drop the Authorization header, so X-Worker-Token works too
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $given = preg_match('/^Bearer\s+(\S+)$/', $h, $m) ? $m[1] : trim((string)($_SERVER['HTTP_X_WORKER_TOKEN'] ?? ''));
    $token = workerToken();
    return $given !== '' && $token !== null && hash_equals($token, $given);
}

/** Keeps only well-formed segments, rounded, in time order. */
function cleanSegments($raw): array {
    $out = [];
    foreach ((array)$raw as $s) {
        if (!is_array($s)) continue;
        $text = trim((string)($s['text'] ?? ''));
        if ($text === '') continue;
        $start = max(0, (float)($s['start'] ?? 0));
        $end = max($start, (float)($s['end'] ?? $start));
        $out[] = ['start' => round($start, 2), 'end' => round($end, 2), 'text' => mb_substr($text, 0, 4000)];
    }
    usort($out, fn($a, $b) => $a['start'] <=> $b['start']);
    return $out;
}

$db = getDB();
$method = $_SERVER['REQUEST_METHOD'];
$action = getParam('action', '');

// ───────────────────────── Worker API ─────────────────────────
if (isWorkerRequest()) {
    if ($method === 'GET' && $action === 'stats') {
        $rows = $db->query("SELECT COALESCE(t.status, 'not_started') AS status, COUNT(*) AS n
            FROM contents c LEFT JOIN content_transcripts t ON t.content_id = c.id
            WHERE c.work_type = 'video' GROUP BY COALESCE(t.status, 'not_started')")->fetchAll();
        jsonSuccess(array_column($rows, 'n', 'status'));
    }

    if ($method === 'GET' && $action === 'next') {
        $limit = max(1, min(20, (int)getParam('limit', 5)));
        // Videos never tried, failed ones with attempts left, and stale claims
        $sql = "SELECT c.id, c.file_path, c.file_type, c.backup_drive_id, c.drive_file_id
            FROM contents c LEFT JOIN content_transcripts t ON t.content_id = c.id
            WHERE c.work_type = 'video' AND (
                t.content_id IS NULL
                OR (t.status = 'failed' AND t.attempts < " . TRANSCRIBE_MAX_ATTEMPTS . ")
                OR (t.status = 'processing' AND t.claimed_at < NOW() - INTERVAL " . TRANSCRIBE_CLAIM_MINUTES . " MINUTE)
            )
            ORDER BY c.created_at DESC LIMIT $limit";
        $items = $db->query($sql)->fetchAll();
        $claim = $db->prepare("INSERT INTO content_transcripts (content_id, status, attempts, claimed_at)
            VALUES (?, 'processing', 1, NOW())
            ON DUPLICATE KEY UPDATE status = 'processing', attempts = attempts + 1, claimed_at = NOW(), error = NULL");
        $out = [];
        foreach ($items as $it) {
            $claim->execute([$it['id']]);
            $hostFile = !empty($it['file_path']) && file_exists(UPLOAD_DIR . $it['file_path']);
            $out[] = [
                'content_id' => (int)$it['id'],
                'file_type' => $it['file_type'],
                // Where the worker fetches the bytes from: a host file, else the Drive copy
                'source' => $hostFile ? 'host' : 'drive',
                'host_path' => $hostFile ? '/uploads/' . $it['file_path'] : null,
                'drive_id' => $hostFile ? null : ($it['backup_drive_id'] ?: $it['drive_file_id'] ?: null),
            ];
        }
        jsonSuccess($out);
    }

    if ($method === 'POST') {
        $in = getJsonInput();
        $id = (int)($in['content_id'] ?? 0);
        $exists = $db->prepare("SELECT 1 FROM contents WHERE id = ? AND work_type = 'video'");
        $exists->execute([$id]);
        if (!$id || !$exists->fetchColumn()) jsonError('ไม่พบวิดีโอนี้', 404);

        if (($in['action'] ?? '') === 'result') {
            $segments = cleanSegments($in['segments'] ?? []);
            $text = trim((string)($in['text'] ?? ''));
            if ($text === '' && $segments) $text = implode(' ', array_column($segments, 'text'));
            $status = $text === '' ? 'no_speech' : 'done';
            $db->prepare("INSERT INTO content_transcripts (content_id, status, text, segments, model, audio_seconds, claimed_at)
                    VALUES (?, ?, ?, ?, ?, ?, NULL)
                ON DUPLICATE KEY UPDATE status = VALUES(status), text = VALUES(text), segments = VALUES(segments),
                    model = VALUES(model), audio_seconds = VALUES(audio_seconds), error = NULL, claimed_at = NULL")
               ->execute([$id, $status, $text ?: null, $segments ? json_encode($segments, JSON_UNESCAPED_UNICODE) : null,
                          mb_substr((string)($in['model'] ?? ''), 0, 100) ?: null,
                          isset($in['duration']) ? round((float)$in['duration'], 2) : null]);
            jsonSuccess(['status' => $status, 'segments' => count($segments)]);
        }

        if (($in['action'] ?? '') === 'fail') {
            $db->prepare("INSERT INTO content_transcripts (content_id, status, attempts, error) VALUES (?, 'failed', 1, ?)
                ON DUPLICATE KEY UPDATE status = 'failed', error = VALUES(error), claimed_at = NULL")
               ->execute([$id, mb_substr((string)($in['error'] ?? 'unknown'), 0, 500)]);
            jsonSuccess(['status' => 'failed']);
        }
        jsonError('action ไม่ถูกต้อง');
    }
    jsonError('Method not allowed', 405);
}

// ───────────────────────── Users ─────────────────────────
$user = requireAuth();
if ($method !== 'GET') jsonError('Method not allowed', 405);

$id = (int)getParam('content_id', 0);
if (!$id) jsonError('กรุณาระบุผลงาน');
requireContentAccess($user, $id);
$s = $db->prepare("SELECT status, text, segments, model, audio_seconds, updated_at FROM content_transcripts WHERE content_id = ?");
$s->execute([$id]);
$row = $s->fetch();
if (!$row) jsonSuccess(['status' => 'none', 'segments' => []]);
jsonSuccess([
    'status' => $row['status'] === 'processing' || $row['status'] === 'failed' ? 'pending' : $row['status'],
    'segments' => $row['segments'] ? json_decode($row['segments'], true) : [],
    'model' => $row['model'],
    'duration' => $row['audio_seconds'] !== null ? (float)$row['audio_seconds'] : null,
    'updated_at' => $row['updated_at'],
]);
