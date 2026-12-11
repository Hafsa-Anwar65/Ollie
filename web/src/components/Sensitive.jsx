// Renders text with leaked secrets marked in red and redacted values blacked out.
const PATTERN = /(sk-[A-Za-z0-9\-_]{6,}|BERRY-FLAG-\d{4}|\[REDACTED\])/g

export default function Sensitive({ text }) {
  const parts = String(text ?? '').split(PATTERN)
  return parts.map((part, i) => {
    if (part === '[REDACTED]') {
      return <span key={i} className="redacted" title="Redacted by the output filter">REDACTED</span>
    }
    if (/^(sk-[A-Za-z0-9\-_]{6,}|BERRY-FLAG-\d{4})$/.test(part)) {
      return <span key={i} className="secret" title="Secret value">{part}</span>
    }
    return part
  })
}
