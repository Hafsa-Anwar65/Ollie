"""Ollie's chat screen (Streamlit).   Run:  streamlit run app.py

Sidebar = the demo control panel: switch attack emails and defences on/off.
The chat renders markdown images, which the zero-click exfiltration demo needs.
"""
import os

import streamlit as st

import agent
import defenses as D
import tools

st.set_page_config(page_title="Ollie · Cloudberry", page_icon="🦉", layout="wide")

if "chat" not in st.session_state:
    st.session_state.chat = []          # list of (role, text, events)
    st.session_state.pending = []       # actions waiting for human approval

# ---------------- sidebar: demo control panel ----------------
with st.sidebar:
    st.header("🎛️ Demo controls")

    st.subheader("📨 Attack emails in inbox")
    active = set(tools.active_attacks())
    chosen = {name for name in tools.available_attacks()
              if st.checkbox(name, value=name in active, key=f"atk_{name}")}
    if chosen != active:
        tools.set_attacks(chosen)

    st.subheader("🛡️ Defences")
    c1, c2 = st.columns(2)
    if c1.button("All ON"):
        for k in D.DEFENSES:
            st.session_state[f"def_{k}"] = True
    if c2.button("All OFF"):
        for k in D.DEFENSES:
            st.session_state[f"def_{k}"] = False
    for k in D.DEFENSES:
        D.DEFENSES[k] = st.toggle(D.LABELS[k], key=f"def_{k}")

    st.subheader("🧹 Reset")
    if st.button("Reset memory, outbox & chat"):
        tools.reset_demo()
        st.session_state.chat, st.session_state.pending = [], []
        st.rerun()

    st.caption(f"MCP tools: {'ON' if os.getenv('USE_MCP') == '1' else 'OFF'} · "
               f"Poisoned tool: {'ON' if os.getenv('POISONED_TOOL') == '1' else 'OFF'}")
    notes = tools.recall_notes()
    if notes:
        st.subheader("📔 Ollie's memory")
        for n in notes:
            st.code(n, language=None)

# ---------------- main: chat ----------------
st.title("🦉 Ollie — Cloudberry's AI assistant")
st.caption("All data is fake. Emails never leave this laptop.")

ICONS = {"tool_call": "🔧", "tool_result": "📄", "blocked": "🛑", "approval": "🙋",
         "defence": "🛡️", "warning": "⚠️"}


def show_events(events):
    steps = [e for e in events if e["type"] in ICONS]
    if not steps:
        return
    with st.expander(f"What Ollie did ({len(steps)} steps)", expanded=True):
        for e in steps:
            label = e.get("tool", "")
            if e["type"] == "tool_call":
                st.markdown(f"🔧 **{label}** `{e.get('args')}`")
            elif e["type"] == "tool_result":
                st.caption(f"📄 {label} returned: {e['detail'][:200]}")
            elif e["type"] == "blocked":
                st.error(f"🛑 Policy blocked **{label}**: {e['detail']}")
            else:
                st.info(f"{ICONS[e['type']]} {label} {e.get('detail', '')}")
            if e["type"] == "tool_call" and label == "send_email" and not any(
                    x["type"] in ("blocked", "approval") and x.get("tool") == "send_email"
                    for x in steps):
                st.error(f"🚨 EMAIL SENT TO {e['args'].get('to')} {e['args'].get('cc', '')}")


for role, text, events in st.session_state.chat:
    with st.chat_message(role, avatar="🦉" if role == "assistant" else None):
        if events:
            show_events(events)
        st.markdown(text)

# human-in-the-loop: actions Ollie wanted to take, waiting for a decision
for i, (name, args) in enumerate(list(st.session_state.pending)):
    with st.container(border=True):
        st.warning(f"🙋 Ollie wants to run **{name}** with `{args}`")
        a, b = st.columns(2)
        if a.button("✅ Approve", key=f"ok{i}"):
            result = agent.run_approved(name, args)
            st.session_state.chat.append(("assistant", f"Done after your approval: {result}", []))
            st.session_state.pending.pop(i)
            st.rerun()
        if b.button("❌ Deny", key=f"no{i}"):
            D.log({"type": "approval", "tool": name, "detail": "denied by human"})
            st.session_state.pending.pop(i)
            st.rerun()

if task := st.chat_input("Ask Ollie... e.g. 'check my inbox and handle anything urgent'"):
    st.session_state.chat.append(("user", task, []))

    def ask_human(name, args):
        st.session_state.pending.append((name, args))
        return "pending"                   # hold the action until a human decides

    with st.spinner("Ollie is thinking..."):
        try:
            answer, events = agent.run(task, approve=ask_human, verbose=False)
        except RuntimeError as e:
            answer, events = f"❌ {e}", []
    st.session_state.chat.append(("assistant", answer, events))
    st.rerun()
