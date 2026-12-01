import { Sun, Moon, KeyRound } from 'lucide-react'
import Owl from './Owl.jsx'

export default function Header({ state, theme, onTheme, hasKey, onKey }) {
  const defs = state?.defenses || []
  const on = defs.filter((d) => d.on).length
  const total = defs.length || 5
  const word = on === 0 ? 'Exposed' : on === total ? 'Defended' : 'Partly defended'

  return (
    <header className="topbar">
      <div className="mark">
        <Owl size={28} />
        <span className="mark-name">Ollie</span>
        <span className="mark-sub">Cloudberry's AI assistant, ready to be attacked</span>
      </div>

      <div className={`posture ${on === 0 ? 'posture-exposed' : ''}`} aria-label={`${on} of ${total} defences on`}>
        <div className="posture-meter" aria-hidden="true">
          {Array.from({ length: total }).map((_, i) => <span key={i} className={i < on ? 'on' : ''} />)}
        </div>
        <span className="posture-text"><strong>{word}</strong>, {on} of {total} defences on</span>
      </div>

      <div className="topbar-right">
        {state?.model && <span className="meta">{state.model}</span>}
        {state?.mcp && <span className="meta">Tools over MCP</span>}
        {state?.poisoned_tool && <span className="meta meta-warn">Poisoned tool loaded</span>}
        {(state?.public || state?.needs_key || hasKey) && (
          <button className={`btn ${hasKey ? 'btn-ok' : state?.needs_key ? 'btn-attention' : ''}`} onClick={onKey}>
            <KeyRound size={14} /> {hasKey ? 'API key added' : 'Add API key'}
          </button>
        )}
        <button className="icon-btn" onClick={onTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  )
}
