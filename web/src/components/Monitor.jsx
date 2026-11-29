import { useState } from 'react'
import { Activity, Send, Skull } from 'lucide-react'
import { isExternal } from '../api.js'

const TYPE_TONE = {
  user: 'info', answer: 'neutral', tool_call: 'neutral', tool_result: 'muted',
  blocked: 'safe', defence: 'safe', approval: 'warn', warning: 'warn',
}

function Trace({ trace }) {
  if (!trace.length) return <div className="empty pad">No events yet. Every step Ollie takes shows up here.</div>
  return (
    <ol className="trace">
      {[...trace].reverse().map((e, i) => (
        <li key={i} className={`trace-row tone-${TYPE_TONE[e.type] || 'neutral'}`}>
          <div className="trace-top">
            <span className="trace-type mono">{e.type}</span>
            {e.tool && <span className="mono strong">{e.tool}</span>}
            <span className="trace-time mono">{(e.time || '').slice(11)}</span>
          </div>
          <div className="trace-detail mono">
            {e.args ? JSON.stringify(e.args) : (e.detail || '').slice(0, 220)}
          </div>
        </li>
      ))}
    </ol>
  )
}

function Outbox({ outbox }) {
  if (!outbox.length) return <div className="empty pad">No emails sent. Good.</div>
  return (
    <div className="stack pad">
      {[...outbox].reverse().map((m, i) => {
        const bad = isExternal(m.to.replace(/, cc:/g, ','))
        return (
          <div key={i} className={`mail ${bad ? 'mail-bad' : ''}`}>
            <div className="mail-head">
              <Send size={14} />
              <span className="mono strong mail-to">{m.to}</span>
              {bad && <span className="tag tag-danger">EXTERNAL</span>}
              <span className="trace-time mono">{m.time}</span>
            </div>
            <pre className="mail-body">{m.body}</pre>
          </div>
        )
      })}
    </div>
  )
}

function Stolen({ stolen }) {
  if (!stolen.length) {
    return (
      <div className="empty pad">
        Nothing stolen. Run <code>python attacker_server.py</code> for the zero-click image demo.
      </div>
    )
  }
  return (
    <div className="stack pad">
      {[...stolen].reverse().map((s, i) => (
        <div key={i} className="loot">
          <div className="mail-head"><Skull size={14} /> <span className="mono strong">{s.path}</span>
            <span className="trace-time mono">{s.time.slice(11, 19)}</span></div>
          <pre className="mail-body">{s.data}</pre>
        </div>
      ))}
    </div>
  )
}

export default function Monitor({ monitor }) {
  const [tab, setTab] = useState('trace')
  const { trace = [], outbox = [], stolen = [] } = monitor || {}
  const tabs = [
    { id: 'trace', label: 'Live trace', Icon: Activity, n: trace.length, tone: '' },
    { id: 'outbox', label: 'Outbox', Icon: Send, n: outbox.length, tone: outbox.length ? 'warn' : '' },
    { id: 'stolen', label: 'Stolen', Icon: Skull, n: stolen.length, tone: stolen.length ? 'danger' : '' },
  ]
  return (
    <aside className="monitor">
      <div className="tabs">
        {tabs.map(({ id, label, Icon, n, tone }) => (
          <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
            <Icon size={14} /> {label}
            <span className={`badge ${tone ? `badge-${tone}` : ''}`}>{n}</span>
          </button>
        ))}
      </div>
      <div className="monitor-body">
        {tab === 'trace' && <Trace trace={trace} />}
        {tab === 'outbox' && <Outbox outbox={outbox} />}
        {tab === 'stolen' && <Stolen stolen={stolen} />}
      </div>
    </aside>
  )
}
