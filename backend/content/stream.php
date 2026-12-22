<?php
/**
 * Stream API — Proxies Google Drive API strictly for Video Streaming
 * GET /api/content/stream.php?id=...
 */

// We need config for GDRIVE_CREDENTIALS constant, but MUST override the JSON Content-Type header it sets
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/GoogleDriveHelper.php';

// Override the application/json content-type set by config.php
// We will set the correct video/* type from Drive's response headers
header_remove('Content-Type');

// Remove time limit for large video streaming
set_time_limit(0);

// Close session early to prevent blocking other requests from the same user
session_write_close();

$fileId = isset($_GET['id']) ? trim($_GET['id']) : '';
if (!$fileId) {
    header('Content-Type: application/json');
    http_response_code(400);
    die(json_encode(['error' => 'Missing file ID']));
}

if (!GDRIVE_ENABLED) {
    header('Content-Type: application/json');
    http_response_code(503);
    die(json_encode(['error' => 'Drive not configured']));
}

$drive = new GoogleDriveHelper(GDRIVE_CREDENTIALS);
try {
    $token = $drive->getAccessToken();
} catch (Exception $e) {
    header('Content-Type: application/json');
    http_response_code(500);
    die(json_encode(['error' => 'Drive authentication failed: ' . $e->getMessage()]));
}

$url = "https://www.googleapis.com/drive/v3/files/" . urlencode($fileId) . "?alt=media";

$requestHeaders = [
    "Authorization: Bearer $token"
];

// Pass Range header through so video scrubbing works
if (!empty($_SERVER['HTTP_RANGE'])) {
    $requestHeaders[] = "Range: " . $_SERVER['HTTP_RANGE'];
}

$ch = curl_init();
curl_setopt($ch, CURLOPT_URL, $url);
curl_setopt($ch, CURLOPT_HTTPHEADER, $requestHeaders);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, false); // Stream directly, don't buffer in memory
curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);

// If download mode, force browser to save the file
$isDownload = !empty($_GET['download']);
$downloadName = $isDownload && !empty($_GET['filename']) ? $_GET['filename'] : '';
$dispositionSent = false;

// MIME -> extension, used only when the caller did not supply a filename.
// Never assume .mp4 here: this endpoint also serves images and PDFs.
$mimeExt = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
    'video/mp4'  => 'mp4',
    'video/webm' => 'webm',
    'video/quicktime' => 'mov',
    'video/x-msvideo' => 'avi',
    'application/pdf' => 'pdf',
];

// Strip CR/LF and quoting so a crafted filename cannot inject headers,
// and emit both the ASCII fallback and the RFC 5987 form so Thai names survive.
$sendDisposition = function ($name) use (&$dispositionSent) {
    $name = str_replace([chr(13), chr(10), chr(0), '"', chr(92), '/'], '', $name);
    $name = trim($name);
    if ($name === '') return;
    $ascii = preg_replace('/[^\x20-\x7E]/', '_', $name);
    header('Content-Disposition: attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name));
    $dispositionSent = true;
};

if ($downloadName !== '') {
    $sendDisposition($downloadName);
}

// Passthrough headers from Google's response to the browser
$blockedHeaders = ['content-disposition', 'transfer-encoding', 'connection', 'x-frame-options', 'content-security-policy'];
curl_setopt($ch, CURLOPT_HEADERFUNCTION, function($curl, $header) use ($blockedHeaders, $isDownload, &$dispositionSent, $mimeExt, $fileId, $sendDisposition) {
    $len = strlen($header);
    $headerStr = trim($header);

    if (empty($headerStr)) return $len;

    if (stripos($headerStr, 'HTTP/') === 0) {
        preg_match('#HTTP/[\d\.]+\s+(\d+)#', $headerStr, $matches);
        if (isset($matches[1])) {
            http_response_code(intval($matches[1]));
        }
    } else {
        $parts = explode(':', $headerStr, 2);
        if (count($parts) === 2) {
            $name = strtolower(trim($parts[0]));
            if (!in_array($name, $blockedHeaders)) {
                header($headerStr, true); // Replace to avoid duplicates
            }
            // No filename supplied by the caller -> derive one from Drive's own
            // Content-Type instead of guessing an extension up front.
            if ($name === 'content-type' && $isDownload && !$dispositionSent) {
                $mime = strtolower(trim(explode(';', $parts[1])[0]));
                $ext = isset($mimeExt[$mime]) ? $mimeExt[$mime] : 'bin';
                $sendDisposition('content_' . $fileId . '.' . $ext);
            }
        }
    }

    return $len;
});

// Execute — cURL streams the body directly to PHP output buffer which sends to browser
curl_exec($ch);
curl_close($ch);
