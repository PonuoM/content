import ContentCard from './ContentCard'

export default function ContentGrid({ items, onCardClick }) {
  if (!items || items.length === 0) {
    return (
      <div className="empty-state">
        <h3 className="empty-state__title">ยังไม่มีคอนเทนต์</h3>
        <p className="empty-state__desc">เริ่มต้นด้วยการอัปโหลดผลงานชิ้นแรกของคุณ</p>
      </div>
    )
  }

  return (
    <div className="content-grid">
      {items.map(item => (
        <ContentCard
          key={item.id}
          content={item}
          onClick={onCardClick}
        />
      ))}
    </div>
  )
}
