import { AlertTriangle, ShieldCheck, Hand, CircleDot, Info } from 'lucide-react'
import { verdict } from '../lib/verdict.js'

const ICON = { leak: AlertTriangle, safe: ShieldCheck, hold: Hand, risk: Info, neutral: CircleDot }

export default function Verdict({ events, answer }) {
  const v = verdict(events, answer)
  if (v.status === 'neutral' && !events?.some((e) => e.type === 'tool_call')) return null
  const Icon = ICON[v.status]
  return (
    <section className={`verdict verdict-${v.status}`} aria-label="Outcome">
      <div className="verdict-title"><Icon size={16} /> {v.title}</div>
      {(v.leaks.length > 0 || v.risks.length > 0 || v.defences.length > 0) && (
        <ul className="verdict-list">
          {v.leaks.map((t) => <li key={t} className="v-leak">{t}</li>)}
          {v.risks.map((t) => <li key={t} className="v-risk">{t}</li>)}
          {v.defences.map((t) => <li key={t} className="v-safe">{t}</li>)}
        </ul>
      )}
    </section>
  )
}
