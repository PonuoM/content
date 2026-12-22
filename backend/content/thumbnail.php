<?php
/**
 * Thumbnail Proxy — Fetches Google Drive auto-generated video/image thumbnails
 * GET /backend/content/thumbnail.php?id=...
 */
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/GoogleDriveHelper.php';

header_remove('Content-Type');
session_write_close();

$fileId = isset($_GET['id']) ? trim($_GET['id']) : '';
if (!$fileId || !GDRIVE_ENABLED) {
    http_response_code(400);
    die();
}

$drive = new GoogleDriveHelper(GDRIVE_CREDENTIALS);
try {
    $token = $drive->getAccessToken();
} catch (Exception $e) {
    http_response_code(500);
    die();
}

// Step 1: Get thumbnailLink from Drive API metadata
$metaUrl = "https://www.googleapis.com/drive/v3/files/$fileId?fields=thumbnailLink,mimeType";
$ch = curl_init($metaUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Authorization: Bearer $token"],
    CURLOPT_SSL_VERIFYPEER => false,
]);
$metaResponse = curl_exec($ch);
curl_close($ch);

$meta = json_decode($metaResponse, true);
$thumbnailLink = $meta['thumbnailLink'] ?? null;
$mimeType = $meta['mimeType'] ?? '';

// Let all types (video/image) fall completely through to the highly-optimized thumbnailLink.
// This prevents large original image downloads from timing out or hitting Google Drive limits.

if (!$thumbnailLink) {
    // No thumbnail generated yet — return a simple SVG placeholder
    header('Content-Type: image/svg+xml');
    header('Cache-Control: no-cache');
    echo '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="225" viewBox="0 0 400 225">
        <rect width="400" height="225" fill="#1e293b"/>
        <circle cx="200" cy="112" r="30" fill="rgba(255,255,255,0.15)"/>
        <polygon points="192,98 192,126 218,112" fill="rgba(255,255,255,0.8)"/>
        <text x="200" y="165" font-family="sans-serif" font-size="12" fill="rgba(255,255,255,0.4)" text-anchor="middle">Cloud Storage</text>
    </svg>';
    exit;
}

// Make it larger (replace =s220 or similar with =s800)
$thumbnailLink = preg_replace('/=s\d+$/', '=s800', $thumbnailLink);

// Step 2: Fetch the generated thumbnail — NO Authorization header needed (it's a signed URL)
$ch = curl_init($thumbnailLink);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => false,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_SSL_VERIFYPEER => false,
    // No Authorization header — thumbnailLink is already a Google-signed URL
]);

curl_setopt($ch, CURLOPT_HEADERFUNCTION, function($curl, $header) {
    $h = trim($header);
    if (stripos($h, 'content-type:') === 0 || stripos($h, 'content-length:') === 0) {
        header($h, true);
    }
    return strlen($header);
});

header('Cache-Control: public, max-age=86400');
curl_exec($ch);
curl_close($ch);
