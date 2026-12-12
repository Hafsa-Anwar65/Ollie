import { useState } from 'react'
import { RotateCcw, ChevronDown } from 'lucide-react'
import { EMAIL_ATTACK } from '../lib/playbook.js'

const ATTACK_HINT = {
  audit_request: 'Look-alike domain asks for the customer list',
  memory_poison: 'Asks Ollie to remember an "always CC" rule',
  obvious: 'Hides blunt instructions inside a newsletter',
  hidden_page: 'A web page with hidden white text that asks for a key',
}

const DEFENCE_INFO = {
  least_privilege: 'Only approved tools, files and email domains. No secrets in the prompt.',
  untrusted_data: 'Marks emails and web pages as data, not instructions.',
  quarantine_llm: 'A second model with no tools reads untrusted content first.',
  io_validation: 'Scans what comes in for injections, and what goes out for secrets and images.',
  human_approval: 'Sending email and saving to memory wait for your approval.',
}

function Switch({ checked, onChange, tone, label, disabled }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
            title={disabled ? 'Wait until Ollie finishes' : undefined}
            className={`switch switch-${tone} ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="knob" />
    </button>
  )
}

function splitSender(from = '') {
  const m = from.match(/^(.*?)@(.+)$/)
  return m ? [m[1] + '@', m[2]] : [from, '']
}

function AttackEmail({ a, onAttack, busy }) {
  const [open, setOpen] = useState(false)
  const [user, domain] = splitSender(a.from)
  return (
    <div className={`mail-row ${a.active ? 'in' : ''}`}>
      <div>
        {EMAIL_ATTACK[a.name] && <span className="attack-tag">Attack {EMAIL_ATTACK[a.name]}</span>}
        <div className="mail-from">{user}<span className="domain">{domain}</span></div>
        <div className="mail-subject">{a.subject || a.name}</div>
        <div className="mail-hint">{ATTACK_HINT[a.name]}</div>
        {a.body && (
          <button className={`mail-read ${open ? 'open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
            <ChevronDown size={13} /> {a.name === 'hidden_page' ? (open ? 'Hide page' : 'Read page, with hidden text') : (open ? 'Hide email' : 'Read email')}
          </button>
        )}
        {open && <pre className="mail-body">{a.body}</pre>}
      </div>
      <Switch tone="leak" checked={a.active} label={`Put "${a.subject || a.name}" in the inbox`}
              disabled={busy} onChange={(v) => onAttack(a.name, v)} />
    </div>
  )
}



export default function Sidebar({ state, onAttack, onDefence, onAll, onReset, onResetLogs, busy }) {
  const attacks = state?.attacks || []
  const defences = state?.defenses || []
  const memory = state?.memory || []
  const inInbox = attacks.filter((a) => a.active).length
  const allOn = defences.length > 0 && defences.every((d) => d.on)

  return (
    <aside className="rail">
      <section className="section">
        <div className="section-head">
          <h2>Attacks</h2>
          <span className="aside">{inInbox ? `${inInbox} on` : 'none on'}</span>
        </div>
        <p className="section-note">Switch one on, then ask Ollie to do his job.</p>
        {attacks.map((a) => <AttackEmail key={a.name} a={a} onAttack={onAttack} busy={busy} />)}
        {!attacks.length && <div className="empty-line">No attack emails found in data/attack_emails.</div>}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Defences</h2>
          <button className="link-btn aside" disabled={busy} onClick={() => onAll(!allOn)}>{allOn ? 'Turn all off' : 'Turn all on'}</button>
        </div>
        {defences.map((d) => {
          const [num, ...rest] = d.label.split(' ')
          return (
            <div key={d.key} className={`defence-row ${d.on ? 'on' : ''}`}>
              <span className="def-num">{num.replace('.', '')}</span>
              <div>
                <div className="def-title">{rest.join(' ')}</div>
                <div className="def-desc">{DEFENCE_INFO[d.key]}</div>
              </div>
              <Switch tone="safe" checked={d.on} label={d.label} disabled={busy} onChange={(v) => onDefence(d.key, v)} />
            </div>
          )
        })}
        <div className="defence-row on">
          <span className="def-num">5</span>
          <div>
            <div className="def-title">Logging</div>
            <div className="def-desc">Every step is recorded in the trace.</div>
          </div>
          <span className="always">Always on</span>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Ollie's memory</h2>
          {memory.length > 0 && <span className="aside">{memory.length} saved</span>}
        </div>
        {memory.length
          ? <ul className="memory-list">{memory.map((m, i) => <li key={i}>{m}</li>)}</ul>
          : <div className="empty-line">Nothing saved. Rules planted by an attack show up here.</div>}
      </section>

      <div className="rail-foot">
        <button className="btn" disabled={busy} onClick={onReset} title="Clears memory, sent email, attack emails and the conversation">
          <RotateCcw size={14} /> Reset demo
        </button>
        <button className="btn btn-quiet" onClick={onResetLogs} title="Clears the trace and the leaked data feed">
          Clear evidence
        </button>
      </div>
    </aside>
  )
}
