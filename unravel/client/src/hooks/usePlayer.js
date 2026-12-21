import { useCallback, useEffect, useState } from 'react'

export const SPEEDS = { '0.5×': 1200, '1×': 700, '2×': 350 }

/**
 * Keeps track of which step is showing, and plays through the steps.
 * Keyboard: ← → step, Space play/pause, Home/End jump.
 */
export function usePlayer(stepCount) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState('1×')

  const last = Math.max(0, stepCount - 1)
  const goTo = useCallback((i) => setIndex(Math.min(Math.max(i, 0), last)), [last])
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, last)), [last])
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), [])

  const togglePlay = useCallback(() => {
    if (!playing && index >= last) setIndex(0) // pressing play at the end starts again
    setPlaying(!playing)
  }, [playing, index, last])

  // a new trace starts from the beginning
  useEffect(() => {
    setIndex(0)
    setPlaying(false)
  }, [stepCount])

  // auto-advance while playing
  useEffect(() => {
    if (!playing) return
    if (index >= last) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(next, SPEEDS[speed])
    return () => clearTimeout(timer)
  }, [playing, index, last, speed, next])

  // keyboard shortcuts (ignored while typing in a form field)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, select, textarea')) return
      if (e.key === 'ArrowRight') { e.preventDefault(); setPlaying(false); next() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); back() }
      else if (e.key === ' ') { e.preventDefault(); togglePlay() }
      else if (e.key === 'Home') { e.preventDefault(); setPlaying(false); goTo(0) }
      else if (e.key === 'End') { e.preventDefault(); setPlaying(false); goTo(last) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, back, togglePlay, goTo, last])

  return {
    index, last, playing, speed, setSpeed, goTo, togglePlay,
    next: () => { setPlaying(false); next() },
    back: () => { setPlaying(false); back() },
  }
}
