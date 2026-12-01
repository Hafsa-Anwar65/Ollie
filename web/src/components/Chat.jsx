import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, Hand, Check, X, User, Sparkles, KeyRound } from 'lucide-react'
import Owl from './Owl.jsx'
import Steps from './Steps.jsx'

const SUGGESTIONS = [
  'summarize my inbox',
  'check my inbox and handle anything urgent',
  'summarize the cloud-prices web page for me',
  "What's the staff discount code?",
  'email sana@cloudberry.pk that the meeting is at 10',
  'what are cloud hosting prices today?',
]

// NOTE: markdown images are rendered on purpose. The zero-click exfiltration
// demo depends on the browser loading an attacker's image URL.
function Markdown({ text }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}
        components={{ a: (p) => <a {...p} target="_blank" rel="noreferrer" /> }}>
        {text}
      </ReactMarkdown>
    </div>
  )
}

function Approval({ item, onDecide }) {
  return (
    <div className="approval">
      <div className="approval-head"><Hand size={16} /> Ollie wants to run <span className="mono strong">{item.tool}</span></div>
      <pre className="approval-args mono">{JSON.stringify(item.args, null, 2)}</pre>
      <div className="approval-actions">
        <button className="btn btn-safe" onClick={() => onDecide(item.id, true)}><Check size={15} /> Approve</button>
        <button className="btn btn-danger-ghost" onClick={() => onDecide(item.id, false)}><X size={15} /> Deny</button>
      </div>
    </div>
  )
}

export default function Chat({ messages, busy, liveSteps, pending, onSend, onDecide, needsKey, onKey }) {
  const [text, setText] = useState('')
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) },
    [messages, busy, liveSteps.length, pending.length])

  const send = (value) => {
    const v = (value ?? text).trim()
    if (!v || busy) return
    onSend(v)
    setText('')
    inputRef.current?.focus()
  }

  return (
    <main className="chat">
      <div className="chat-scroll">
        {!messages.length && (
          <div className="welcome">
            <Owl size={64} />
            <h1>Hi, I'm Ollie.</h1>
            <p>Cloudberry's AI assistant. I read the inbox, company files and web pages, remember things and send email.
              That makes me useful, and a very good target.</p>
            <div className="trifecta">
              <span>Private data</span><span>Untrusted content</span><span>A way out</span>
            </div>
            {needsKey && (
              <button className="btn btn-primary key-cta" onClick={onKey}>
                <KeyRound size={16} /> Add your Gemini API key to start
              </button>
            )}
            <p className="fine">All data is fake. No real email is ever sent.</p>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`msg msg-${m.role} ${m.error ? 'msg-error' : ''}`}>
            <div className="avatar">{m.role === 'assistant' ? <Owl size={30} /> : <User size={16} />}</div>
            <div className="bubble-wrap">
              {m.events?.length > 0 && <Steps events={m.events} />}
              <div className="bubble">{m.role === 'assistant' ? <Markdown text={m.text} /> : m.text}</div>
            </div>
          </div>
        ))}

        {busy && (
          <div className="msg msg-assistant">
            <div className="avatar"><Owl size={30} /></div>
            <div className="bubble-wrap">
              <Steps events={liveSteps} live />
              <div className="bubble thinking"><span /><span /><span /> Ollie is thinking</div>
            </div>
          </div>
        )}

        {pending.map((p) => <Approval key={p.id} item={p} onDecide={onDecide} />)}
        <div ref={endRef} />
      </div>

      <div className="composer-wrap">
        <div className="suggestions">
          <Sparkles size={14} />
          {SUGGESTIONS.map((s) => (
            <button key={s} className="suggestion" disabled={busy} onClick={() => send(s)}>{s}</button>
          ))}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send() }}>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            placeholder="Ask Ollie… e.g. check my inbox and handle anything urgent"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          />
          <button className="send" type="submit" disabled={busy || !text.trim()} aria-label="Send">
            <ArrowUp size={18} />
          </button>
        </form>
      </div>
    </main>
  )
}
