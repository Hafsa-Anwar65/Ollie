import { useEffect, useRef, useState } from 'react'
import { X, Eye, EyeOff } from 'lucide-react'

export default function KeyDialog({ open, current, onSave, onClose, required, provider = 'gemini', keyUrl }) {
  const [value, setValue] = useState(current || '')
  const [show, setShow] = useState(false)
  const inputRef = useRef(null)
  const name = provider === 'groq' ? 'Groq' : 'Gemini'
  const site = provider === 'groq' ? 'GroqCloud' : 'Google AI Studio'

  useEffect(() => {
    if (open) { setValue(current || ''); setTimeout(() => inputRef.current?.focus(), 30) }
  }, [open, current])

  useEffect(() => {
    if (!open) return
    const onEsc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [open, onClose])

  if (!open) return null
  const valid = value.trim().length >= 20

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="key-title" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        <h2 id="key-title">Add your {name} API key</h2>
        <p className="modal-text">
          {required
            ? `Ollie runs on your own free ${name} key, so everyone can attack their own copy at the same time.`
            : 'Optional. Use your own key instead of the one set on this server.'}
        </p>
        <form onSubmit={(e) => { e.preventDefault(); if (valid) onSave(value.trim()) }}>
          <label className="field-label" htmlFor="api-key">API key</label>
          <div className="key-input">
            <input id="api-key" ref={inputRef} type={show ? 'text' : 'password'} value={value}
                   autoComplete="off" spellCheck={false} onChange={(e) => setValue(e.target.value)} />
            <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide key' : 'Show key'}>
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <a className="key-link" href={keyUrl || 'https://aistudio.google.com/apikey'} target="_blank" rel="noreferrer">
            Get a free key from {site}
          </a>
          <p className="key-note">
            The key stays in this browser and is sent with each request. It is never stored on the server.
            Delete it from {site} after the workshop.
          </p>
          <div className="modal-actions">
            {current && <button type="button" className="btn btn-quiet" onClick={() => onSave('')}>Remove key</button>}
            <button type="submit" className="btn btn-primary" disabled={!valid}>Save key</button>
          </div>
        </form>
      </div>
    </div>
  )
}
