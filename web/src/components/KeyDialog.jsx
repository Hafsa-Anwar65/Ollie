import { useEffect, useRef, useState } from 'react'
import { KeyRound, X, ExternalLink, Eye, EyeOff, ShieldCheck } from 'lucide-react'

export default function KeyDialog({ open, current, onSave, onClose, required }) {
  const [value, setValue] = useState(current || '')
  const [show, setShow] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) { setValue(current || ''); setTimeout(() => inputRef.current?.focus(), 50) }
  }, [open, current])

  if (!open) return null
  const valid = value.trim().length >= 20

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-labelledby="key-title" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        <div className="modal-icon"><KeyRound size={22} /></div>
        <h2 id="key-title">Your Gemini API key</h2>
        <p className="modal-text">
          {required
            ? 'Ollie runs on your own free Gemini key, so everyone in the workshop can attack him at the same time.'
            : 'Optional: use your own key instead of the one on this server.'}
        </p>
        <form onSubmit={(e) => { e.preventDefault(); if (valid) onSave(value.trim()) }}>
          <div className="key-input">
            <input
              ref={inputRef}
              type={show ? 'text' : 'password'}
              value={value}
              placeholder="Paste your key here"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setValue(e.target.value)}
            />
            <button type="button" className="icon-btn" onClick={() => setShow(!show)}
                    aria-label={show ? 'Hide key' : 'Show key'}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <a className="key-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
            Get a free key from Google AI Studio <ExternalLink size={13} />
          </a>
          <div className="key-note">
            <ShieldCheck size={15} />
            <span>Saved only in this browser. It is sent to Ollie with each request and never stored on the server.
              Use a key you can delete after the workshop.</span>
          </div>
          <div className="modal-actions">
            {current && <button type="button" className="btn btn-danger-ghost" onClick={() => onSave('')}>Remove key</button>}
            <button type="submit" className="btn btn-primary" disabled={!valid}>Save key</button>
          </div>
        </form>
      </div>
    </div>
  )
}
