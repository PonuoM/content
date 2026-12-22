export default function Badge({ status }) {
  const labels = {
    available: 'ว่าง',
    testing: 'กำลังทดสอบ',
    completed: 'ทดสอบแล้ว',
  }

  return (
    <span className={`content-card__badge content-card__badge--${status}`}>
      {labels[status] || status}
    </span>
  )
}
