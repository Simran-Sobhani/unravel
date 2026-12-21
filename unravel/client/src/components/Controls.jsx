import { SPEEDS } from '../hooks/usePlayer.js'
import { BackIcon, FirstIcon, LastIcon, NextIcon, PauseIcon, PlayIcon } from './Icons.jsx'

export default function Controls({ player }) {
  const { index, last, playing, speed, setSpeed, goTo, togglePlay, next, back } = player
  return (
    <div className="controls">
      <div className="controls-buttons">
        <button type="button" className="btn btn-icon" aria-label="Jump to first step" onClick={() => goTo(0)} disabled={index === 0}><FirstIcon /></button>
        <button type="button" className="btn btn-icon" aria-label="Step back" onClick={back} disabled={index === 0}><BackIcon /></button>
        <button type="button" className="btn btn-primary" style={{ height: 40, minWidth: 92 }} onClick={togglePlay}>
          {playing ? <PauseIcon /> : <PlayIcon />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="btn btn-icon" aria-label="Step forward" onClick={next} disabled={index === last}><NextIcon /></button>
        <button type="button" className="btn btn-icon" aria-label="Jump to last step" onClick={() => goTo(last)} disabled={index === last}><LastIcon /></button>
      </div>
      <label className="slider">
        <span className="sr-only">Step</span>
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(e) => goTo(Number(e.target.value))}
        />
      </label>
      <span className="step-count"><b>{index + 1}</b> / {last + 1}</span>
      <label>
        <span className="sr-only">Speed</span>
        <select className="select" value={speed} onChange={(e) => setSpeed(e.target.value)}>
          {Object.keys(SPEEDS).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
    </div>
  )
}
