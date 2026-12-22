<?php
/**
 * Callback to receive 'code' and exchange for 'refresh_token'
 */
require_once __DIR__ . '/config.php';
header('Content-Type: text/html; charset=utf-8');
requireRole('admin');

$code = $_GET['code'] ?? null;
if (!$code) {
    die("No code provided.");
}

$configFile = __DIR__ . '/credentials/oauth-client.json';
$oauthConfig = json_decode(file_get_contents($configFile), true);
$web = $oauthConfig['web'] ?? $oauthConfig['installed'] ?? null;

$ch = curl_init('https://oauth2.googleapis.com/token');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POSTFIELDS => http_build_query([
        'code' => $code,
        'client_id' => $web['client_id'],
        'client_secret' => $web['client_secret'],
        'redirect_uri' => 'https://content.tracker.prima49.com/backend/oauth-callback.php',
        'grant_type' => 'authorization_code'
    ]),
    CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
    CURLOPT_SSL_VERIFYPEER => false
]);

$response = curl_exec($ch);
curl_close($ch);

$data = json_decode($response, true);

if (isset($data['refresh_token'])) {
    file_put_contents(__DIR__ . '/credentials/drive-refresh-token.json', json_encode([
        'client_id' => $web['client_id'],
        'client_secret' => $web['client_secret'],
        'refresh_token' => $data['refresh_token']
    ], JSON_PRETTY_PRINT));

    echo "<h2>✅ สำเร็จ! กุญแจถาวรถูกสร้างเรียบร้อยแล้ว</h2>";
    echo "<p>คุณสามารถกลับไปที่เว็บไซต์และกด Sync ได้เลย (ผู้ใช้คนอื่นไม่ต้องล็อกอินอีกแล้ว)</p>";
    echo "<a href='/manage/backup'>กลับไปหน้า Backup</a>";
} else {
    echo "<h2>❌ ผิดพลาด</h2>";
    echo "<pre>" . print_r($data, true) . "</pre>";
    echo "<p>ไม่ได้รับ Refresh Token ลองไปที่ <a href='https://myaccount.google.com/permissions'>Google Account</a> ถอนการอนุญาต Content Tracker แล้วลองทำใหม่</p>";
}
