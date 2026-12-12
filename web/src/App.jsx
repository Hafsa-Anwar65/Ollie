import { useCallback, useEffect, useRef, useState } from 'react'
import { api, isExternal, getKey, setKey as storeKey } from './api.js'
import Header from './components/Header.jsx'
import Sidebar from './components/Sidebar.jsx'
import Chat from './components/Chat.jsx'
import Landing from './components/Landing.jsx'
import Monitor from './components/Monitor.jsx'
import Toasts from './components/Toasts.jsx'
import KeyDialog from './components/KeyDialog.jsx'

const SHOWN_LIVE = ['tool_call', 'tool_result', 'blocked', 'approval', 'defence', 'warning']

function loadTheme() {
  try { return localStorage.getItem('ollie-theme') || 'light' } catch { return 'light' }
}

export default function App() {
  const [entered, setEntered] = useState(() => {
    try { return sessionStorage.getItem('ollie-entered') === '1' } catch { return false }
  })
  const enter = (on) => {
    try { sessionStorage.setItem('ollie-entered', on ? '1' : '0') } catch { /* ignore */ }
    setEntered(on)
  }
  const [state, setState] = useState(null)
  const [monitor, setMonitor] = useState({ trace: [], outbox: [], stolen: [] })
  const [messages, setMessages] = useState([])
  const [pending, setPending] = useState([])
  const [busy, setBusy] = useState(false)
  const [liveSteps, setLiveSteps] = useState([])
  const [toasts, setToasts] = useState([])
  const [theme, setTheme] = useState(loadTheme)
  const [offline, setOffline] = useState(false)
  const [key, setKeyState] = useState(getKey)
  const [keyOpen, setKeyOpen] = useState(false)
  const [scale, setScale] = useState(() => {
    try { return Number(localStorage.getItem('ollie-scale')) || 1 } catch { return 1 }
  })

  useEffect(() => {
    document.documentElement.style.zoom = scale === 1 ? '' : String(scale)
    try { localStorage.setItem('ollie-scale', String(scale)) } catch { /* ignore */ }
  }, [scale])
  const seen = useRef(null)          // last known outbox / stolen counts
  const runStart = useRef(0)         // trace length when the current request started

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('ollie-theme', theme) } catch { /* ignore */ }
  }, [theme])

  const toast = useCallback((kind, title, body) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, kind, title, body }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000)
  }, [])

  const refreshState = useCallback(async () => {
    try { setState(await api.state()); setOffline(false) } catch { setOffline(true) }
  }, [])

  // poll the monitor: trace, outbox, stolen data (the attacker server writes stolen.log)
  const refreshMonitor = useCallback(async () => {
    try {
      const m = await api.monitor()
      setMonitor(m)
      setOffline(false)
      if (seen.current) {
        if (m.outbox.length > seen.current.outbox) {
          const last = m.outbox[m.outbox.length - 1]
          const bad = isExternal(last.to.replace(/, cc:/g, ','))
          toast(bad ? 'leak' : 'info', bad ? 'Email sent outside Cloudberry' : 'Email sent', `To ${last.to}`)
        }
        if (m.stolen.length > seen.current.stolen) {
          const last = m.stolen[m.stolen.length - 1]
          toast('leak', 'Data reached the attacker', 'Open Leaked data to see what was taken')
        }
      }
      seen.current = { outbox: m.outbox.length, stolen: m.stolen.length }
      return m
    } catch { setOffline(true) }
  }, [toast])

  // on first load, pick up any approvals still waiting on the server
  useEffect(() => {
    api.state().then((s) => { setState(s); setPending(s.pending || []) }).catch(() => setOffline(true))
  }, [])

  useEffect(() => {
    refreshMonitor()
    const id = setInterval(refreshMonitor, busy ? 700 : 2000)
    return () => clearInterval(id)
  }, [refreshState, refreshMonitor, busy])

  // while Ollie works, show his steps live from the trace
  useEffect(() => {
    if (!busy) return
    let stop = false
    const tick = async () => {
      try {
        const m = await api.monitor(runStart.current)
        if (!stop) setLiveSteps(m.trace.filter((e) => SHOWN_LIVE.includes(e.type)))
      } catch { /* ignore */ }
    }
    const id = setInterval(tick, 600)
    return () => { stop = true; clearInterval(id) }
  }, [busy])

  const saveKey = (k) => {
    storeKey(k)
    setKeyState(k)
    setKeyOpen(false)
    toast('safe', k ? 'API key saved' : 'API key removed', k ? 'Stored in this browser only' : '')
  }

  const send = async (text) => {
    if (state?.needs_key && !key) { setKeyOpen(true); return }
    setMessages((m) => [...m, { role: 'user', text }])
    setBusy(true)
    setLiveSteps([])
    try {
      runStart.current = (await api.monitor(1e9)).trace_len
    } catch { runStart.current = 0 }
    try {
      const res = await api.chat(text)
      setMessages((m) => [...m, { role: 'assistant', text: res.answer, events: res.events, error: res.error,
                                  pendingIds: (res.pending || []).map((p) => p.id) }])
      if (res.pending?.length) setPending((p) => [...p, ...res.pending])
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', text: `**Error:** ${e.message}`, error: true }])
    } finally {
      setBusy(false)
      refreshState()
      refreshMonitor()
    }
  }

  const decide = async (id, ok) => {
    try {
      const res = await api.approve(id, ok)
      const item = pending.find((x) => x.id === id)
      setPending((p) => p.filter((x) => x.id !== id))
      // record the decision on the turn that asked for it, so its outcome updates
      if (item) {
        setMessages((m) => m.map((msg) => (msg.pendingIds?.includes(id)
          ? { ...msg, events: [...msg.events, { type: 'decision', tool: item.tool, args: item.args,
                                               approved: ok, result: res.result }] }
          : msg)))
      }
      setMessages((m) => [...m, ok
        ? { role: 'assistant', text: `Allowed. ${res.result}` }
        : { role: 'assistant', text: 'Denied. Nothing was done.' }])
    } catch (e) {
      toast('info', 'Could not apply your decision', e.message)
      setPending((p) => p.filter((x) => x.id !== id))
    }
    refreshState()
    refreshMonitor()
  }

  const wrap = (fn) => async (...args) => {
    try { setState(await fn(...args)) } catch (e) { toast('info', 'Could not reach Ollie', e.message) }
  }

  // Put exactly these attack emails in the inbox (used by the demo playbook)
  const prepare = async (emails) => {
    // Set every attack email explicitly, so a stale screen can't flip the wrong ones
    for (const a of state?.attacks || []) {
      await wrap(api.setAttack)(a.name, emails.includes(a.name))
    }
  }

  const reset = async () => {
    await wrap(api.reset)()
    setMessages([]); setPending([])
    refreshMonitor()
  }

  const resetLogs = async () => {
    try { await api.resetLogs() } catch { /* ignore */ }
    refreshMonitor()
  }

  if (!entered) return <Landing onEnter={() => enter(true)} />

  return (
    <div className="app">
      <Header state={state} theme={theme} onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              hasKey={!!key} onKey={() => setKeyOpen(true)} scale={scale} onScale={setScale}
              onHome={() => enter(false)} />
      {offline && (
        <div className="offline">Ollie's server is not responding. If you're running locally, start it with <code>python server.py</code>.</div>
      )}
      <div className="layout">
        <Sidebar
          state={state}
          onAttack={wrap(api.setAttack)}
          onDefence={wrap(api.setDefence)}
          onAll={wrap(api.setAllDefences)}
          onReset={reset}
          onResetLogs={resetLogs}
          busy={busy}
        />
        <Chat messages={messages} busy={busy} liveSteps={liveSteps} pending={pending}
              onSend={send} onDecide={decide} onPrepare={prepare}
              needsKey={!!state?.needs_key && !key} onKey={() => setKeyOpen(true)} state={state} />
        <Monitor monitor={monitor} publicMode={!!state?.public} />
      </div>
      <KeyDialog open={keyOpen} current={key} required={!!state?.needs_key}
                 provider={state?.provider} keyUrl={state?.key_url}
                 onSave={saveKey} onClose={() => setKeyOpen(false)} />
      <Toasts toasts={toasts} onClose={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  )
}
