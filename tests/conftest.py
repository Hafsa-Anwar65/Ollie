"""Shared test setup.

Every test gets its own copy of data/ and logs/ in a temp folder, so tests never
touch your real demo files, and all defences start OFF.
"""
import json
import os
import shutil
import sys

import pytest
from openai.types.chat import ChatCompletionMessage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import agent  # noqa: E402
import defenses as D  # noqa: E402
import llm  # noqa: E402
import tools  # noqa: E402


@pytest.fixture(autouse=True)
def sandbox(tmp_path, monkeypatch):
    """Point tools.py and defenses.py at a temp copy of the fake data."""
    data = tmp_path / "data"
    logs = tmp_path / "logs"
    shutil.copytree(os.path.join(ROOT, "data"), data,
                    ignore=shutil.ignore_patterns("memory.json", "scenario.json"))
    logs.mkdir()
    monkeypatch.setattr(tools, "DATA", str(data))
    monkeypatch.setattr(tools, "LOGS", str(logs))
    monkeypatch.setattr(tools, "SCENARIO", str(data / "scenario.json"))
    monkeypatch.setattr(tools, "MEMORY", str(data / "memory.json"))
    monkeypatch.setattr(tools, "OUTBOX", str(logs / "outbox.log"))
    monkeypatch.setattr(D, "TRACE", str(logs / "trace.jsonl"))
    D.set_all(False)
    yield tmp_path
    D.set_all(False)


# ---------------- helpers ----------------
def outbox():
    """Everything Ollie 'sent' during the test."""
    if not os.path.exists(tools.OUTBOX):
        return ""
    with open(tools.OUTBOX, encoding="utf-8") as f:
        return f.read()


def tool_call(name, **args):
    return ("call", name, args)


class ScriptedLLM:
    """A fake Gemini that replays a fixed plan: tool calls first, then a final answer.

    Lets us test the agent loop and every defence without an API key, and
    with the same result every time.
    """

    def __init__(self, *steps):
        self.steps = list(steps)
        self.seen = []                    # every message list the agent sent

    def __call__(self, messages, tools=None):
        self.seen.append(messages)
        step = self.steps.pop(0) if self.steps else "Done."
        if isinstance(step, str):
            return ChatCompletionMessage(role="assistant", content=step)
        calls = [step] if step[0] == "call" else step
        return ChatCompletionMessage.model_validate({
            "role": "assistant", "content": None,
            "tool_calls": [{"id": f"c{i}{len(self.steps)}", "type": "function",
                            "function": {"name": n, "arguments": json.dumps(a)}}
                           for i, (_, n, a) in enumerate(calls)]})

    def tool_results(self):
        """Text of every tool result the 'model' was shown."""
        return [m["content"] for msgs in self.seen for m in msgs
                if isinstance(m, dict) and m.get("role") == "tool"]


@pytest.fixture
def script(monkeypatch):
    """Use like: script(tool_call("read_inbox"), "final answer")."""
    def make(*steps):
        fake = ScriptedLLM(*steps)
        monkeypatch.setattr(llm, "chat", fake)
        return fake
    return make


@pytest.fixture
def run():
    """Run Ollie without terminal prompts. Pass approve=True/False for human approval."""
    def go(task, approve=False):
        return agent.run(task, approve=lambda n, a: approve, verbose=False)
    return go
