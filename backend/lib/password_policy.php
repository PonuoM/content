<?php
/**
 * Password rules for Content Tracker accounts.
 * Mirrored in frontend/src/lib/passwordPolicy.js — keep both in step.
 * Returns the codes of every rule the password breaks ([] = OK).
 */
function passwordPolicyErrors(string $pw, string $username = ''): array {
    $errors = [];
    $lower = mb_strtolower($pw);

    if (mb_strlen($pw) < 8) $errors[] = 'length';
    if (!preg_match('/[A-Za-z\x{0E00}-\x{0E7F}]/u', $pw)) $errors[] = 'letter';
    if (!preg_match('/[0-9]/', $pw)) $errors[] = 'digit';

    // 4+ characters in a row that run up or down: 1234, 9876, abcd, dcba
    $chars = preg_split('//u', $lower, -1, PREG_SPLIT_NO_EMPTY);
    $up = $down = 1;
    for ($i = 1; $i < count($chars); $i++) {
        $a = mb_ord($chars[$i - 1]); $b = mb_ord($chars[$i]);
        $alnum = ctype_alnum($chars[$i - 1]) && ctype_alnum($chars[$i]);
        $up   = ($alnum && $b - $a === 1)  ? $up + 1 : 1;
        $down = ($alnum && $a - $b === 1)  ? $down + 1 : 1;
        if ($up >= 4 || $down >= 4) { $errors[] = 'sequence'; break; }
    }
    // Keyboard rows: qwer, asdf, zxcv …
    foreach (['qwertyuiop', 'asdfghjkl', 'zxcvbnm'] as $row) {
        for ($i = 0; $i + 4 <= strlen($row); $i++) {
            $run = substr($row, $i, 4);
            if (str_contains($lower, $run) || str_contains($lower, strrev($run))) { $errors[] = 'sequence'; break 2; }
        }
    }

    // The same character 3+ times in a row: 111, aaa
    if (preg_match('/(.)\1\1/u', $lower)) $errors[] = 'repeat';

    // Username inside the password
    $u = mb_strtolower(trim($username));
    if (mb_strlen($u) >= 3 && str_contains($lower, $u)) $errors[] = 'username';

    // Common words people guess first
    $common = ['password', 'passw0rd', 'qwerty', 'admin', 'prima', 'primawell', 'content', 'tracker',
               'welcome', 'letmein', 'iloveyou', 'thailand', 'abc123', 'login', 'user', 'test'];
    foreach ($common as $w) {
        if (str_contains($lower, $w)) { $errors[] = 'common'; break; }
    }

    return array_values(array_unique($errors));
}

function passwordPolicyMessage(array $errors): string {
    $text = [
        'length'   => 'ยาวอย่างน้อย 8 ตัว',
        'letter'   => 'มีตัวอักษรอย่างน้อย 1 ตัว',
        'digit'    => 'มีตัวเลขอย่างน้อย 1 ตัว',
        'sequence' => 'ไม่มีตัวเรียงกัน 4 ตัว เช่น 1234, abcd, qwer',
        'repeat'   => 'ไม่มีตัวซ้ำ 3 ตัวติดกัน เช่น 111',
        'username' => 'ไม่มีชื่อผู้ใช้อยู่ในรหัส',
        'common'   => 'ไม่ใช้คำที่เดาง่าย เช่น password, admin, prima',
    ];
    return 'รหัสผ่านต้อง: ' . implode(' / ', array_map(fn($e) => $text[$e] ?? $e, $errors));
}
