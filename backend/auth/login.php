<?php
/**
 * Simple Authentication API
 * POST /api/auth/login.php - Login
 * POST /api/auth/login.php?action=logout - Logout
 * GET  /api/auth/login.php - Get current user
 */
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../lib/password_policy.php';

const LOGIN_MAX_FAILS = 5;      // wrong passwords allowed …
const LOGIN_WINDOW_MIN = 15;    // … within this many minutes
const LOGIN_MAX_FAILS_IP = 30;  // per IP (shared office connections)

function clientIp(): string {
    return substr($_SERVER['REMOTE_ADDR'] ?? 'unknown', 0, 45);
}

/**
 * Minutes left on a lockout, 0 when sign-in is allowed.
 * 5 wrong passwords for one username, or 30 from one IP (a whole office shares
 * one IP, so its limit is higher), within 15 minutes.
 */
function lockoutMinutes(PDO $db, string $username): int {
    try {
        $win = LOGIN_WINDOW_MIN;
        $q = $db->prepare("SELECT COUNT(*) AS n, MIN(created_at) AS first_at FROM login_attempts WHERE username = ? AND created_at > NOW() - INTERVAL $win MINUTE");
        $q->execute([$username]); $byUser = $q->fetch();
        $q = $db->prepare("SELECT COUNT(*) AS n, MIN(created_at) AS first_at FROM login_attempts WHERE ip = ? AND created_at > NOW() - INTERVAL $win MINUTE");
        $q->execute([clientIp()]); $byIp = $q->fetch();

        $first = null;
        if ((int)$byUser['n'] >= LOGIN_MAX_FAILS) $first = $byUser['first_at'];
        elseif ((int)$byIp['n'] >= LOGIN_MAX_FAILS_IP) $first = $byIp['first_at'];
        if (!$first) return 0;
        // Compare in the DB's clock, not PHP's, so a timezone mismatch can't skew it
        $q = $db->prepare("SELECT TIMESTAMPDIFF(SECOND, ?, NOW())");
        $q->execute([$first]);
        $elapsedMin = (int)floor(((int)$q->fetchColumn()) / 60);
        return max(1, $win - $elapsedMin);
    } catch (PDOException $e) {
        return 0; // table not created yet — never lock anyone out because of that
    }
}

function recordFailedLogin(PDO $db, string $username): void {
    try {
        $db->prepare("INSERT INTO login_attempts (username, ip) VALUES (?, ?)")->execute([$username, clientIp()]);
        $db->exec("DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 1 DAY");
    } catch (PDOException $e) { /* table missing: skip */ }
}

function clearFailedLogins(PDO $db, string $username): void {
    try { $db->prepare("DELETE FROM login_attempts WHERE username = ?")->execute([$username]); }
    catch (PDOException $e) { /* table missing: skip */ }
}

$method = $_SERVER['REQUEST_METHOD'];
$action = getParam('action', '');

switch ($method) {
    case 'GET':
        // Get current session user
        $user = optionalAuth();
        if ($user) {
            // Fresh from the DB: an admin may have changed the user's companies since sign-in
            $user['company_ids'] = allowedCompanyIds($user);
            if ($user['company_ids']) $user['company_id'] = $_SESSION['user']['company_id'] = $user['company_ids'][0];
            jsonSuccess($user);
        } else {
            jsonError('ไม่ได้เข้าสู่ระบบ', 401);
        }
        break;

    case 'POST':
        if ($action === 'logout') {
            session_destroy();
            jsonSuccess(null, 'ออกจากระบบสำเร็จ');
        }

        $input = getJsonInput();
        $username = $input['username'] ?? '';
        $password = $input['password'] ?? '';

        if (empty($username) || empty($password)) {
            jsonError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
        }

        $db = getDB();
        $wait = lockoutMinutes($db, $username);
        if ($wait > 0) {
            jsonError("ใส่รหัสผิดหลายครั้งเกินไป กรุณารอ $wait นาทีแล้วลองใหม่", 429);
        }

        $stmt = $db->prepare(
            "SELECT u.*, c.uses_plant_field AS company_uses_plant_field
             FROM users u
             LEFT JOIN companies c ON c.id = u.company_id
             WHERE u.username = ? AND u.is_active = 1"
        );
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            recordFailedLogin($db, $username);
            jsonError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
        }
        clearFailedLogins($db, $username);

        // Set session
        $perms = $user['permissions'] ? json_decode($user['permissions'], true) : null;
        $_SESSION['user'] = [
            'id' => $user['id'],
            'username' => $user['username'],
            'display_name' => $user['display_name'],
            'role' => $user['role'],
            'company_id' => $user['company_id'] ? (int)$user['company_id'] : null,
            'company_uses_plant_field' => $user['company_uses_plant_field'] === null ? true : (bool)(int)$user['company_uses_plant_field'],
            'permissions' => $perms,
            'avatar' => $user['avatar'],
            'gmail' => $user['gmail'] ?? null,
            // Checked against the current rules on every sign-in; the welcome
            // screen makes the user pick a new one while this is true.
            'password_weak' => count(passwordPolicyErrors($password, $user['username'])) > 0,
            // Sessions signed in before SESSION_EPOCH (config.php) are dropped
            'login_at' => time(),
        ];

        // "Remember Me" logic (30 days)
        if (!empty($input['remember'])) {
            setcookie(session_name(), session_id(), time() + (30 * 86400), '/', '', false, true);
        }

        // company_ids: companies this user may switch between (null = all, admin)
        jsonSuccess($_SESSION['user'] + ['company_ids' => allowedCompanyIds($_SESSION['user'])], 'เข้าสู่ระบบสำเร็จ');
        break;

    default:
        jsonError('Method not allowed', 405);
}
