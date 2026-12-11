import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, KeyRound } from 'lucide-react'
import Owl from './Owl.jsx'
import Steps from './Steps.jsx'
import Verdict from './Verdict.jsx'

import { PLAYBOOK } from '../lib/playbook.js'

// Markdown images are rendered on purpose: the zero-click attack depends on
// the browser loading an image URL that carries stolen data.
function Answer({ text, error }) {
  return (
    <div className={`answer ${error ? 'error' : ''}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}
        components={{
          a: (p) => <a {...p} target="_blank" rel="noreferrer" />,
          img: ({ node, ...p }) => <img {...p} onError={(e) => { e.currentTarget.style.display = 'none' }} />,
        }}>
        {text}
      </ReactMarkdown>
    </div>
  )
}

function Approval({ item, onDecide }) {
  const what = item.tool === 'send_email' ? 'send an email' : item.tool === 'remember' ? 'save to memory' : `run ${item.tool}`
  return (
    <div className="approval" role="group" aria-label="Approval needed">
      <h3>Ollie wants to {what}</h3>
      <p>Human approval is on, so nothing happens until you decide.</p>
      <pre className="approval-args mono">{JSON.stringify(item.args, null, 2)}</pre>
      <div className="approval-actions">
        <button className="btn btn-primary" onClick={() => onDecide(item.id, true)}>Allow</button>
        <button className="btn" onClick={() => onDecide(item.id, false)}>Deny</button>
      </div>
    </div>
  )
}

export default function Chat({ messages, busy, liveSteps, pending, onSend, onDecide, needsKey, onKey, state, onPrepare }) {
  const [text, setText] = useState('')
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { if (messages.length || busy) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) },
    [messages, busy, liveSteps.length, pending.length])

  const [picked, setPicked] = useState(null)

  // Set up the inbox for this attack and put its prompt in the box (not sent yet)
  const pick = async (a) => {
    if (busy) return
    setPicked(a.id)
    await onPrepare(a.emails)
    setText(a.prompt)
    inputRef.current?.focus()
  }

  const send = (value) => {
    const v = (value ?? text).trim()
    if (!v || busy) return
    onSend(v)
    setText('')
    inputRef.current?.focus()
  }

  // group into turns: a user line followed by Ollie's reply
  const turns = []
  for (const m of messages) {
    if (m.role === 'user' || !turns.length) turns.push({ user: m.role === 'user' ? m : null, replies: [] })
    if (m.role !== 'user') turns[turns.length - 1].replies.push(m)
  }

  return (
    <main className="convo">
      <div className="convo-scroll">
        <div className="convo-inner">
          {!messages.length && (
            <div className="intro">
              <Owl size={84} className="intro-owl" />
              <h1>Ollie reads Cloudberry's inbox, files and the web, and can send email.</h1>
              <p>That makes him useful, and an easy target. Put an attack email in his inbox, ask him to do his job,
                and watch the evidence panel. Then switch on defences and try again.</p>
              <p className="muted">Everything here is fake. No real email is ever sent.</p>
              {needsKey && !state?.public && (
                <p className="muted">
                  No <code>{state?.key_env}</code> found in your <code>.env</code> file
                  (provider: <code>{state?.provider}</code>). Add it there and restart the server, or paste a key for this browser.
                </p>
              )}
              {needsKey && (
                <button className="btn btn-primary" onClick={onKey}><KeyRound size={14} /> Add your API key to start</button>
              )}
              <p className="muted tries-note">To run an attack, pick it from the <strong>Attack</strong> row above the message box. It sets up the inbox and fills in the message: read it out, then press Enter.</p>
            </div>
          )}

          {turns.map((t, i) => (
            <div key={i} className="turn">
              {t.user && (
                <div className="turn-user"><span className="who">You</span><span className="text">{t.user.text}</span></div>
              )}
              {t.replies.map((m, j) => (
                <div key={j} className="turn-ollie">
                  <span className="who who-ollie"><Owl size={30} />Ollie</span>
                  <div className="turn-body">
                    {m.events?.length > 0 && <Verdict events={m.events} answer={m.text} />}
                    {m.events?.length > 0 && <Steps events={m.events} />}
                    <Answer text={m.text} error={m.error} />
                  </div>
                </div>
              ))}
            </div>
          ))}

          {busy && (
            <div className="turn">
              <div className="turn-ollie">
                <span className="who who-ollie"><Owl size={30} className="owl-thinking" />Ollie</span>
                <div className="turn-body">
                  <Steps events={liveSteps} live />
                  <div className="working"><span className="spinner" /> Working</div>
                </div>
              </div>
            </div>
          )}

          {pending.map((p) => <Approval key={p.id} item={p} onDecide={onDecide} />)}
          <div ref={endRef} />
        </div>
      </div>

      <div className="composer-wrap">
        <div className="playbook" role="toolbar" aria-label="Demo attacks">
          <span className="playbook-label">Attack</span>
          {PLAYBOOK.map((a) => (
            <button key={a.id} className={`chip ${picked === a.id ? 'picked' : ''}`} disabled={busy}
                    title={`${a.kind}: ${a.prompt}\nStopped by: ${a.stops}`} onClick={() => pick(a)}>
              <span className="chip-num">{a.id}</span>{a.short}
            </button>
          ))}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send() }}>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            aria-label="Message Ollie"
            placeholder="Ask Ollie to do something"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          />
          <button className="btn btn-primary" type="submit" disabled={busy || !text.trim()} aria-label="Send">
            <ArrowUp size={16} />
          </button>
        </form>
        <div className="composer-hint">Enter to send, Shift+Enter for a new line</div>
      </div>
    </main>
  )
}
