// Ready-made profile pictures for the welcome screen: cute animals, generated
// with Codex and kept in frontend/public/avatars/. A pick is turned into a
// 400×400 JPEG and saved through /auth/avatar.php like any uploaded photo.

const ANIMALS = [
  ['cat', 'แมว'], ['shiba', 'หมาชิบะ'], ['rabbit', 'กระต่าย'], ['panda', 'แพนด้า'],
  ['fox', 'จิ้งจอก'], ['bear', 'หมี'], ['elephant', 'ช้าง'], ['penguin', 'เพนกวิน'],
  ['owl', 'นกฮูก'], ['tiger', 'เสือ'], ['frog', 'กบ'], ['koala', 'โคอาลา'],
]

export const PRESETS = ANIMALS.map(([key, label], i) => ({
  key,
  label,
  src: `/avatars/animal-${String(i + 1).padStart(2, '0')}.webp`,
}))
export const PRESET_COUNT = PRESETS.length

export function PresetAvatar({ index, size = 96 }) {
  const p = PRESETS[index]
  return (
    <img src={p.src} alt={p.label} width={size} height={size} draggable={false}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
  )
}

/** Preset `index` as a 400×400 JPEG data URL for /auth/avatar.php */
export async function presetToJpeg(index) {
  const img = new Image()
  await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('โหลดรูปไม่สำเร็จ')); img.src = PRESETS[index].src })
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 400
  canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 400, 400)
  return canvas.toDataURL('image/jpeg', 0.9)
}
