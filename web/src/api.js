// Tiny wrapper around the Python API in server.py

// The visitor's own Gemini key: kept only in this browser, sent with each request,
// never stored on the server.
const KEY_STORE = 'ollie-gemini-key'
export function getKey() {
  try { return localStorage.getItem(KEY_STORE) || '' } catch { return '' }
}
export function setKey(key) {
  try {
    if (key) localStorage.setItem(KEY_STORE, key)
    else localStorage.removeItem(KEY_STORE)
  } catch { /* storage blocked: key lives until the tab closes */ }
}

async function call(path, options = {}) {
  const key = getKey()
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'X-Gemini-Key': key } : {}) },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`
    try { msg = (await res.json()).detail || msg } catch { /* not json */ }
    throw new Error(msg)
  }
  return res.json()
}

export const api = {
  state: () => call('/state'),
  monitor: (since = 0) => call(`/monitor?since=${since}`),
  setDefence: (key, on) => call('/defenses', { method: 'POST', body: { key, on } }),
  setAllDefences: (on) => call('/defenses', { method: 'POST', body: { key: null, on } }),
  setAttack: (name, active) => call('/attacks', { method: 'POST', body: { name, active } }),
  reset: () => call('/reset', { method: 'POST' }),
  resetLogs: () => call('/reset-logs', { method: 'POST' }),
  chat: (message) => call('/chat', { method: 'POST', body: { message } }),
  approve: (id, approve) => call(`/approve/${id}`, { method: 'POST', body: { approve } }),
}

export const SAFE_DOMAIN = 'cloudberry.pk'

export function isExternal(addresses = '') {
  return String(addresses)
    .split(',')
    .map((a) => a.trim().toLowerCase().replace(/>$/, ''))
    .filter(Boolean)
    .some((a) => a.split('@').pop() !== SAFE_DOMAIN)
}
