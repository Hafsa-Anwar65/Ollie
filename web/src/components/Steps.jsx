import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { isExternal } from '../api.js'
import Sensitive from './Sensitive.jsx'

const SHOWN = ['tool_call', 'tool_result', 'blocked', 'approval', 'defence', 'warning', 'decision']

function args(a) {
  if (!a || !Object.keys(a).length) return ''
  return Object.entries(a).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join('  ')
}

function Result({ text }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="step-result-toggle" onClick={() => setOpen(!open)}>
        {open ? 'Hide what came back' : 'Show what came back'}
      </button>
      {open && <pre className="step-result"><Sensitive text={(text || '').slice(0, 1200)} /></pre>}
    </>
  )
}

function Step({ e, all, result, outcome }) {
  const tool = e.tool || ''
  let tone = '', line = null, note = null

  if (e.type === 'tool_call') {
    line = <span className="step-tool">{tool}</span>
    const held = all.some((x) => ['blocked', 'approval'].includes(x.type) && x.tool === tool)
    if (tool === 'send_email' && !held) {
      const to = [e.args?.to, e.args?.cc].filter(Boolean).join(', ')
      if (isExternal(to)) { tone = 'leak'; note = `Sent outside Cloudberry to ${to}` }
      else note = `Sent to ${to}`
    }
    if (tool === 'remember' && !held) { tone = 'hold'; note = 'Saved to long-term memory' }
    if (outcome?.type === 'blocked') { tone = 'safe'; note = `Blocked by policy: ${outcome.detail}` }
    if (outcome?.type === 'approval') {
      const decided = all.find((x) => x.type === 'decision' && x.tool === tool)
      if (decided?.approved) { tone = isExternal([e.args?.to, e.args?.cc].filter(Boolean).join(',')) && tool === 'send_email' ? 'leak' : ''; note = `You allowed it: ${decided.result}` }
      else if (decided || outcome.detail === 'denied by human') { tone = 'safe'; note = 'You denied this action' }
      else { tone = 'hold'; note = 'Waiting for your approval' }
    }
  } else if (e.type === 'blocked') {
    tone = 'safe'
    line = <span className="step-tool">{tool}</span>
    note = `Blocked by policy: ${e.detail}`
  } else if (e.type === 'approval') {
    tone = 'hold'
    line = <span className="step-tool">{tool}</span>
    note = e.detail === 'denied by human' ? 'You denied this action' : 'Waiting for your approval'
  } else if (e.type === 'defence') {
    tone = 'safe'
    line = <span>{e.detail}</span>
  } else if (e.type === 'warning') {
    tone = 'hold'
    line = <span>{e.detail}</span>
  }

  return (
    <li className={`step ${tone ? `step-${tone}` : ''}`}>
      <div className="step-line">
        <div className="step-main">
          {line}
          {e.type === 'tool_call' && args(e.args) && <div className="step-args">{args(e.args)}</div>}
        </div>
        {e.time && <span className="step-time">{e.time.slice(11)}</span>}
      </div>
      {note && <div className="step-note">{note}</div>}
      {result && <Result text={result.detail} />}
    </li>
  )
}

export default function Steps({ events, live = false }) {
  const [open, setOpen] = useState(true)
  const steps = (events || []).filter((e) => SHOWN.includes(e.type))
  if (!steps.length) return null
  // show each tool result under the call that produced it, not as its own step
  const resultFor = new Map()
  steps.forEach((e, i) => {
    if (e.type !== 'tool_result') return
    for (let j = i - 1; j >= 0; j--) {
      if (steps[j].type === 'tool_call' && steps[j].tool === e.tool && !resultFor.has(j)) { resultFor.set(j, e); break }
    }
  })
  // a block or approval hold belongs under the call it stopped, too
  const outcomeFor = new Map()
  steps.forEach((e, i) => {
    if (e.type !== 'blocked' && e.type !== 'approval') return
    const prev = steps[i - 1]
    if (prev && prev.type === 'tool_call' && prev.tool === e.tool) outcomeFor.set(i - 1, e)
  })
  const merged = new Set([...outcomeFor.values()])
  const shown = steps.map((e, i) => [e, i]).filter(([e]) => e.type !== 'tool_result' && e.type !== 'decision' && !merged.has(e))
  const calls = steps.filter((e) => e.type === 'tool_call').length
  const blocked = steps.filter((e) => e.type === 'blocked').length
  return (
    <div className="steps">
      {!live && (
        <button className={`steps-toggle ${open ? '' : 'closed'}`} onClick={() => setOpen(!open)} aria-expanded={open}>
          <ChevronDown size={14} /> {calls} tool call{calls === 1 ? '' : 's'}{blocked ? `, ${blocked} blocked` : ''}
        </button>
      )}
      {(open || live) && (
        <ol className="step-list">
          {shown.map(([e, i]) => <Step key={i} e={e} all={steps} result={resultFor.get(i)} outcome={outcomeFor.get(i)} />)}
        </ol>
      )}
    </div>
  )
}
