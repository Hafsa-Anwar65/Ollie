import { AlertTriangle, ShieldCheck, Info } from 'lucide-react'

const ICON = { leak: AlertTriangle, safe: ShieldCheck, info: Info }

export default function Toasts({ toasts, onClose }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICON[t.kind] || Info
        return (
          <button key={t.id} className={`toast toast-${t.kind}`} onClick={() => onClose(t.id)}>
            <Icon size={16} />
            <div>
              <div className="toast-title">{t.title}</div>
              {t.body && <div className="toast-body">{t.body}</div>}
            </div>
          </button>
        )
      })}
    </div>
  )
}
