// Steps of the guided tour on /all-clips. `target` is a [data-tour] name;
// a step whose element is missing or hidden (e.g. no upload rights, narrow
// screen) is skipped. Pictures live in frontend/public/onboarding/.
export const TOUR_STEPS = [
  {
    target: 'search',
    title: 'ค้นหาผลงาน',
    body: 'พิมพ์ชื่อผลงาน ชื่อผู้สร้าง สินค้า พืช หรือ #เลข ID แล้วกด Enter ผลจะขึ้นในหน้าผลงานทั้งหมด',
    image: '/onboarding/search.webp',
  },
  {
    target: 'create',
    title: 'อัปโหลดผลงาน',
    body: 'กด "สร้าง" แล้วลากไฟล์มาวาง ทำตาม 4 ขั้น: ข้อมูลหลัก → ภาพปก → ช่องทาง & จัดเก็บ → ตรวจสอบ แล้วกดอัปโหลด ขั้นที่ไม่บังคับกดข้ามได้',
    image: '/onboarding/upload.webp?v=2',
  },
  {
    target: 'filters',
    title: 'กรองให้ตรงที่ต้องการ',
    body: 'เปิด "ตัวกรอง" เพื่อเลือกประเภท สินค้า ช่องทาง จังหวัด หรือแกลเลอรี่ ใช้ร่วมกับการค้นหาได้',
    image: '/onboarding/filters.webp',
  },
  {
    target: 'feed:first',
    title: 'ดูผลงานและช่องของแต่ละคน',
    body: 'ชี้ค้างบนการ์ดเพื่อดูตัวอย่าง คลิกเพื่อเปิดหน้าดูเต็ม กดรูปหรือชื่อผู้สร้างเพื่อเข้าช่องและดูผลงานทั้งหมดของคนนั้น',
    image: '/onboarding/watch.webp',
  },
  {
    target: 'nav',
    title: 'เมนูหลัก',
    body: 'สลับไปหน้าผลงานของฉัน การทดสอบ ผลลัพธ์ และรายงาน กดปุ่ม ☰ มุมซ้ายบนเพื่อย่อหรือขยายเมนู',
    image: null,
  },
  {
    target: 'account',
    title: 'โปรไฟล์ของคุณ',
    body: 'กดรูปโปรไฟล์เพื่อเข้า Studio ของฉัน ดูช่องของคุณ เปลี่ยนธีมสว่าง/มืด เปลี่ยนรหัสผ่าน และเปิดทัวร์นี้อีกครั้ง',
    image: '/onboarding/account.webp',
  },
]
