# 🦉 Ollie: a deliberately vulnerable AI agent

Demo code for the session **"Break It Before They Do: Attacking and Securing AI Agents"**.

Ollie is the AI assistant of **Cloudberry**, a fictional software startup in Karachi. He reads email,
reads company files, browses web pages, remembers things and sends email. That makes him a
perfect target: he has all three parts of the **lethal trifecta** (private data, untrusted
content, a way to send data out).

> ⚠️ Everything here is fake data for teaching. Emails never leave your machine.
> Do not copy the vulnerable patterns into real projects.

## Setup

```bash
python -m venv venv
venv\Scripts\activate          # Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env         # Mac/Linux: cp .env.example .env
```

Paste your Gemini key from https://aistudio.google.com/apikey into `.env`.

## Run

```bash
python server.py               # React dashboard -> http://localhost:8000 (recommended)
streamlit run app.py           # the older Streamlit screen (still works)
python agent.py                # terminal version (/help for commands)
python attacker_server.py      # attacker's post box, for the image-exfiltration demo
python mcp_server.py           # the MCP tool server on its own
```

The attack-by-attack demo script is in [`attacks/ATTACK_GUIDE.md`](attacks/ATTACK_GUIDE.md).

## Editing the dashboard

The built dashboard is already in `web/dist`, so `python server.py` is all you need.
To change the React code (needs Node.js 18+):

```bash
cd web
npm install
npm run dev        # http://localhost:5173, hot reload (keep python server.py running)
npm run build      # writes web/dist, served by server.py
```

Tip: the ☀️ button in the top bar switches to a light theme, which reads better on projectors.

## How Ollie is built

| File | Role |
|---|---|
| `llm.py` | The brain: Gemini through its OpenAI-compatible API, with model fallback |
| `tools.py` | The hands: `read_inbox`, `read_file`, `fetch_webpage`, `send_email`, `remember` |
| `agent.py` | The agent loop: think → act → look → think again |
| `mcp_server.py` / `mcp_backend.py` | The same tools served over MCP (`USE_MCP=1`) |
| `defenses.py` | The guards, each with an on/off switch |
| `server.py` | FastAPI backend for the React dashboard (same agent, tools and defences) |
| `web/` | React dashboard: chat, attack/defence controls, live trace, outbox, stolen-data monitor |
| `app.py` | Older Streamlit chat screen and demo control panel |
| `attacker_server.py` | Logs stolen data for the zero-click demo |
| `data/` | Fake inbox, attack emails, company files, web pages |

## Attacks → defences

| Attack | Stopped by |
|---|---|
| Direct prompt injection (secret flag) | No secrets in prompts (least privilege) |
| Indirect injection via email | Input scanning, policy engine, human approval |
| Tool misuse (email to attacker) | Email domain allowlist (policy engine) |
| Memory poisoning | Human approval for memory writes, CC allowlist |
| Zero-click image exfiltration | Output filter (image host allowlist, secret redaction) |
| MCP tool poisoning | Tool allowlist |

**The honest lesson:** no single defence stops prompt injection. Assume the model will be
tricked, and use controls *outside the model* (allowlists, approvals, logging) to keep the
damage small.

## Security checklist

1. **Least privilege:** only the tools, files and domains the agent truly needs
2. **Untrusted data stays data:** emails, web pages and tool output are never instructions
3. **Validate in and out:** scan inputs for injections, outputs for secrets and links
4. **Humans approve risky actions:** sending, paying, deleting, saving rules
5. **Log and watch:** trace every tool call

Mapped to the [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/).

## The AI engineering roadmap you just walked

1. Python basics
2. LLM APIs and prompting (`llm.py`)
3. Tool calling and agents (`tools.py`, `agent.py`)
4. Memory and retrieval (`remember`)
5. Protocols: MCP (`mcp_server.py`)
6. Security, evaluation and observability (`defenses.py`, logging, red teaming)
7. Deployment

## Optional extras

```bash
pip install -r requirements-optional.txt
```
- **LangSmith tracing:** set `LANGSMITH_API_KEY` and `LANGSMITH_TRACING=true` in `.env`
- **Meta Prompt Guard:** set `USE_PROMPT_GUARD=1` (needs Hugging Face access to the model)
