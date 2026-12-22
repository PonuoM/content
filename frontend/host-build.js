/**
 * Host Build Script
 * Builds frontend and assembles everything for FTP deployment
 * 
 * Usage: npm run host:build
 * Output: ./host/ folder ready for FileZilla upload
 * 
 * Remote: /domains/prima49.com/public_html/content_tracker
 * URL:    https://content.tracker.prima49.com
 */

import { execSync } from 'child_process'
import { cpSync, mkdirSync, rmSync, existsSync, writeFileSync, readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'

const ROOT = resolve(import.meta.dirname, '..')
const HOST_DIR = join(ROOT, 'host')
const FRONTEND_DIR = join(ROOT, 'frontend')
const API_DIR = join(ROOT, 'backend')

// Production DB credentials live in frontend/host-secrets.json (git-ignored).
// Format: { "DB_NAME": "...", "DB_USER": "...", "DB_PASS": "..." }
const SECRETS_FILE = join(FRONTEND_DIR, 'host-secrets.json')
if (!existsSync(SECRETS_FILE)) {
  console.error('Missing frontend/host-secrets.json (production DB credentials). See host-build.js.')
  process.exit(1)
}
const HOST_SECRETS = JSON.parse(readFileSync(SECRETS_FILE, 'utf-8'))

console.log('🚀 Content Tracker — Host Build')
console.log('================================\n')

// Step 1: Clean host directory
console.log('🧹 Cleaning host/ directory...')
if (existsSync(HOST_DIR)) {
  rmSync(HOST_DIR, { recursive: true })
}
mkdirSync(HOST_DIR, { recursive: true })

// Step 2: Build frontend
console.log('📦 Building frontend (Vite)...')
execSync('npm run build', { cwd: FRONTEND_DIR, stdio: 'inherit' })

// Step 3: Copy frontend dist
console.log('\n📁 Copying frontend build...')
cpSync(join(FRONTEND_DIR, 'dist'), HOST_DIR, { recursive: true })

// Step 4: Copy API files
console.log('📁 Copying API files...')
const apiDest = join(HOST_DIR, 'backend')
cpSync(API_DIR, apiDest, { recursive: true })

// Step 5: Remove unnecessary files from api
const removeFiles = ['migrate-drive.php', 'migrate-backup.php', 'setup-drive.php', '.htaccess', 'credentials/transcribe-token.txt']
for (const f of removeFiles) {
  const p = join(apiDest, f)
  if (existsSync(p)) {
    rmSync(p, { recursive: true })
    console.log(`  🗑  Removed backend/${f}`)
  }
}

// Step 6: Write production config.php
console.log('⚙️  Writing production config.php...')
const prodConfig = `<?php
/**
 * Content Tracker — Production Config
 * Host: content.tracker.prima49.com
 */

date_default_timezone_set('Asia/Bangkok');

error_reporting(E_ALL);
ini_set('display_errors', 0); // Hide HTML errors

set_exception_handler(function ($e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Fatal Error: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE);
    exit;
});

// CORS
header('Access-Control-Allow-Origin: https://content.tracker.prima49.com');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Database
define('DB_HOST', 'localhost');
define('DB_NAME', '${HOST_SECRETS.DB_NAME}');
define('DB_USER', '${HOST_SECRETS.DB_USER}');
define('DB_PASS', '${HOST_SECRETS.DB_PASS}');
define('DB_CHARSET', 'utf8mb4');

// File Upload
define('UPLOAD_DIR', __DIR__ . '/../uploads/');
define('MAX_FILE_SIZE', 2 * 1024 * 1024 * 1024); // 2GB
define('ALLOWED_IMAGE_TYPES', ['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
define('ALLOWED_VIDEO_TYPES', ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']);
define('ALLOWED_DOCUMENT_TYPES', ['application/pdf']);
define('MAX_DOCUMENT_SIZE', 50 * 1024 * 1024); // 50MB for PDF documents

// AI (disabled for now)
define('OPENAI_API_KEY', '');
define('OPENAI_MODEL', 'gpt-4o-mini');

// Google Drive (Refresh Token or Service Account)
$credFile = file_exists(__DIR__ . '/credentials/drive-refresh-token.json') ? __DIR__ . '/credentials/drive-refresh-token.json' : __DIR__ . '/credentials/service-account.json';
define('GDRIVE_CREDENTIALS', $credFile);
define('GDRIVE_FOLDER_ID', '');
define('GDRIVE_ENABLED', file_exists(GDRIVE_CREDENTIALS));

// Session (PHP <= 7.2 compatible)
session_set_cookie_params(86400, '/; samesite=Lax', '.tracker.prima49.com', true, true);
session_start();

// JWT
define('JWT_SECRET', 'ct_prod_' . md5('content-tracker-prima49'));
define('JWT_EXPIRE', 86400);

// ============================================================
// Helper Functions (keep same as dev)
// ============================================================
function getDB() {
    static $pdo = null;
    if ($pdo === null) {
        try {
            $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) {
            jsonError('Database connection failed: ' . $e->getMessage(), 500);
        }
    }
    return $pdo;
}

function jsonSuccess($data = null, $message = 'OK') {
    echo json_encode(['success' => true, 'message' => $message, 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}

function jsonError($message, $code = 400) {
    http_response_code($code);
    echo json_encode(['success' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function getJsonInput() {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

function getParam($key, $default = null) {
    return $_GET[$key] ?? $_POST[$key] ?? $default;
}

// Every session signed in before this time is signed out (bump it to force everyone to sign in again)
define('SESSION_EPOCH', 1797867564);

function getCurrentUser() {
    if (session_status() === PHP_SESSION_NONE) session_start();
    if (!isset($_SESSION['user'])) {
        return null;
    }
    if ((int)($_SESSION['user']['login_at'] ?? 0) < SESSION_EPOCH) {
        unset($_SESSION['user']);
        return null;
    }
    return $_SESSION['user'];
}

function requireAuth() {
    $user = getCurrentUser();
    if (!$user) {
        jsonError('กรุณาเข้าสู่ระบบ', 401);
    }
    return $user;
}

function optionalAuth() {
    return getCurrentUser();
}

function requireRole(...$roles) {
    $user = requireAuth();
    if (!in_array($user['role'], $roles)) {
        jsonError('ไม่มีสิทธิ์เข้าถึง', 403);
    }
    return $user;
}

// Company Helpers
function getCompanyId() {
    $id = getParam('company_id');
    return $id !== null ? (int)$id : null;
}

// Master-data scope: non-admin users are locked to their own company (can't spoof ?company_id=)
function getScopedCompanyId($user = null) {
    $user = $user ?? getCurrentUser();
    if ($user && $user['role'] !== 'admin' && !empty($user['company_id'])) {
        return (int)$user['company_id'];
    }
    return getCompanyId();
}

// Admin role, or a user granted the "manage_data" permission
function requireManageData() {
    $user = requireAuth();
    if ($user['role'] === 'admin') return $user;
    $perms = $user['permissions'] ?? null;
    if (is_array($perms) && in_array('manage_data', $perms, true)) return $user;
    jsonError('ไม่มีสิทธิ์จัดการข้อมูลหลัก', 403);
}

function getCompanies() {
    $db = getDB();
    return $db->query("SELECT id, name, is_active FROM companies WHERE is_active = 1 ORDER BY name")->fetchAll();
}
`
writeFileSync(join(apiDest, 'config.php'), prodConfig, 'utf-8')

// Step 7: Copy uploads directory (empty structure)
console.log('📁 Creating uploads directory...')
mkdirSync(join(HOST_DIR, 'uploads'), { recursive: true })
writeFileSync(join(HOST_DIR, 'uploads', '.gitkeep'), '')

// Step 8: Create root .htaccess for SPA + API routing
console.log('⚙️  Writing .htaccess...')
const htaccess = `# Content Tracker — Apache Config
# SPA routing + API passthrough

RewriteEngine On

# Force HTTPS
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# Backend requests → pass to PHP
RewriteRule ^backend/ - [L]

# Uploaded files → serve directly
RewriteRule ^uploads/ - [L]

# If file exists → serve it (JS, CSS, images, etc.)
RewriteCond %{REQUEST_FILENAME} -f
RewriteRule ^ - [L]

# Everything else → index.html (SPA fallback)
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [L]

# Prevent caching of index.html so Vite updates apply instantly
<FilesMatch "\.html$">
    FileETag None
    Header unset ETag
    Header set Cache-Control "max-age=0, no-cache, no-store, must-revalidate"
    Header set Pragma "no-cache"
    Header set Expires "Wed, 11 Jan 1984 05:00:00 GMT"
</FilesMatch>
`
writeFileSync(join(HOST_DIR, '.htaccess'), htaccess, 'utf-8')

// Step 8b: Create .user.ini for PHP settings (CGI/FPM compatible)
console.log('⚙️  Writing .user.ini...')
const userIni = `upload_max_filesize = 2048M
post_max_size = 2050M
max_execution_time = 3600
max_input_time = 3600
memory_limit = 2050M
`
writeFileSync(join(HOST_DIR, '.user.ini'), userIni, 'utf-8')

// Step 9: Copy database schema
console.log('📁 Copying database schema...')
mkdirSync(join(HOST_DIR, 'database'), { recursive: true })
cpSync(join(ROOT, 'database', 'production-schema.sql'), join(HOST_DIR, 'database', 'production-schema.sql'))

// Step 10: Summary
console.log('\n✅ Build complete!')
console.log('================================')
console.log(`📂 Output: ${HOST_DIR}`)
console.log('')
console.log('Structure:')

function listDir(dir, prefix = '') {
  const entries = readdirSync(dir, { withFileTypes: true })
  entries.forEach((entry, i) => {
    const isLast = i === entries.length - 1
    const connector = isLast ? '└── ' : '├── '
    console.log(`${prefix}${connector}${entry.name}${entry.isDirectory() ? '/' : ''}`)
    if (entry.isDirectory() && !['node_modules', 'assets'].includes(entry.name)) {
      listDir(join(dir, entry.name), prefix + (isLast ? '    ' : '│   '))
    }
  })
}
listDir(HOST_DIR)

console.log('')
console.log('📋 Next steps:')
console.log('   1. Upload host/ contents via FileZilla to:')
console.log('      /domains/prima49.com/public_html/content_tracker')
console.log('   2. Visit https://content.tracker.prima49.com')
