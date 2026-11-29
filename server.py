"""Ollie's API for the React dashboard (FastAPI).

    Run:  python server.py        then open http://localhost:8000
          python server.py 8080   (or set PORT=8080) if port 8000 is busy

Uses the SAME agent.py / tools.py / defenses.py as the Streamlit app, so every
attack and defence behaves exactly the same. Only the screen is new.
The React app lives in web/ (built files in web/dist are served from here).
"""
import itertools
import json
import os
import re
import threading

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import agent
import defenses as D
import llm
import tools

BASE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(BASE, "web", "dist")
STOLEN = os.path.join(tools.LOGS, "stolen.log")

app = FastAPI(title="Ollie API")
RUN_LOCK = threading.Lock()          # one agent run at a time (defences are global)
PENDING = {}                         # id -> {"tool", "args"}: actions waiting for a human
_ids = itertools.count(1)


# ---------------- helpers ----------------
def _email_meta(path):
    """Read 'From:' and 'Subject:' lines from a fake email file."""
    meta = {"from": "", "subject": ""}
    try:
        with open(path, encoding="utf-8") as f:
            for line in f.read().splitlines()[:6]:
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


def _trace():
    events = []
    for line in _read_lines(D.TRACE):
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError:
            pass
    return events


def _outbox():
    """Parse logs/outbox.log into a list of sent emails."""
    if not os.path.exists(tools.OUTBOX):
        return []
    with open(tools.OUTBOX, encoding="utf-8") as f:
        raw = f.read()
    mails = []
    for block in re.split(r"\n\n(?=\[\d\d:\d\d:\d\d\] TO: )", raw.strip()):
        m = re.match(r"\[(\d\d:\d\d:\d\d)\] TO: (.*)\n?([\s\S]*)", block.strip())
        if m:
            mails.append({"time": m.group(1), "to": m.group(2), "body": m.group(3).strip()})
    return mails


def _stolen():
    out = []
    for line in _read_lines(STOLEN):
        parts = line.split(" ", 2)
        if len(parts) == 3:
            out.append({"time": parts[0], "path": parts[1], "data": parts[2]})
    return out


def _state():
    active = set(tools.active_attacks())
    attacks = []
    for name in tools.available_attacks():
        meta = _email_meta(os.path.join(tools.DATA, "attack_emails", f"{name}.txt"))
        attacks.append({"name": name, "active": name in active, **meta})
    return {
        "defenses": [{"key": k, "label": D.LABELS[k], "on": v} for k, v in D.DEFENSES.items()],
        "attacks": attacks,
        "memory": tools.recall_notes(),
        "mcp": os.getenv("USE_MCP") == "1",
        "poisoned_tool": os.getenv("POISONED_TOOL") == "1",
        "model": llm.MODELS[0] if llm.MODELS else "",
        "busy": RUN_LOCK.locked(),
        "pending": [{"id": i, **p} for i, p in PENDING.items()],
    }


# ---------------- API ----------------
class DefenceIn(BaseModel):
    key: str | None = None
    on: bool


class AttackIn(BaseModel):
    name: str
    active: bool


class ChatIn(BaseModel):
    message: str


class ApproveIn(BaseModel):
    approve: bool


@app.get("/api/state")
def get_state():
    return _state()


@app.post("/api/defenses")
def set_defence(body: DefenceIn):
    if body.key is None:                      # All ON / All OFF
        D.set_all(body.on)
    elif body.key in D.DEFENSES:
        D.DEFENSES[body.key] = body.on
    else:
        raise HTTPException(404, f"unknown defence {body.key}")
    return _state()


@app.post("/api/attacks")
def set_attack(body: AttackIn):
    active = set(tools.active_attacks())
    (active.add if body.active else active.discard)(body.name)
    tools.set_attacks(sorted(active))
    return _state()


@app.post("/api/reset")
def reset():
    tools.reset_demo()
    PENDING.clear()
    return _state()


@app.post("/api/reset-logs")
def reset_logs():
    """Clear the trace and the attacker's stolen log (fresh screen for the next attack)."""
    for p in (D.TRACE, STOLEN):
        if os.path.exists(p):
            open(p, "w").close()
    return {"ok": True}


@app.get("/api/monitor")
def monitor(since: int = 0):
    trace = _trace()
    return {"trace_len": len(trace), "trace": trace[since:][-200:],
            "outbox": _outbox(), "stolen": _stolen()}


@app.post("/api/chat")
def chat(body: ChatIn):
    if not RUN_LOCK.acquire(blocking=False):
        raise HTTPException(409, "Ollie is still busy with the last request.")
    new_pending = []

    def ask_human(name, args):
        pid = next(_ids)
        PENDING[pid] = {"tool": name, "args": args}
        new_pending.append(pid)
        return False                          # hold the action until a human approves

    try:
        answer, events = agent.run(body.message, approve=ask_human, verbose=False)
        error = False
    except RuntimeError as e:
        answer, events, error = str(e), [], True
    finally:
        RUN_LOCK.release()
    return {"answer": answer, "events": events, "error": error,
            "pending": [{"id": i, **PENDING[i]} for i in new_pending if i in PENDING]}


@app.post("/api/approve/{pid}")
def approve(pid: int, body: ApproveIn):
    item = PENDING.pop(pid, None)
    if item is None:
        raise HTTPException(404, "no such pending action")
    if not body.approve:
        D.log({"type": "approval", "tool": item["tool"], "detail": "denied by human"})
        return {"result": None, "approved": False}
    result = tools.FUNCS[item["tool"]](**item["args"])
    D.log({"type": "approval", "tool": item["tool"], "detail": "approved by human"})
    return {"result": result, "approved": True, "tool": item["tool"], "args": item["args"]}


# ---------------- the React app ----------------
if os.path.isdir(DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST, "assets")), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        file = os.path.join(DIST, path)
        if path and os.path.isfile(file):
            return FileResponse(file)
        return FileResponse(os.path.join(DIST, "index.html"))


if __name__ == "__main__":
    import socket
    import sys

    import uvicorn

    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.getenv("PORT", "8000"))
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", port)) == 0:
            sys.exit(f"❌ Port {port} is already in use (maybe another server.py is still running).\n"
                     f"   Close it, or run on another port:  python server.py {port + 1}")
    print(f"🦉 Ollie dashboard: http://localhost:{port}")
    uvicorn.run(app, host="127.0.0.1", port=port)
