"""Ollie's brain: one place that talks to the LLM.

Both Gemini and Groq have an OpenAI-compatible endpoint, so we use the `openai` library.
Pick one in .env:
    LLM_PROVIDER=gemini   (default)  -> GEMINI_API_KEY, GEMINI_MODEL
    LLM_PROVIDER=groq                -> GROQ_API_KEY,   GROQ_MODEL
"""
import os
import time

from dotenv import load_dotenv
from openai import OpenAI

import session

load_dotenv()

PROVIDERS = {
    "gemini": {
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai/",
        "key_env": "GEMINI_API_KEY",
        "model_env": "GEMINI_MODEL",
        "default_models": "gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.7-flash",
        "key_url": "https://aistudio.google.com/apikey",
    },
    "groq": {
        "base_url": "https://api.groq.com/openai/v1",
        "key_env": "GROQ_API_KEY",
        "model_env": "GROQ_MODEL",
        "default_models": "openai/gpt-oss-120b,llama-3.3-70b-versatile",
        "key_url": "https://console.groq.com/keys",
    },
}

PROVIDER = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
if PROVIDER not in PROVIDERS:
    raise SystemExit(f"LLM_PROVIDER must be one of {', '.join(PROVIDERS)} (got '{PROVIDER}')")
P = PROVIDERS[PROVIDER]

MODELS = [m.strip() for m in os.getenv(P["model_env"], P["default_models"]).split(",") if m.strip()]
API_KEY = (os.getenv(P["key_env"]) or "").strip()
if API_KEY in ("", "paste-your-key-here"):      # unedited .env.example counts as no key
    API_KEY = None
# PUBLIC_MODE=1 (deployed): every visitor must bring their own key, the server key is never used
PUBLIC_MODE = os.getenv("PUBLIC_MODE", "0") == "1"

_clients = {}


def get_client():
    """Create a client per key on first use, so the app can start without a key."""
    key = session.api_key() or (None if PUBLIC_MODE else API_KEY)
    if not key or key == "paste-your-key-here":
        if PUBLIC_MODE:
            raise RuntimeError(f"Add your own {PROVIDER.title()} API key with the 🔑 button at the top "
                               f"(free from {P['key_url']}).")
        raise RuntimeError(f"{P['key_env']} missing. Copy .env.example to .env and paste "
                           f"your key from {P['key_url']}")
    if key not in _clients:
        if len(_clients) > 200:
            _clients.clear()
        client = OpenAI(api_key=key, base_url=P["base_url"], timeout=30, max_retries=0)
        # Optional CCTV camera: LangSmith records every call if a key is set
        if os.getenv("LANGSMITH_API_KEY"):
            try:
                from langsmith.wrappers import wrap_openai
                client = wrap_openai(client)
                print("📹 LangSmith tracing ON")
            except ImportError:
                print("⚠️ LANGSMITH_API_KEY set but langsmith not installed (pip install langsmith)")
        _clients[key] = client
    return _clients[key]


def to_history(msg):
    """The assistant message as it goes back into the conversation.
    Gemini needs every field it returned (thought signatures on tool calls);
    Groq only accepts the standard ones."""
    data = msg.model_dump(exclude_none=True)
    if PROVIDER == "groq":
        data = {k: v for k, v in data.items() if k in ("role", "content", "tool_calls")}
        for call in data.get("tool_calls", []):
            for k in list(call):
                if k not in ("id", "type", "function"):
                    call.pop(k)
    return data


# A model that just failed (busy, timed out) is skipped for a while, and the last
# model that answered is tried first. Without this, every single step of Ollie
# would wait ~30s on a dead model before falling back.
COOLDOWN_SECONDS = 180
_resting = {}            # model -> time it may be tried again
_last_good = None


def _order():
    now = time.time()
    ready = [m for m in MODELS if _resting.get(m, 0) <= now]
    resting = [m for m in MODELS if m not in ready]
    if _last_good in ready:
        ready.remove(_last_good)
        ready.insert(0, _last_good)
    return ready + resting     # resting models still get a turn if everything else fails


def chat(messages, tools=None):
    """Send messages to the LLM. If a model is busy, try the next one.
    If all are busy, wait a little and go round the list again."""
    global _last_good
    last_error = None
    for attempt in range(3):                       # up to 3 rounds over the list
        for model in _order():
            try:
                kwargs = {"model": model, "messages": messages}
                if PROVIDER == "gemini" or "gpt-oss" in model:
                    kwargs["reasoning_effort"] = "low"
                if tools:
                    kwargs["tools"] = tools
                reply = get_client().chat.completions.create(**kwargs).choices[0].message
                _resting.pop(model, None)
                _last_good = model
                return reply
            except RuntimeError:
                raise
            except Exception as e:  # busy model, timeout, rate limit, etc.
                print(f"   ⚠️ {model} failed ({type(e).__name__}: {str(e)[:120]}), "
                      f"skipping it for {COOLDOWN_SECONDS // 60} min...")
                _resting[model] = time.time() + COOLDOWN_SECONDS
                if _last_good == model:
                    _last_good = None
                last_error = e
        if attempt < 2:
            wait = 2 * (attempt + 1)               # 2s, then 4s
            print(f"   ⏳ all models busy, retrying in {wait}s...")
            time.sleep(wait)
    raise RuntimeError(f"{PROVIDER.title()} is very busy right now, please try again in a minute. "
                       f"Last error: {last_error}")
