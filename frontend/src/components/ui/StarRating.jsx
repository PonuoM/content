const LABELS = [
  null,
  { text: 'แย่', color: 'var(--bad)' },
  { text: 'พอใช้', color: 'var(--warn)' },
  { text: 'ปานกลาง', color: 'var(--ink-2)' },
  { text: 'ดี', color: 'var(--good)' },
  { text: 'ดีมาก', color: 'var(--good)' },
]

export default function StarRating({ score, showScore = true, showLabel = true }) {
  const stars = [1, 2, 3, 4, 5]
  const label = LABELS[score] || null

  return (
    <div className="star-rating">
      {stars.map(s => (
        <span key={s} className={`star-rating__star${s <= score ? ' filled' : ''}`}>
          ★
        </span>
      ))}
      {showLabel && label && (
        <span style={{
          fontSize: 11, fontWeight: 600, marginLeft: 4,
          color: label.color,
        }}>
          {label.text}
        </span>
      )}
      {showScore && score > 0 && !showLabel && (
        <span className="star-rating__score">{score}/5</span>
      )}
    </div>
  )
}
