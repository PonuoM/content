<?php
/**
 * One-time setup script to generate Refresh Token for Server-to-Server Google Drive API
 */
require_once __DIR__ . '/config.php';
header('Content-Type: text/html; charset=utf-8');

// ONLY ADMIN CAN RUN THIS
requireRole('admin');

$configFile = __DIR__ . '/credentials/oauth-client.json';
if (!file_exists($configFile)) {
    die("<h2>ยังไม่มีไฟล์ credentials/oauth-client.json</h2><p>กรุณาดาวน์โหลดไฟล์ Client Secret (JSON) จาก Google Cloud Console แล้วนำมาวางที่ <code>backend/credentials/oauth-client.json</code></p>");
}

$oauthConfig = json_decode(file_get_contents($configFile), true);
$web = $oauthConfig['web'] ?? $oauthConfig['installed'] ?? null;

if (!$web) {
    die("รูปแบบไฟล์ JSON ไม่ถูกต้องรึเปล่า?");
}

$clientId = $web['client_id'];
$redirectUri = 'https://content.tracker.prima49.com/backend/oauth-callback.php';

$authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
    'client_id' => $clientId,
    'redirect_uri' => $redirectUri,
    'response_type' => 'code',
    'scope' => 'https://www.googleapis.com/auth/drive',
    'access_type' => 'offline',
    'prompt' => 'consent' // Forces consent screen to get refresh_token
]);

echo "<h2>ตั้งค่าการเชื่อมต่อ Google Drive ถาวร</h2>";
echo "<p>ระบบต้องขอสิทธิ์การเข้าถึง Drive ของคุณ <strong>เพียงครั้งเดียว</strong> เพื่อสร้างกุญแจถาวร (Refresh Token) เอาไว้ให้ Server ใช้ซิงก์ข้อมูลตลอดไปโดยไม่ต้องให้ใครมานั่งล็อกอินอีก</p>";
echo "<a href='$authUrl' style='padding: 10px 20px; background: #059669; color: white; text-decoration: none; border-radius: 6px;'>เชื่อมต่อ Google Drive ตอนนี้</a>";
