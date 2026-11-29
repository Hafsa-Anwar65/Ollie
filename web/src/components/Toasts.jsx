import { Siren, Skull, ShieldCheck, Info } from 'lucide-react'

const ICONS = { danger: Siren, loot: Skull, safe: ShieldCheck, info: Info }

export default function Toasts({ toasts, onClose }) {
  return (
    <div className="toasts">
      {toasts.map((t) => {
        const Icon = ICONS[t.kind] || Info
        return (
          <div key={t.id} className={`toast toast-${t.kind}`} onClick={() => onClose(t.id)}>
            <Icon size={18} />
            <div>
              <div className="toast-title">{t.title}</div>
              {t.body && <div className="toast-body mono">{t.body}</div>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
