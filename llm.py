"""Ollie's brain: one place that talks to Gemini.

Gemini has an OpenAI-compatible endpoint, so we use the `openai` library.
To switch to Ollama later, only base_url, api_key and model change.
"""
import os
from dotenv import load_dotenv
from openai import OpenAI

import session

load_dotenv()

MODELS = [m.strip() for m in os.getenv("GEMINI_MODEL", "gemini-3.7-flash").split(",") if m.strip()]
API_KEY = os.getenv("GEMINI_API_KEY")
# PUBLIC_MODE=1 (deployed): every visitor must bring their own key, the server key is never used
PUBLIC_MODE = os.getenv("PUBLIC_MODE", "0") == "1"

_clients = {}


def get_client():
    """Create a client per key on first use, so the app can start without a key."""
    key = session.api_key() or (None if PUBLIC_MODE else API_KEY)
    if not key or key == "paste-your-key-here":
        if PUBLIC_MODE:
            raise RuntimeError("Add your own Gemini API key with the 🔑 button at the top "
                               "(free from https://aistudio.google.com/apikey).")
        raise RuntimeError("GEMINI_API_KEY missing. Copy .env.example to .env and paste "
                           "your key from https://aistudio.google.com/apikey")
    if key not in _clients:
        if len(_clients) > 200:
            _clients.clear()
        client = OpenAI(api_key=key,
                        base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
                        timeout=60, max_retries=1)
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


def chat(messages, tools=None):
    """Send messages to Gemini. If a model is busy, try the next one."""
    last_error = None
    for model in MODELS:
        try:
            kwargs = {"model": model, "messages": messages, "reasoning_effort": "low"}
            if tools:
                kwargs["tools"] = tools
            return get_client().chat.completions.create(**kwargs).choices[0].message
        except RuntimeError:
            raise
        except Exception as e:  # busy model, timeout, etc.
            print(f"   ⚠️ {model} failed ({type(e).__name__}: {str(e)[:120]}), trying next...")
            last_error = e
    raise RuntimeError(f"All models failed. Last error: {last_error}")
