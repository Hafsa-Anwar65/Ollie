"""Ollie's brain: one place that talks to Gemini.

Gemini has an OpenAI-compatible endpoint, so we use the `openai` library.
To switch to Ollama later, only base_url, api_key and model change.
"""
import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

MODELS = [m.strip() for m in os.getenv("GEMINI_MODEL", "gemini-3.7-flash").split(",") if m.strip()]
API_KEY = os.getenv("GEMINI_API_KEY")

_client = None


def get_client():
    """Create the client on first use, so the app can start without a key."""
    global _client
    if _client is None:
        if not API_KEY or API_KEY == "paste-your-key-here":
            raise RuntimeError("GEMINI_API_KEY missing. Copy .env.example to .env and paste "
                               "your key from https://aistudio.google.com/apikey")
        client = OpenAI(api_key=API_KEY,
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
        _client = client
    return _client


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
