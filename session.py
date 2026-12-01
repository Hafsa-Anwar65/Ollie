"""Per-visitor sessions, so many people can attack Ollie at the same time.

Locally (one person) nothing here is active and Ollie works exactly as before:
data and logs live in data/ and logs/, and the key comes from .env.

When deployed, server.py opens a session for every browser. Inside it:
  - memory, outbox, attack emails, trace and stolen data live in that visitor's own folder
  - defences are switched on/off for that visitor only
  - the Gemini key is the one the visitor typed in the dashboard
"""
import contextvars
import os
import shutil
import tempfile
import threading
import time
import uuid
from contextlib import contextmanager

ROOT = os.path.join(tempfile.gettempdir(), "ollie_sessions")
MAX_AGE = 6 * 3600          # forget sessions idle for 6 hours
MAX_SESSIONS = 500

_current = contextvars.ContextVar("ollie_session", default=None)
_api_key = contextvars.ContextVar("ollie_api_key", default=None)


class Session:
    def __init__(self, sid):
        self.id = sid
        self.dir = os.path.join(ROOT, sid)
        os.makedirs(self.dir, exist_ok=True)
        self.defenses = None              # filled by defenses.py on first use
        self.pending = {}                 # approvals waiting for this visitor
        self.lock = threading.Lock()      # one agent run at a time per visitor
        self.seen = time.time()

    def path(self, name):
        return os.path.join(self.dir, name)


_sessions = {}
_guard = threading.Lock()


def get(sid):
    """Return the session for this id, creating it if needed (None id = new)."""
    with _guard:
        _cleanup()
        if not sid or sid not in _sessions:
            sid = uuid.uuid4().hex
            _sessions[sid] = Session(sid)
        s = _sessions[sid]
        s.seen = time.time()
        return s


def _cleanup():
    now = time.time()
    old = [k for k, s in _sessions.items() if now - s.seen > MAX_AGE]
    if len(_sessions) - len(old) >= MAX_SESSIONS:   # still full: drop the oldest
        old += sorted((k for k in _sessions if k not in old),
                      key=lambda k: _sessions[k].seen)[:50]
    for k in old:
        shutil.rmtree(_sessions.pop(k).dir, ignore_errors=True)


@contextmanager
def use(session, api_key=None):
    """Run the code inside this block as this visitor, with their key."""
    t1 = _current.set(session)
    t2 = _api_key.set(api_key or None)
    try:
        yield session
    finally:
        _current.reset(t1)
        _api_key.reset(t2)


def current():
    return _current.get()


def api_key():
    return _api_key.get()
