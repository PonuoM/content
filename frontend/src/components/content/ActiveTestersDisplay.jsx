import { useState, useEffect } from 'react'
import { useApi } from '../../hooks/useApi'

function formatRemaining(seconds) {
  if (seconds <= 0) return 'ครบกำหนด!'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `เหลือ ${d} วัน ${h} ชม.`
  if (h > 0) return `เหลือ ${h} ชม. ${m} นาที`
  return `เหลือ ${m} นาที`
}

export default function ActiveTestersDisplay({ contentId }) {
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(Date.now())
  const api = useApi()

  useEffect(() => {
    const fetchTests = async () => {
      try {
        const data = await api.get(`/tests/start.php?content_id=${contentId}`)
        const allTests = data.data || []
        // Sort: active tests first, then newest first
        allTests.sort((a, b) => {
          if (a.status === 'active' && b.status !== 'active') return -1
          if (a.status !== 'active' && b.status === 'active') return 1
          return new Date(b.created_at) - new Date(a.created_at)
        })
        setTests(allTests)
      } catch (e) {
      } finally {
        setLoading(false)
      }
    }
    fetchTests()
  }, [contentId])

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])

  const [showHistory, setShowHistory] = useState(false)

  if (loading) return <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)', padding: '10px 0', textAlign: 'center' }}>กำลังโหลดข้อมูลผู้ทดสอบ...</div>
  if (tests.length === 0) return <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)', padding: '2rem 1rem', textAlign: 'center' }}>ไม่มีประวัติการนำไปทดสอบ</div>

  const activeTests = tests.filter(t => t.status === 'active')
  const inactiveTests = tests.filter(t => t.status !== 'active')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)', marginBottom: '4px' }}>
        กำลังทดสอบอยู่ ({activeTests.length} รายการ)
      </div>

      {activeTests.map(test => {
          const start = new Date(test.start_date).getTime()
          const end = new Date(test.end_date).getTime()
          const total = end - start
          const elapsed = now - start
          let pct = Math.min(100, Math.max(0, (elapsed / total) * 100))
          const secondsRemaining = Math.floor((end - now) / 1000)
          const expired = secondsRemaining <= 0

          let statusText = formatRemaining(secondsRemaining)
          let barColor = expired ? 'var(--good)' : 'var(--link)'
          let textColor = expired ? 'var(--good)' : 'var(--link)'

          return (
            <div key={test.id} style={{ background: 'var(--surface)', border: '1px solid var(--line-strong)', borderRadius: '6px', padding: '0.75rem', opacity: 1, flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--ink)' }}>{test.tester_name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>{test.page_name}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ flex: 1, height: '8px', background: 'var(--line)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: barColor, transition: 'width 1s linear' }} />
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: textColor, minWidth: '40px', textAlign: 'right' }}>
                  {pct.toFixed(0)}%
                </div>
              </div>
              <div style={{ marginTop: '0.25rem', fontSize: '0.75rem', color: expired ? 'var(--good)' : 'var(--ink-2)', textAlign: 'right', fontWeight: expired ? 600 : 400 }}>
                {statusText}
              </div>
            </div>
          )
        })}

      {inactiveTests.length > 0 && (
        <>
          <div 
            onClick={() => setShowHistory(!showHistory)}
            style={{ fontSize: '0.8rem', color: 'var(--ink-2)', marginTop: '0.25rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--raised)', padding: '6px 12px', borderRadius: '24px', alignSelf: 'center', fontWeight: 500, userSelect: 'none' }}
          >
            {showHistory ? '▼ ซ่อนประวัติ' : `▶ ${inactiveTests.length} งานที่เสร็จแล้ว`}
          </div>

          {showHistory && inactiveTests.map(test => {
            const statusText = test.status === 'completed' ? 'ประเมินผลแล้ว' : 'หยุดวินิจฉัยแล้ว'
            const barColor = test.status === 'completed' ? 'var(--good)' : 'var(--ink-3)'
            const textColor = test.status === 'completed' ? 'var(--good)' : 'var(--ink-2)'

            return (
              <div key={test.id} style={{ background: 'var(--surface)', border: '1px solid var(--line-strong)', borderRadius: '6px', padding: '0.75rem', opacity: 0.85, flexShrink: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--ink)' }}>{test.tester_name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>{test.page_name}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ flex: 1, height: '8px', background: 'var(--line)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `100%`, background: barColor }} />
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: textColor, minWidth: '40px', textAlign: 'right' }}>
                    100%
                  </div>
                </div>
                <div style={{ marginTop: '0.25rem', fontSize: '0.75rem', color: textColor, textAlign: 'right', fontWeight: 400 }}>
                  {statusText}
                </div>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
