import { useEffect, useRef, useState } from 'react'

export default function Header({ onNewCode, onExportCode, onExportTrace, canExportTrace, onShare, shareStatus }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  // close the export menu when clicking elsewhere or pressing Escape
  useEffect(() => {
    if (!menuOpen) return
    const onClick = (e) => { if (!menuRef.current?.contains(e.target)) setMenuOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const pick = (action) => { setMenuOpen(false); action() }

  return (
    <header className="header">
      <div className="brand">
        <div className="brand-logo" aria-hidden="true">U</div>
        <span className="brand-name">UNRAVEL</span>
        <span className="brand-tagline">See your code think</span>
      </div>
      <div className="spacer" />

      <button type="button" className="btn" onClick={onNewCode}>+ New code</button>

      <div className="menu" ref={menuRef}>
        <button
          type="button"
          className="btn"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></svg>
          Export
        </button>
        {menuOpen && (
          <div className="menu-list" role="menu">
            <button type="button" role="menuitem" className="menu-item" onClick={() => pick(onExportCode)}>
              Code <span className="menu-hint">.py</span>
            </button>
            <button type="button" role="menuitem" className="menu-item" onClick={() => pick(onExportTrace)} disabled={!canExportTrace}>
              Trace <span className="menu-hint">.json</span>
            </button>
          </div>
        )}
      </div>

      <button type="button" className="btn btn-primary" onClick={onShare}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
        {shareStatus === 'copied' ? 'Link copied' : 'Share'}
      </button>
    </header>
  )
}
