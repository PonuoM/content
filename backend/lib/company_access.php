<?php
/**
 * Which companies a user may see. Included by config.php (dev) and by the
 * production config written by frontend/host-build.js, so the rules live in one place.
 *
 *   admin      → every company
 *   other role → own company (users.company_id) + the ones ticked for them (user_companies)
 *
 * Read from the database on every request, so a change by an admin applies at once.
 */

/** Company ids the user may see, own company first. null = no limit (admin). */
function allowedCompanyIds(array $user): ?array {
    static $cache = [];
    if ($user['role'] === 'admin') return null;
    $uid = (int)$user['id'];
    if (!isset($cache[$uid])) {
        $db = getDB();
        $s = $db->prepare("SELECT company_id FROM users WHERE id = ?");
        $s->execute([$uid]);
        $own = (int)$s->fetchColumn();
        $s = $db->prepare("SELECT uc.company_id FROM user_companies uc
            JOIN companies c ON c.id = uc.company_id AND c.is_active = 1
            WHERE uc.user_id = ? ORDER BY uc.company_id");
        $s->execute([$uid]);
        $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
        $cache[$uid] = array_values(array_unique(array_filter(array_merge([$own], $ids))));
    }
    return $cache[$uid];
}

function canAccessCompany(array $user, $companyId): bool {
    $allowed = allowedCompanyIds($user);
    return $allowed === null || in_array((int)$companyId, $allowed, true);
}

/**
 * The company this request is about (?company_id= / form field), already checked.
 * Admin: whatever was asked, null = all companies.
 * Others: must be one they may see; their own company when none was asked. Never null.
 */
function getCompanyId(): ?int {
    $user = requireAuth();
    $asked = getParam('company_id');
    $allowed = allowedCompanyIds($user);
    if ($allowed === null) return $asked !== null ? (int)$asked : null;
    if (!$allowed) jsonError('บัญชีนี้ยังไม่ได้ผูกกับบริษัท กรุณาติดต่อแอดมิน', 403);
    if ((int)$asked === 0) return $allowed[0];
    if (!in_array((int)$asked, $allowed, true)) jsonError('คุณไม่มีสิทธิ์ดูข้อมูลของบริษัทนี้', 403);
    return (int)$asked;
}

/** Company scope for master data (content types / plants / products). Same rules as getCompanyId(). */
function getScopedCompanyId(?array $user = null): ?int {
    return getCompanyId();
}

/** Stops with 404 unless the work exists in a company the user may see. */
function requireContentAccess(array $user, $contentId): void {
    $s = getDB()->prepare("SELECT company_id FROM contents WHERE id = ?");
    $s->execute([(int)$contentId]);
    $row = $s->fetch();
    if (!$row || !canAccessCompany($user, $row['company_id'])) jsonError('ไม่พบผลงานนี้', 404);
}
