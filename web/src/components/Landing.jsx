import { useEffect, useRef, useState } from 'react'
import Owl from './Owl.jsx'

const INTRO = "I'm Cloudberry's AI assistant. I read the inbox, the files and the web, and I can send email. " +
  "That makes me useful, and an easy target. Want to see how people break me?"

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Welcome screen. Click Ollie: he waves and says "Hi, I'm Ollie!",
// then introduces himself, then "Speak with Ollie" opens the dashboard.
export default function Landing({ onEnter }) {
  const [stage, setStage] = useState(0)      // 0 waiting, 1 said hi, 2 intro
  const [wave, setWave] = useState(false)
  const [typed, setTyped] = useState('')
  const timers = useRef([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

  const sayHi = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setStage(1)
    setTyped('')
    setWave(false)
    requestAnimationFrame(() => setWave(true))
    later(() => setWave(false), 1300)
    later(() => setStage(2), 1500)
  }

  // type the intro out, letter by letter
  useEffect(() => {
    if (stage !== 2) return
    if (reducedMotion()) { setTyped(INTRO); return }
    let i = 0
    const t = setInterval(() => {
      i += 2
      setTyped(INTRO.slice(0, i))
      if (i >= INTRO.length) clearInterval(t)
    }, 22)
    return () => clearInterval(t)
  }, [stage])

  const done = stage === 2 && typed.length >= INTRO.length

  return (
    <div className="landing">
      <div className="landing-stage">
        {stage > 0 && (
          <div className="bubble" role="status" aria-live="polite">
            <strong>Hi, I'm Ollie!</strong>
            {stage === 2 && <span>{typed}<span className="caret" aria-hidden="true" /></span>}
          </div>
        )}
        <button className="landing-owl" onClick={sayHi} aria-label="Say hi to Ollie">
          <Owl size={230} wave={wave} perch />
        </button>
      </div>

      <div className="landing-foot">
        {stage === 0 && <p className="landing-hint">Click Ollie to say hi</p>}
        {done && (
          <div className="landing-cta">
            <button className="btn btn-accent btn-big" onClick={onEnter} autoFocus>Speak with Ollie</button>
            <p className="landing-note">A deliberately vulnerable AI agent. Every email, file and key here is fake.</p>
          </div>
        )}
      </div>
    </div>
  )
}
