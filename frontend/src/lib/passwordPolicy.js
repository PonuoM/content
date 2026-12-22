// Same rules as backend/lib/password_policy.php — keep both in step.
export const PASSWORD_RULES = [
  { code: 'length', label: 'ยาวอย่างน้อย 8 ตัว' },
  { code: 'letter', label: 'มีตัวอักษรอย่างน้อย 1 ตัว' },
  { code: 'digit', label: 'มีตัวเลขอย่างน้อย 1 ตัว' },
  { code: 'sequence', label: 'ไม่มีตัวเรียงกัน 4 ตัว เช่น 1234, abcd, qwer' },
  { code: 'repeat', label: 'ไม่มีตัวซ้ำ 3 ตัวติดกัน เช่น 111' },
  { code: 'username', label: 'ไม่มีชื่อผู้ใช้อยู่ในรหัส' },
  { code: 'common', label: 'ไม่ใช้คำเดาง่าย เช่น password, admin, prima' },
]

const COMMON = ['password', 'passw0rd', 'qwerty', 'admin', 'prima', 'primawell', 'content', 'tracker',
  'welcome', 'letmein', 'iloveyou', 'thailand', 'abc123', 'login', 'user', 'test']
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const isAlnum = c => /^[a-z0-9]$/.test(c)

export function passwordErrors(pw = '', username = '') {
  const errors = new Set()
  const lower = pw.toLowerCase()
  const chars = [...lower]
  if (chars.length < 8) errors.add('length')
  if (!/[A-Za-z\u0E00-\u0E7F]/.test(pw)) errors.add('letter')
  if (!/[0-9]/.test(pw)) errors.add('digit')

  let up = 1, down = 1
  for (let i = 1; i < chars.length; i++) {
    const a = chars[i - 1].codePointAt(0), b = chars[i].codePointAt(0)
    const ok = isAlnum(chars[i - 1]) && isAlnum(chars[i])
    up = ok && b - a === 1 ? up + 1 : 1
    down = ok && a - b === 1 ? down + 1 : 1
    if (up >= 4 || down >= 4) { errors.add('sequence'); break }
  }
  for (const row of KEY_ROWS) {
    for (let i = 0; i + 4 <= row.length; i++) {
      const run = row.slice(i, i + 4)
      if (lower.includes(run) || lower.includes([...run].reverse().join(''))) errors.add('sequence')
    }
  }
  if (/(.)\1\1/u.test(lower)) errors.add('repeat')
  const u = username.trim().toLowerCase()
  if (u.length >= 3 && lower.includes(u)) errors.add('username')
  if (COMMON.some(w => lower.includes(w))) errors.add('common')
  return [...errors]
}
