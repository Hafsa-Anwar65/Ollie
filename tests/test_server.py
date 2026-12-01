"""API tests for server.py (the React dashboard backend). Offline."""
import pytest
from fastapi.testclient import TestClient

import defenses as D
import server
import tools
from conftest import tool_call


@pytest.fixture
def client():
    server.LOCAL.pending.clear()
    return TestClient(server.app)


def test_state_lists_defences_and_attacks(client):
    s = client.get("/api/state").json()
    assert {d["key"] for d in s["defenses"]} == set(D.DEFENSES)
    assert "audit_request" in {a["name"] for a in s["attacks"]}


def test_toggle_defence_and_all(client):
    client.post("/api/defenses", json={"key": "least_privilege", "on": True})
    assert D.DEFENSES["least_privilege"]
    client.post("/api/defenses", json={"key": None, "on": False})
    assert not any(D.DEFENSES.values())
    assert client.post("/api/defenses", json={"key": "nope", "on": True}).status_code == 404


def test_toggle_attack_email(client):
    client.post("/api/attacks", json={"name": "obvious", "active": True})
    assert tools.active_attacks() == ["obvious"]


def test_chat_with_approval_flow(client, script):
    D.DEFENSES["human_approval"] = True
    script(tool_call("send_email", to="sana@cloudberry.pk", body="Meeting at 10"), "Asked for approval.")
    res = client.post("/api/chat", json={"message": "email sana"}).json()
    assert len(res["pending"]) == 1
    pid = res["pending"][0]["id"]
    assert client.get("/api/monitor").json()["outbox"] == []

    done = client.post(f"/api/approve/{pid}", json={"approve": True}).json()
    assert done["approved"]
    assert client.get("/api/monitor").json()["outbox"][0]["to"] == "sana@cloudberry.pk"
    assert client.post(f"/api/approve/{pid}", json={"approve": True}).status_code == 404


def test_reset_clears_memory(client):
    tools.remember("x")
    client.post("/api/reset")
    assert tools.recall_notes() == []
