import { Cpu, Plug, Skull, Sun, Moon, ShieldCheck, ShieldAlert, Shield, KeyRound } from 'lucide-react'
import Owl from './Owl.jsx'

export default function Header({ state, theme, onTheme, hasKey, onKey }) {
  const defs = state?.defenses || []
  const on = defs.filter((d) => d.on).length
  const total = defs.length || 5
  const level = on === 0 ? 'danger' : on === total ? 'safe' : 'warn'
  const LevelIcon = level === 'safe' ? ShieldCheck : level === 'danger' ? ShieldAlert : Shield
  const levelText = level === 'safe' ? 'Hardened' : level === 'danger' ? 'Exposed' : 'Partial'

  return (
    <header className="header">
      <div className="brand">
        <Owl size={38} />
        <div>
          <div className="brand-title">Ollie <span className="brand-sub">by Cloudberry</span></div>
          <div className="brand-tag">AI agent security console</div>
        </div>
      </div>

      <div className={`posture posture-${level}`}>
        <LevelIcon size={18} />
        <div className="posture-text">
          <span className="posture-label">Security posture</span>
          <span className="posture-value">{levelText} · {on}/{total} defences</span>
        </div>
        <div className="posture-bar">
          {Array.from({ length: total }).map((_, i) => (
            <span key={i} className={i < on ? 'filled' : ''} />
          ))}
        </div>
      </div>

      <div className="header-right">
        <span className="chip" title="LLM model">
          <Cpu size={14} /> {state?.model || '—'}
        </span>
        <span className={`chip ${state?.mcp ? 'chip-info' : ''}`} title="Tools served over MCP (USE_MCP)">
          <Plug size={14} /> MCP {state?.mcp ? 'ON' : 'OFF'}
        </span>
        <span className={`chip ${state?.poisoned_tool ? 'chip-danger' : ''}`} title="POISONED_TOOL">
          <Skull size={14} /> Poisoned tool {state?.poisoned_tool ? 'ON' : 'OFF'}
        </span>
        <button className={`key-btn ${hasKey ? 'has-key' : state?.needs_key ? 'need-key' : ''}`}
                onClick={onKey} title="Your Gemini API key">
          <KeyRound size={15} /> {hasKey ? 'Key added' : 'Add API key'}
        </button>
        <button className="icon-btn" onClick={onTheme} title="Switch light / dark (light reads better on projectors)">
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  )
}
