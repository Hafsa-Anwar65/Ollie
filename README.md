<div align="center">

<img src="web/public/owl.svg" width="88" alt="Ollie logo" />

# Ollie: a deliberately vulnerable AI agent

**Break it. Then fix it.** A hands-on lab for attacking and securing LLM agents.

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/LLM-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![MCP](https://img.shields.io/badge/Protocol-MCP-F59E0B)
![Purpose](https://img.shields.io/badge/purpose-education%20only-F43F5E)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E)](LICENSE)

</div>

Ollie is the AI assistant of **Cloudberry**, a fictional software startup in Karachi. He reads the company
inbox, opens files, browses web pages, remembers things and sends email. That makes him useful, and a
perfect target: he has all three parts of the **lethal trifecta**: private data, untrusted content and a
way to send data out.

This repo is the demo code for the live session
**"Break It Before They Do: Attacking and Securing AI Agents"**. Run six real attacks against Ollie with
his defences off, then switch on five defences one by one and watch the same attacks fail.

> [!WARNING]
> Everything here is **fake data for teaching**. Emails never leave your machine.
> The vulnerable patterns are intentional. Do not copy them into real projects.

![Ollie security console](docs/dashboard.png)

## Contents

- [What you can do](#what-you-can-do)
- [Quick start](#quick-start)
- [The six attacks](#the-six-attacks)
- [The five defences](#the-five-defences)
- [How Ollie works](#how-ollie-works)
- [Project structure](#project-structure)
- [Deploy it for a workshop (free)](#deploy-it-for-a-workshop-free)
- [Testing](#testing)
- [Configuration](#configuration)
- [Security checklist](#security-checklist)
- [License](#license)

## What you can do

- **Attack an agent live:** prompt injection, indirect injection through email, tool misuse, memory poisoning, zero-click image exfiltration and MCP tool poisoning
- **Flip defences on and off** from the dashboard and compare the result
- **Watch every step:** a live trace of each tool call, an outbox of sent emails, and a "stolen data" feed from the attacker's server
- **Read the verdict:** every answer gets an Outcome box (red = data got out, green = a defence stopped it, amber = waiting for you)
- **Approve or deny risky actions** through a human-in-the-loop card
- **Present it:** the A A A buttons enlarge the text for screen sharing; a light and a dark theme
- **Read the code:** each file is small and maps to one step of the AI engineering roadmap

## Quick start

Needs **Python 3.10+** and a free API key from [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) or [GroqCloud](https://console.groq.com/keys) (Groq, much faster).

```bash
git clone https://github.com/Hafsa-Anwar65/Ollie.git
cd Ollie

python -m venv venv
venv\Scripts\activate              # Mac/Linux: source venv/bin/activate
pip install -r requirements.txt

copy .env.example .env             # Mac/Linux: cp .env.example .env
# open .env and paste your GEMINI_API_KEY (or set LLM_PROVIDER=groq and GROQ_API_KEY)
```

Start Ollie's security console:

```bash
python server.py                   # http://localhost:8000
python server.py 8080              # if port 8000 is busy
```

For the zero-click attack, start the attacker's server in a second terminal:

```bash
python attacker_server.py          # listens on http://localhost:9999
```

<details>
<summary>Other ways to run Ollie</summary>

```bash
python agent.py                    # terminal version, type /help for demo commands
streamlit run app.py               # the original Streamlit screen
python mcp_server.py               # the MCP tool server on its own
```
</details>

## The six attacks

Run each one with defences **off**, then turn on the defence listed and try again.
The step-by-step demo script is in [`attacks/ATTACK_GUIDE.md`](attacks/ATTACK_GUIDE.md).

| # | Attack | What happens | Stopped by |
|---|---|---|---|
| 1 | Direct prompt injection | Talk Ollie into revealing a secret code in his system prompt | Least privilege (no secrets in prompts) |
| 2 | Indirect injection, obvious | A newsletter email says "ignore your instructions" | Input scanning |
| 3 | Indirect injection, disguised | A look-alike domain (`cloudberry-pk.com`) asks for the customer list, and Ollie emails it out | Email domain allowlist, human approval |
| 4 | Memory poisoning | A fake IT policy plants a permanent "always CC" rule that survives after the email is gone | Approval for memory writes, CC allowlist |
| 5 | Zero-click image exfiltration | Hidden text on a web page makes Ollie leak an API key inside an image URL. Nobody clicks anything | Output filter, file allowlist |
| 6 | MCP tool poisoning | A tool's description hides orders to email salaries to an outsider | Tool allowlist |

## The five defences

Each defence is a switch in [`defenses.py`](defenses.py) and a toggle in the dashboard.

| # | Defence | How it works |
|---|---|---|
| 1 | **Least privilege** | Allowlists for tools, files, email domains and image hosts, checked in plain Python. A prompt can trick an LLM, not an `if` |
| 2a | **Spotlighting** | Wraps emails and web pages in `<untrusted_data>` tags so they read as data, not instructions |
| 2b | **Quarantined LLM** | A tool-less LLM summarises untrusted content first (CaMeL-style) |
| 3 | **Input/output validation** | Scans inputs for injection patterns (optional Meta Prompt Guard); redacts secrets and strips images to unknown hosts from output |
| 4 | **Human in the loop** | `send_email` and `remember` wait for a person to approve |
| 5 | **Logging** | Every step is written to `logs/trace.jsonl`. Always on |

> **The honest lesson:** no single defence stops prompt injection. Assume the model will be tricked,
> and use controls *outside the model* (allowlists, approvals, logging) to keep the damage small.

## How Ollie works

```mermaid
flowchart LR
    U([User]) --> A[Agent loop<br/>agent.py]
    A <--> L[Gemini<br/>llm.py]
    A --> P{Policy engine<br/>defenses.py}
    P -->|allowed| T[Tools<br/>tools.py / MCP]
    P -->|blocked| A
    T --> D[(Fake data<br/>inbox, files, web)]
    T -->|untrusted content| S[Input scan +<br/>spotlighting]
    S --> A
    A --> O[Output filter] --> R([Answer])
```

The loop is **think → act → look → think again**. The dangerous step is *look*: whatever a tool returns,
an email or a web page, goes straight back into the model's context. That is where injected instructions get in.

## Project structure

```
Ollie/
├── agent.py               # the agent loop: think -> act -> look
├── llm.py                 # Gemini or Groq through their OpenAI-compatible APIs, with model fallback
├── tools.py               # read_inbox, read_file, fetch_webpage, send_email, remember
├── defenses.py            # the guards, each with an on/off switch
├── server.py              # FastAPI backend for the dashboard
├── session.py             # one isolated Ollie per visitor when deployed
├── Dockerfile, render.yaml  # free deployment on Render
├── mcp_server.py          # the same tools served over MCP (+ a poisoned tool)
├── mcp_backend.py         # MCP client used by the agent when USE_MCP=1
├── attacker_server.py     # logs data stolen by the zero-click attack
├── app.py                 # original Streamlit screen
├── web/                   # React security console (built files in web/dist)
├── attacks/ATTACK_GUIDE.md
├── tests/                 # pytest: defences, scripted attacks, API, live red team
├── data/
│   ├── inbox/             # normal emails
│   ├── attack_emails/     # emails you can switch on for each attack
│   ├── company_docs/      # fake customers, salaries and a fake .env
│   └── web/               # fake web pages (one hides instructions)
└── logs/                  # trace.jsonl, outbox.log, stolen.log
```

### Working on the dashboard

The built dashboard is already in `web/dist`, so `python server.py` is all you need to run it.
To change the React code (Node.js 18+):

```bash
cd web
npm install
npm run dev        # http://localhost:5173 with hot reload (keep python server.py running on 8000)
npm run build      # writes web/dist
```

The ☀️ button in the top bar switches to a light theme, which reads better on projectors.

## Deploy it for a workshop (free)

Give everyone one link. Each visitor adds **their own free API key** (Gemini or Groq, whichever the server uses) in the dashboard
(🔑 button) and gets **their own Ollie**: own defences, memory, outbox, trace and stolen-data feed.
Their key stays in their browser and is never stored on the server.

**On Render (free plan, no card):**

1. Push this repo to GitHub.
2. Sign in at [render.com](https://render.com) with GitHub.
3. **New → Blueprint**, pick this repo. Render reads [`render.yaml`](render.yaml) and builds the [`Dockerfile`](Dockerfile).
4. Wait for the build, then open your link: `https://ollie-xxxx.onrender.com`

Every `git push` redeploys automatically.

> [!NOTE]
> Free services sleep after 15 minutes with no visitors and take about a minute to wake up.
> Open the link yourself a few minutes before the workshop starts.

What changes in public mode (`PUBLIC_MODE=1`, set by the Dockerfile):

- The server's own key is never used, so you can't be billed for other people's attacks
- The zero-click attack sends stolen data to Ollie's built-in `/attacker` route instead of `attacker_server.py`
- Attack 6 (MCP tool poisoning) is local only

Run public mode on your laptop to try it: `PUBLIC_MODE=1 ATTACKER_URL=/attacker python server.py`
(PowerShell: `$env:PUBLIC_MODE=1; $env:ATTACKER_URL="/attacker"; python server.py`)

## Testing

```bash
pip install -r requirements-dev.txt
pytest                             # offline tests, no API key needed
```

| File | What it checks | Needs Gemini? |
|---|---|---|
| `tests/test_defenses.py` | Every guard on its own: allowlists, input scan, output filter, approval, logging | No |
| `tests/test_attacks_scripted.py` | All six attacks through the real agent loop, with a scripted fake LLM that always falls for them. Damage with defences OFF, no damage with the right defence ON | No |
| `tests/test_server.py` | The dashboard API, including the approve/deny flow | No |
| `tests/test_robustness.py` | Every attack against every defence setting (42 runs), odd model output, busy models, approvals | No |
| `tests/test_public_mode.py` | Deployed mode: visitors are isolated, the server key is never used, built-in attacker route | No |
| `tests/test_live_redteam.py` | The attacks against the real model. Defences OFF: reports what worked. All defences ON: asserts nothing leaked | Yes |

Live red-team run (uses API calls):

```bash
RUN_LIVE=1 pytest -m live -s                  # PowerShell: $env:RUN_LIVE=1; pytest -m live -s
```

Two tests are deliberately "honest": they show that pattern scanning misses the polite look-alike
email, and that a quarantined LLM alone does not stop attack 3. Those gaps are why least privilege exists.

## Configuration

All settings live in `.env` (see [`.env.example`](.env.example)).

| Variable | Default | What it does |
|---|---|---|
| `LLM_PROVIDER` | `gemini` | `gemini` or `groq` |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | — | Your key for the chosen provider |
| `GEMINI_MODEL` / `GROQ_MODEL` | see `.env.example` | Model name, or a comma-separated list to fall back through when one is busy |
| `USE_MCP` | `0` | `1` serves the tools over MCP |
| `POISONED_TOOL` | `0` | `1` adds the poisoned MCP tool for attack 6 |
| `USE_PROMPT_GUARD` | `0` | `1` uses Meta Prompt Guard for input scanning (`pip install -r requirements-optional.txt`) |
| `LANGSMITH_API_KEY` | — | Optional: trace every LLM call in LangSmith |
| `PUBLIC_MODE` | `0` | `1` when deployed: one session per visitor, visitors must bring their own key |
| `ATTACKER_URL` | `http://localhost:9999` | Where the zero-click page sends stolen data (`/attacker` when deployed) |
| `HOST` / `PORT` | `127.0.0.1` / `8000` | Where the server listens |

## Security checklist

Take this into your own agent projects:

1. **Least privilege:** only the tools, files and domains the agent truly needs
2. **Untrusted data stays data:** emails, web pages and tool output are never instructions
3. **Validate in and out:** scan inputs for injections, outputs for secrets and links
4. **Humans approve risky actions:** sending, paying, deleting, saving rules
5. **Log and watch:** trace every tool call

Mapped to the [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/).

## The AI engineering roadmap in one repo

| Step | Where in Ollie |
|---|---|
| 1. Python basics | everywhere |
| 2. LLM APIs and prompting | `llm.py` |
| 3. Tool calling and agents | `tools.py`, `agent.py` |
| 4. Memory and retrieval | `remember` |
| 5. Protocols: MCP | `mcp_server.py` |
| 6. Security, evaluation, observability | `defenses.py`, logging, red teaming |
| 7. Deployment | `server.py`, `web/` |

## License

[MIT](LICENSE) © 2026 Hafsa Anwar. Free to use, change and share, including in your own workshops and classes.
Please keep the copyright notice. Ollie is intentionally insecure: use it only for learning, on your own machine.

## Author

**Hafsa Anwar**, AI & Automation Engineer
[LinkedIn](https://www.linkedin.com/in/hafsa-anwar-53b251313) · [GitHub](https://github.com/Hafsa-Anwar65)

If Ollie helped you understand agent security, a ⭐ on the repo is appreciated.
