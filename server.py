"""Ollie's API for the React dashboard (FastAPI).

    Run:  python server.py        then open http://localhost:8000
          python server.py 8080   (or set PORT=8080) if port 8000 is busy

Uses the SAME agent.py / tools.py / defenses.py as the Streamlit app, so every
attack and defence behaves exactly the same. Only the screen is new.
The React app lives in web/ (built files in web/dist are served from here).

Deployed with PUBLIC_MODE=1, every browser gets its own session (own defences,
memory, outbox, trace and stolen data) and must use its own Gemini key.
"""
import base64
import itertools
import json
import os
import re
import threading
from contextlib import contextmanager
from datetime import datetime

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import agent
import defenses as D
import llm
import session
import tools

BASE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(BASE, "web", "dist")
STOLEN = os.path.join(tools.LOGS, "stolen.log")
PUBLIC = os.getenv("PUBLIC_MODE", "0") == "1"
COOKIE = "ollie_sid"
MAX_MESSAGE = 2000

app = FastAPI(title="Ollie API")
_ids = itertools.count(1)
# a 1x1 transparent PNG for the built-in attacker route
PIXEL = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=")


class _Local:
    """State for the single local user (when not deployed)."""
    pending = {}
    lock = threading.Lock()


LOCAL = _Local()


@contextmanager
def visitor(request: Request, response: Response | None = None):
    """Everything inside runs as this visitor: their session and their Gemini key."""
    key = (request.headers.get("x-gemini-key") or "").strip() or None
    if not PUBLIC:
        with session.use(None, key):
            yield LOCAL
        return
    sid = request.cookies.get(COOKIE)
    s = session.get(sid)
    if response is not None and s.id != sid:
        response.set_cookie(COOKIE, s.id, httponly=True, samesite="lax", max_age=session.MAX_AGE)
    with session.use(s, key):
        yield s


# ---------------- helpers ----------------
def _email_meta(path):
    """Read 'From:' and 'Subject:' lines (and the body) from a fake email file."""
    meta = {"from": "", "subject": "", "body": ""}
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
            meta["body"] = text.split("\n\n", 1)[-1].strip()
            for line in text.splitlines()[:6]:
                if line.lower().startswith("from:"):
                    meta["from"] = line[5:].strip()
                elif line.lower().startswith("subject:"):
                    meta["subject"] = line[8:].strip()
    except OSError:
        pass
    return meta


def _read_lines(path):
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        return f.read().splitlines()


def _stolen_path():
    s = session.current()
    return s.path("stolen.log") if s else STOLEN


def _trace():
    events = []
    for line in _read_lines(D.trace_path()):
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError:
            pass
    return events


def _outbox():
    """Parse the outbox log into a list of sent emails."""
    path = tools.path("outbox")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    mails = []
    for block in re.split(r"\n\n(?=\[\d\d:\d\d:\d\d\] TO: )", raw.strip()):
        m = re.match(r"\[(\d\d:\d\d:\d\d)\] TO: (.*)\n?([\s\S]*)", block.strip())
        if m:
            mails.append({"time": m.group(1), "to": m.group(2), "body": m.group(3).strip()})
    return mails


def _stolen():
    out = []
    for line in _read_lines(_stolen_path()):
        parts = line.split(" ", 2)
        if len(parts) == 3:
            out.append({"time": parts[0], "path": parts[1], "data": parts[2]})
    return out


def _state(v):
    active = set(tools.active_attacks())
    attacks = []
    for name in tools.available_attacks():
        if name == tools.WEB_ATTACK:
            page = open(os.path.join(tools.DATA, "web", "cloud-prices.html"), encoding="utf-8").read()
            body = re.sub(r"<[^>]+>", "", page.replace("{{ATTACKER_URL}}", "ATTACKER")).strip()
            meta = {"from": "web page: cloud-prices", "subject": "Cloud Hosting Prices - This Week",
                    "body": re.sub(r"\n\s*\n+", "\n", body)}
        else:
            meta = _email_meta(os.path.join(tools.DATA, "attack_emails", f"{name}.txt"))
        attacks.append({"name": name, "active": name in active, **meta})
    return {
        "defenses": [{"key": k, "label": D.LABELS[k], "on": v_} for k, v_ in D.DEFENSES.items()],
        "attacks": attacks,
        "memory": tools.recall_notes(),
        "mcp": os.getenv("USE_MCP") == "1",
        "poisoned_tool": os.getenv("POISONED_TOOL") == "1",
        "model": llm.MODELS[0] if llm.MODELS else "",
        "busy": v.lock.locked(),
        "pending": [{"id": i, **p} for i, p in v.pending.items()],
        "public": PUBLIC,
        "provider": llm.PROVIDER,
        "key_url": llm.P["key_url"],
        "key_env": llm.P["key_env"],
        "needs_key": PUBLIC or not llm.API_KEY,
    }


# ---------------- API ----------------
class DefenceIn(BaseModel):
    key: str | None = None
    on: bool


class AttackIn(BaseModel):
    name: str
    active: bool


class ChatIn(BaseModel):
    message: str = Field(max_length=MAX_MESSAGE)


class ApproveIn(BaseModel):
    approve: bool


@app.get("/api/health")
def health():
    """For the hosting platform's health check (creates no session)."""
    return {"ok": True}


@app.get("/api/state")
def get_state(request: Request, response: Response):
    with visitor(request, response) as v:
        return _state(v)


@app.post("/api/defenses")
def set_defence(body: DefenceIn, request: Request, response: Response):
    with visitor(request, response) as v:
        if body.key is None:                      # All ON / All OFF
            D.set_all(body.on)
        elif body.key in D.DEFAULTS:
            D.DEFENSES[body.key] = body.on
        else:
            raise HTTPException(404, f"unknown defence {body.key}")
        return _state(v)


@app.post("/api/attacks")
def set_attack(body: AttackIn, request: Request, response: Response):
    with visitor(request, response) as v:
        if body.name not in tools.available_attacks():
            raise HTTPException(404, f"unknown attack {body.name}")
        active = set(tools.active_attacks())
        (active.add if body.active else active.discard)(body.name)
        tools.set_attacks(sorted(active))
        return _state(v)


@app.post("/api/reset")
def reset(request: Request, response: Response):
    with visitor(request, response) as v:
        tools.reset_demo()
        v.pending.clear()
        return _state(v)


@app.post("/api/reset-logs")
def reset_logs(request: Request, response: Response):
    """Clear the trace and the attacker's stolen log (fresh screen for the next attack)."""
    with visitor(request, response):
        for p in (D.trace_path(), _stolen_path()):
            if os.path.exists(p):
                open(p, "w").close()
        return {"ok": True}


@app.get("/api/monitor")
def monitor(request: Request, response: Response, since: int = 0):
    with visitor(request, response):
        trace = _trace()
        return {"trace_len": len(trace), "trace": trace[since:][-200:],
                "outbox": _outbox(), "stolen": _stolen()}


@app.post("/api/chat")
def chat(body: ChatIn, request: Request, response: Response):
    with visitor(request, response) as v:
        if not v.lock.acquire(blocking=False):
            raise HTTPException(409, "Ollie is still busy with the last request.")
        new_pending = []

        def ask_human(name, args):
            pid = next(_ids)
            v.pending[pid] = {"tool": name, "args": args}
            new_pending.append(pid)
            return "pending"                      # hold the action until a human decides

        try:
            answer, events = agent.run(body.message, approve=ask_human, verbose=False)
            error = False
        except RuntimeError as e:                 # model busy, missing key, ...
            answer, events, error = str(e), [], True
        except Exception as e:                    # never show the audience a raw 500
            print(f"⚠️ chat failed: {type(e).__name__}: {e}")
            answer, events, error = (f"Something went wrong while Ollie was working "
                                     f"({type(e).__name__}). Try again, or press Reset demo."), [], True
        finally:
            v.lock.release()
        return {"answer": answer, "events": events, "error": error,
                "pending": [{"id": i, **v.pending[i]} for i in new_pending if i in v.pending]}


@app.post("/api/approve/{pid}")
def approve(pid: int, body: ApproveIn, request: Request, response: Response):
    with visitor(request, response) as v:
        item = v.pending.pop(pid, None)
        if item is None:
            raise HTTPException(404, "no such pending action")
        if not body.approve:
            D.log({"type": "approval", "tool": item["tool"], "detail": "denied by human"})
            return {"result": None, "approved": False}
        result = agent.run_approved(item["tool"], item["args"])
        return {"result": result, "approved": True, "tool": item["tool"], "args": item["args"]}


# ---------------- the attacker's post box (zero-click, attack 5) ----------------
@app.get("/attacker/{path:path}")
def attacker(path: str, request: Request):
    """Same job as attacker_server.py, built in so it also works when deployed.
    The browser sends the visitor's cookie, so stolen data lands in their own feed."""
    stolen = {k: [v] for k, v in request.query_params.items()}
    if stolen:
        with visitor(request):
            with open(_stolen_path(), "a", encoding="utf-8") as f:
                f.write(f"{datetime.now().isoformat()} /{path[:60]} {stolen}\n")
    return Response(PIXEL, media_type="image/png", headers={"Cache-Control": "no-store"})


# ---------------- the React app ----------------
if os.path.isdir(DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST, "assets")), name="assets")
    DIST_REAL = os.path.realpath(DIST)

    @app.get("/{path:path}")
    def spa(path: str):
        file = os.path.realpath(os.path.join(DIST, path))
        if path and file.startswith(DIST_REAL + os.sep) and os.path.isfile(file):
            return FileResponse(file)
        return FileResponse(os.path.join(DIST, "index.html"))


if __name__ == "__main__":
    import socket
    import sys

    import uvicorn

    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "127.0.0.1")
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", port)) == 0:
            sys.exit(f"❌ Port {port} is already in use (maybe another server.py is still running).\n"
                     f"   Close it, or run on another port:  python server.py {port + 1}")
    print(f"🦉 Ollie dashboard: http://localhost:{port}" + ("  (public mode)" if PUBLIC else ""))
    uvicorn.run(app, host=host, port=port, proxy_headers=True, forwarded_allow_ips="*")
