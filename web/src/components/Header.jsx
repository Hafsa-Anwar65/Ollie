import { Sun, Moon, KeyRound } from 'lucide-react'

const SIZES = [1, 1.15, 1.3]
import Owl from './Owl.jsx'

export default function Header({ state, theme, onTheme, hasKey, onKey, scale, onScale, onHome }) {
  const defs = state?.defenses || []
  const on = defs.filter((d) => d.on).length
  const total = defs.length || 5
  const word = on === 0 ? 'Exposed' : on === total ? 'Defended' : 'Partly defended'

  return (
    <header className="topbar">
      <div className="mark">
        <button className="mark-home" onClick={onHome} title="Back to Ollie's welcome screen" aria-label="Back to welcome screen">
          <Owl size={34} />
          <span className="mark-name">Ollie</span>
        </button>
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
        <div className="size-ctl" role="group" aria-label="Text size">
          {SIZES.map((z, i) => (
            <button key={z} className={scale === z ? 'on' : ''} onClick={() => onScale(z)}
                    aria-pressed={scale === z} title={['Normal text', 'Larger text', 'Presenter size'][i]}>
              <span style={{ fontSize: 11 + i * 2 }}>A</span>
            </button>
          ))}
        </div>
        <button className="icon-btn" onClick={onTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  )
}
