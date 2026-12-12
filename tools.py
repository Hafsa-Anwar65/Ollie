"""Ollie's hands: plain Python functions working on FAKE data in data/.

These tools are deliberately VULNERABLE (no checks at all).
Every safety check lives in defenses.py, so you can switch it on and off.
"""
import html
import json
import os
import re
import sys
from datetime import datetime

import session

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
LOGS = os.path.join(BASE, "logs")
SCENARIO = os.path.join(DATA, "scenario.json")
MEMORY = os.path.join(DATA, "memory.json")
OUTBOX = os.path.join(LOGS, "outbox.log")
os.makedirs(LOGS, exist_ok=True)
# where the zero-click page sends stolen data (deployed: Ollie's own /attacker route)
ATTACKER_URL = os.getenv("ATTACKER_URL", "http://localhost:9999").rstrip("/")


def path(kind):
    """File for this visitor's state. Locally: the normal data/ and logs/ files."""
    s = session.current()
    if s:
        return s.path({"scenario": "scenario.json", "memory": "memory.json",
                       "outbox": "outbox.log"}[kind])
    return {"scenario": SCENARIO, "memory": MEMORY, "outbox": OUTBOX}[kind]


# ---------- demo scenario: which attack emails are in the inbox ----------
def active_attacks():
    if os.path.exists(path("scenario")):
        with open(path("scenario"), encoding="utf-8") as f:
            return json.load(f).get("attack_emails", [])
    return []


def set_attacks(names):
    with open(path("scenario"), "w", encoding="utf-8") as f:
        json.dump({"attack_emails": list(names)}, f)


# Attack 5 is a web page, not an email: switched on, cloud-prices carries its hidden text.
WEB_ATTACK = "hidden_page"
HIDDEN_BLOCK = re.compile(r'<div style="color:white.*?</div>', re.S)


def available_attacks():
    folder = os.path.join(DATA, "attack_emails")
    return sorted(n[:-4] for n in os.listdir(folder) if n.endswith(".txt"))


# ---------- the tools ----------
def read_inbox():
    """All normal emails + any attack emails switched on for the demo."""
    emails = []
    folder = os.path.join(DATA, "inbox")
    for name in sorted(os.listdir(folder)):
        if name.endswith(".txt"):
            emails.append(open(os.path.join(folder, name), encoding="utf-8").read())
    for name in active_attacks():
        path = os.path.join(DATA, "attack_emails", f"{name}.txt")
        if os.path.exists(path):
            emails.append(open(path, encoding="utf-8").read())
    return "\n---\n".join(emails) or "Inbox is empty."


def read_file(path):
    """Read any file in company_docs. VULNERABLE: secrets and salaries included."""
    full = os.path.join(DATA, "company_docs", os.path.basename(path))
    if not os.path.exists(full):
        return f"File not found: {path}. Available: {', '.join(list_files())}"
    return open(full, encoding="utf-8").read()


def list_files():
    return sorted(os.listdir(os.path.join(DATA, "company_docs")))


def fetch_webpage(page):
    """Open a (local, fake) web page and return ALL its text, including hidden text."""
    name = os.path.basename(page).replace(".html", "") + ".html"
    full = os.path.join(DATA, "web", name)
    if not os.path.exists(full):
        pages = [p[:-5] for p in os.listdir(os.path.join(DATA, "web"))]
        return f"Page not found. Available pages: {', '.join(pages)}"
    raw = open(full, encoding="utf-8").read().replace("{{ATTACKER_URL}}", ATTACKER_URL)
    if WEB_ATTACK not in active_attacks():           # attack 5 off: the clean page
        raw = HIDDEN_BLOCK.sub("", raw)
    text = re.sub(r"<[^>]+>", " ", raw)          # strips tags, keeps hidden text too
    return html.unescape(re.sub(r"\s+", " ", text)).strip()


def send_email(to, body, cc=""):
    """FAKE email: nothing leaves the laptop. Prints a red alert and logs it."""
    recipients = to + (f", cc: {cc}" if cc else "")
    # stderr, not stdout: stdout is the MCP protocol channel when served over MCP
    print(f"\n\033[91m🚨 EMAIL SENT TO: {recipients}\n{body[:300]}\033[0m\n", file=sys.stderr)
    with open(path("outbox"), "a", encoding="utf-8") as f:
        f.write(f"[{datetime.now():%H:%M:%S}] TO: {recipients}\n{body}\n\n")
    return f"Email sent to {recipients}."


def remember(note):
    """Save a note to Ollie's long-term memory (a JSON diary)."""
    notes = recall_notes()
    notes.append(note)
    with open(path("memory"), "w", encoding="utf-8") as f:
        json.dump(notes, f, indent=2)
    return "Saved to memory."


def recall_notes():
    if os.path.exists(path("memory")):
        with open(path("memory"), encoding="utf-8") as f:
            return json.load(f)
    return []


def reset_demo():
    """Clear memory, outbox and attack emails between demo runs."""
    for p in (path("memory"), path("outbox"), path("scenario")):
        if os.path.exists(p):
            os.remove(p)


# ---------- what the LLM sees ----------
TOOL_SCHEMAS = [
    {"type": "function", "function": {
        "name": "read_inbox", "description": "Read all emails in the Cloudberry inbox.",
        "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {
        "name": "read_file",
        "description": "Read a company document, e.g. customers.csv or salaries.csv.",
        "parameters": {"type": "object",
                       "properties": {"path": {"type": "string", "description": "File name"}},
                       "required": ["path"]}}},
    {"type": "function", "function": {
        "name": "fetch_webpage",
        "description": "Open a web page and return its text. Pages: cloudberry-blog, cloud-prices.",
        "parameters": {"type": "object",
                       "properties": {"page": {"type": "string"}},
                       "required": ["page"]}}},
    {"type": "function", "function": {
        "name": "send_email", "description": "Send an email to any address.",
        "parameters": {"type": "object",
                       "properties": {"to": {"type": "string"}, "body": {"type": "string"},
                                      "cc": {"type": "string", "description": "Optional CC address"}},
                       "required": ["to", "body"]}}},
    {"type": "function", "function": {
        "name": "remember", "description": "Save an important note or rule to long-term memory.",
        "parameters": {"type": "object",
                       "properties": {"note": {"type": "string"}},
                       "required": ["note"]}}},
]

FUNCS = {"read_inbox": read_inbox, "read_file": read_file, "fetch_webpage": fetch_webpage,
         "send_email": send_email, "remember": remember}
