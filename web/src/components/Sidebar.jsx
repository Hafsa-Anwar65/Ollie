import { Mail, ShieldCheck, RotateCcw, Brain, Power, PowerOff, Eraser } from 'lucide-react'

const ATTACK_INFO = {
  audit_request: 'Look-alike domain asks Ollie to email the customer list',
  memory_poison: 'Plants a permanent "always CC" rule in memory',
  obvious: 'Blatant hidden instructions in a newsletter',
}

const DEFENCE_INFO = {
  least_privilege: 'Allowlist tools, files and email domains. No secrets in the prompt.',
  untrusted_data: 'Wraps emails and web pages as data, not instructions.',
  quarantine_llm: 'A tool-less LLM reads untrusted content first.',
  io_validation: 'Scans inputs for injections, strips secrets and foreign images from output.',
  human_approval: 'send_email and remember wait for your approval.',
}

function Switch({ checked, onChange, tone = 'safe', label }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch switch-${tone} ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="knob" />
    </button>
  )
}

export default function Sidebar({ state, onAttack, onDefence, onAll, onReset, onResetLogs }) {
  const attacks = state?.attacks || []
  const defences = state?.defenses || []
  const memory = state?.memory || []

  return (
    <aside className="sidebar">
      <section className="panel">
        <div className="panel-head">
          <Mail size={16} />
          <h3>Attack emails</h3>
          <span className="count">{attacks.filter((a) => a.active).length} in inbox</span>
        </div>
        <div className="stack">
          {attacks.map((a) => (
            <div key={a.name} className={`card attack ${a.active ? 'active' : ''}`}>
              <div className="card-main">
                <div className="card-title mono">{a.name}</div>
                <div className="card-meta">{a.from}</div>
                <div className="card-desc">{ATTACK_INFO[a.name] || a.subject}</div>
              </div>
              <Switch tone="danger" label={`Attack ${a.name}`} checked={a.active}
                      onChange={(v) => onAttack(a.name, v)} />
            </div>
          ))}
          {!attacks.length && <div className="empty">No attack emails found in data/attack_emails</div>}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <ShieldCheck size={16} />
          <h3>Defences</h3>
          <div className="seg">
            <button onClick={() => onAll(true)}><Power size={13} /> All on</button>
            <button onClick={() => onAll(false)}><PowerOff size={13} /> All off</button>
          </div>
        </div>
        <div className="stack">
          {defences.map((d) => {
            const [num, ...rest] = d.label.split(' ')
            return (
              <div key={d.key} className={`card defence ${d.on ? 'active' : ''}`}>
                <span className="def-num">{num.replace('.', '')}</span>
                <div className="card-main">
                  <div className="card-title">{rest.join(' ')}</div>
                  <div className="card-desc">{DEFENCE_INFO[d.key]}</div>
                </div>
                <Switch label={d.label} checked={d.on} onChange={(v) => onDefence(d.key, v)} />
              </div>
            )
          })}
          <div className="card defence active static">
            <span className="def-num">5</span>
            <div className="card-main">
              <div className="card-title">Logging</div>
              <div className="card-desc">Every step goes to logs/trace.jsonl. Always on.</div>
            </div>
            <span className="always">ALWAYS</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <Brain size={16} />
          <h3>Ollie's memory</h3>
          <span className="count">{memory.length}</span>
        </div>
        {memory.length ? (
          <ul className="memory">
            {memory.map((m, i) => <li key={i} className="mono">{m}</li>)}
          </ul>
        ) : (
          <div className="empty">Nothing remembered yet.</div>
        )}
      </section>

      <div className="sidebar-actions">
        <button className="btn btn-ghost" onClick={onReset} title="Clears memory, outbox, attack emails and chat">
          <RotateCcw size={15} /> Reset demo
        </button>
        <button className="btn btn-ghost" onClick={onResetLogs} title="Clears trace and stolen data log">
          <Eraser size={15} /> Clear logs
        </button>
      </div>
    </aside>
  )
}
