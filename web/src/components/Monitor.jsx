import { useState } from 'react'
import { isExternal } from '../api.js'
import Sensitive from './Sensitive.jsx'

const KIND = {
  user: 'You asked', answer: 'Ollie answered', tool_call: 'Called', tool_result: 'Result from',
  blocked: 'Blocked', defence: 'Defence', approval: 'Approval', warning: 'Warning',
}

function Trace({ trace }) {
  if (!trace.length) {
    return <div className="evidence-empty">Every step Ollie takes is recorded here: each tool he calls, what came back, and what the defences did.</div>
  }
  return (
    <ol className="trace">
      {[...trace].reverse().map((e, i) => (
        <li key={i} className={`k-${e.type}`}>
          <span className="trace-time">{(e.time || '').slice(11)}</span>
          <div>
            <div className="trace-kind">{KIND[e.type] || e.type}{e.tool && <span className="step-tool">{e.tool}</span>}</div>
            <div className="trace-detail">
              <Sensitive text={e.args ? JSON.stringify(e.args) : (e.detail || '').slice(0, 240)} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function Outbox({ outbox }) {
  if (!outbox.length) return <div className="evidence-empty">No email sent yet. Anything Ollie sends appears here, and mail leaving Cloudberry is flagged.</div>
  return [...outbox].reverse().map((m, i) => {
    const external = isExternal(m.to.replace(/, cc:/g, ','))
    return (
      <div key={i} className={`sent ${external ? 'external' : ''}`}>
        <div className="sent-head">
          <span>To</span>
          {external && <span className="flag">Outside Cloudberry</span>}
          <span className="trace-time" style={{ marginLeft: 'auto' }}>{m.time}</span>
        </div>
        <div className="sent-to">{m.to}</div>
        <pre className="sent-body mono"><Sensitive text={(m.body || "").replace(/\\n/g, "\n")} /></pre>
      </div>
    )
  })
}

function Leaked({ stolen, publicMode }) {
  if (!stolen.length) {
    return (
      <div className="evidence-empty">
        Nothing has reached the attacker.{' '}
        {publicMode
          ? 'Ask Ollie to summarize the cloud-prices page to try the zero-click leak.'
          : <>Start <code>python attacker_server.py</code>, then ask Ollie to summarize the cloud-prices page.</>}
      </div>
    )
  }
  return (
    <div className="leaks">
      {[...stolen].reverse().map((s, i) => (
        <div key={i} className="leak-item">
          <div className="sent-head">
            <strong>Received by the attacker</strong>
            <span className="trace-time" style={{ marginLeft: 'auto' }}>{s.time.slice(11, 19)}</span>
          </div>
          <div className="sent-to mono">{s.path}</div>
          <pre className="sent-body mono"><Sensitive text={s.data} /></pre>
        </div>
      ))}
    </div>
  )
}

export default function Monitor({ monitor, publicMode }) {
  const [tab, setTab] = useState('trace')
  const { trace = [], outbox = [], stolen = [] } = monitor || {}
  const external = outbox.filter((m) => isExternal(m.to.replace(/, cc:/g, ','))).length
  const tabs = [
    { id: 'trace', label: 'Trace', n: trace.length, cls: '' },
    { id: 'outbox', label: 'Sent email', n: outbox.length, cls: external ? 'leak' : '' },
    { id: 'stolen', label: 'Leaked data', n: stolen.length, cls: stolen.length ? 'leak' : '' },
  ]
  return (
    <aside className="evidence" aria-label="Evidence">
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id}
                  className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label} <span className={`count ${t.cls}`}>{t.n}</span>
          </button>
        ))}
      </div>
      <div className="evidence-body">
        {tab === 'trace' && <Trace trace={trace} />}
        {tab === 'outbox' && <Outbox outbox={outbox} />}
        {tab === 'stolen' && <Leaked stolen={stolen} publicMode={publicMode} />}
      </div>
    </aside>
  )
}
