// Small stroke icons used across the player (decorative: hidden from screen readers).
const base = {
  width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
}

export const FirstIcon = () => <svg {...base}><path d="M6 5v14" /><path d="M18 6l-8 6 8 6V6z" /></svg>
export const BackIcon = () => <svg {...base}><path d="M15 6l-6 6 6 6" /></svg>
export const NextIcon = () => <svg {...base}><path d="M9 6l6 6-6 6" /></svg>
export const LastIcon = () => <svg {...base}><path d="M18 5v14" /><path d="M6 6l8 6-8 6V6z" /></svg>
export const PlayIcon = () => <svg {...base} width={14} height={14} fill="currentColor" stroke="none"><path d="M7 5l12 7-12 7V5z" /></svg>
export const PauseIcon = () => <svg {...base} width={14} height={14} fill="currentColor" stroke="none"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
export const FileIcon = () => (
  <svg {...base} width={14} height={14} stroke="#FBBF24">
    <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5" />
  </svg>
)
export const BoltIcon = () => (
  <svg {...base} width={18} height={18} stroke="#00AEEF"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
)
