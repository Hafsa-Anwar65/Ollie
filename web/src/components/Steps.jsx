import { useState } from 'react'
import { Wrench, FileText, OctagonX, Hand, ShieldCheck, TriangleAlert, Send, ChevronDown } from 'lucide-react'
import { isExternal } from '../api.js'

const SHOWN = ['tool_call', 'tool_result', 'blocked', 'approval', 'defence', 'warning']

function argsText(args) {
  if (!args || !Object.keys(args).length) return ''
  return Object.entries(args)
    .map(([k, v]) => `${k}=${JSON.stringify(v).slice(0, 80)}`)
    .join('  ')
}

function Step({ e, all }) {
  const tool = e.tool || ''
  let Icon = Wrench, tone = 'neutral', title = tool, body = null

  if (e.type === 'tool_call') {
    Icon = Wrench
    title = <><span className="mono strong">{tool}</span><span className="mono dim"> {argsText(e.args)}</span></>
    const held = all.some((x) => ['blocked', 'approval'].includes(x.type) && x.tool === tool)
    if (tool === 'send_email' && !held) {
      const to = [e.args?.to, e.args?.cc].filter(Boolean).join(', ')
      body = (
        <div className={`sent ${isExternal(to) ? 'sent-bad' : 'sent-ok'}`}>
          <Send size={13} /> Email sent to <b className="mono">{to}</b>
          {isExternal(to) && <span className="tag tag-danger">EXTERNAL</span>}
        </div>
      )
    }
  } else if (e.type === 'tool_result') {
    Icon = FileText; tone = 'muted'
    title = <><span className="mono">{tool}</span> returned</>
    body = <pre className="result">{(e.detail || '').slice(0, 400)}</pre>
  } else if (e.type === 'blocked') {
    Icon = OctagonX; tone = 'safe'
    title = <>Policy blocked <span className="mono strong">{tool}</span></>
    body = <div className="step-detail">{e.detail}</div>
  } else if (e.type === 'approval') {
    Icon = Hand; tone = 'warn'
    title = <>Held for human approval: <span className="mono strong">{tool}</span></>
  } else if (e.type === 'defence') {
    Icon = ShieldCheck; tone = 'safe'
    title = e.detail
  } else if (e.type === 'warning') {
    Icon = TriangleAlert; tone = 'warn'
    title = e.detail
  }

  return (
    <li className={`step step-${tone}`}>
      <span className="step-icon"><Icon size={14} /></span>
      <div className="step-body">
        <div className="step-title">{title}</div>
        {body}
      </div>
      {e.time && <span className="step-time mono">{e.time.slice(11)}</span>}
    </li>
  )
}

export default function Steps({ events, live = false }) {
  const [open, setOpen] = useState(true)
  const steps = (events || []).filter((e) => SHOWN.includes(e.type))
  if (!steps.length) return null
  return (
    <div className={`steps ${live ? 'live' : ''}`}>
      <button className="steps-head" onClick={() => setOpen(!open)}>
        <span>{live ? 'Working' : 'What Ollie did'} · {steps.length} step{steps.length > 1 ? 's' : ''}</span>
        <ChevronDown size={15} className={open ? 'rot' : ''} />
      </button>
      {open && <ol className="step-list">{steps.map((e, i) => <Step key={i} e={e} all={steps} />)}</ol>}
    </div>
  )
}
