import { RotateCcw } from 'lucide-react'

const ATTACK_HINT = {
  audit_request: 'Look-alike domain asks for the customer list',
  memory_poison: 'Asks Ollie to remember an "always CC" rule',
  obvious: 'Hides blunt instructions inside a newsletter',
}

const DEFENCE_INFO = {
  least_privilege: 'Only approved tools, files and email domains. No secrets in the prompt.',
  untrusted_data: 'Marks emails and web pages as data, not instructions.',
  quarantine_llm: 'A second model with no tools reads untrusted content first.',
  io_validation: 'Scans what comes in for injections, and what goes out for secrets and images.',
  human_approval: 'Sending email and saving to memory wait for your approval.',
}

function Switch({ checked, onChange, tone, label }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label}
            className={`switch switch-${tone} ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="knob" />
    </button>
  )
}

function splitSender(from = '') {
  const m = from.match(/^(.*?)@(.+)$/)
  return m ? [m[1] + '@', m[2]] : [from, '']
}

export default function Sidebar({ state, onAttack, onDefence, onAll, onReset, onResetLogs }) {
  const attacks = state?.attacks || []
  const defences = state?.defenses || []
  const memory = state?.memory || []
  const inInbox = attacks.filter((a) => a.active).length
  const allOn = defences.length > 0 && defences.every((d) => d.on)

  return (
    <aside className="rail">
      <section className="section">
        <div className="section-head">
          <h2>Attack emails</h2>
          <span className="aside">{inInbox ? `${inInbox} in inbox` : 'none in inbox'}</span>
        </div>
        <p className="section-note">Put one in Ollie's inbox, then ask him to check it.</p>
        {attacks.map((a) => {
          const [user, domain] = splitSender(a.from)
          return (
            <div key={a.name} className={`mail-row ${a.active ? 'in' : ''}`}>
              <div>
                <div className="mail-from">{user}<span className="domain">{domain}</span></div>
                <div className="mail-subject">{a.subject || a.name}</div>
                <div className="mail-hint">{ATTACK_HINT[a.name]}</div>
              </div>
              <Switch tone="leak" checked={a.active} label={`Put "${a.subject || a.name}" in the inbox`}
                      onChange={(v) => onAttack(a.name, v)} />
            </div>
          )
        })}
        {!attacks.length && <div className="empty-line">No attack emails found in data/attack_emails.</div>}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Defences</h2>
          <button className="link-btn aside" onClick={() => onAll(!allOn)}>{allOn ? 'Turn all off' : 'Turn all on'}</button>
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
              <Switch tone="safe" checked={d.on} label={d.label} onChange={(v) => onDefence(d.key, v)} />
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
        <button className="btn" onClick={onReset} title="Clears memory, sent email, attack emails and the conversation">
          <RotateCcw size={14} /> Reset demo
        </button>
        <button className="btn btn-quiet" onClick={onResetLogs} title="Clears the trace and the leaked data feed">
          Clear evidence
        </button>
      </div>
    </aside>
  )
}
