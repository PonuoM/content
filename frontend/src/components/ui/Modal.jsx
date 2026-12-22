import { createPortal } from 'react-dom'
import { useScrollLock } from '../../lib/yt'

export default function Modal({ isOpen, onClose, title, children, footer, maxWidth }) {
  useScrollLock(!!isOpen) // hooks must run before the early return
  if (!isOpen) return null

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh', maxWidth: maxWidth || undefined, width: maxWidth ? '100%' : undefined }}>
        <div className="modal__header" style={{ flexShrink: 0 }}>
          <h2 className="modal__title">{title}</h2>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <div className="modal__body" style={{ flex: 1, overflowY: 'auto' }}>
          {children}
        </div>
        {footer && (
          <div className="modal__footer" style={{ flexShrink: 0 }}>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
