"""Week 5: Temporary Share Link, daily limits and usage numbers (local folder and in-memory counting)"""

import time

import pytest
from fastapi.testclient import TestClient

from app import store
from app.main import app

client = TestClient(app)


def share(data=b"hello class", name="notes.txt", **fields):
    return client.post("/share", files={"file": (name, data, "text/plain")}, data=fields)


def test_share_link_works_until_it_expires():
    made = share(expiry="1h").json()
    assert len(made["id"]) >= 16 and made["name"] == "notes.txt" and made["size"] == 11
    assert 3500 < made["expires"] - time.time() <= 3600

    info = client.get(f"/share/{made['id']}").json()
    assert info == {key: made[key] for key in ("name", "type", "size", "expires", "once")}
    for _ in range(2):  # an ordinary link can be used again
        file = client.get(f"/share/{made['id']}/file")
        assert file.status_code == 200 and file.content == b"hello class"
        assert "attachment" in file.headers["content-disposition"] and file.headers["cache-control"] == "no-store"

    # an hour later the link is gone, and so is the file
    stored = store.shares.info(made["id"])
    store.shares.save(made["id"], {**stored, "expires": int(time.time()) - 1})
    assert client.get(f"/share/{made['id']}").status_code == 410
    assert store.shares.data(made["id"]) is None


def test_one_download_link():
    made = share(expiry="1d", once="true").json()
    assert made["once"] is True
    assert client.get(f"/share/{made['id']}/file").content == b"hello class"
    gone = client.get(f"/share/{made['id']}/file")
    assert gone.status_code in (404, 410) and "stopped working" in gone.json()["detail"]


def test_unicode_name_and_odd_names():
    made = share(name="../../ہدایات final.txt").json()
    assert made["name"] == "ہدایات final.txt"
    header = client.get(f"/share/{made['id']}/file").headers["content-disposition"]
    assert "filename*=UTF-8''" in header and "/" not in header.split("''")[1]


@pytest.mark.parametrize("key", ["nothing-here-at-all", "../../etc", "a" * 40])
def test_wrong_links(key):
    response = client.get(f"/share/{key}")
    assert response.status_code == 404 and response.json()["detail"]


def test_share_limits():
    assert share(expiry="1y").status_code == 422
    assert share(data=b"").status_code == 422
    assert share(data=b"x" * (10 * 1024 * 1024 + 1)).status_code == 413


def test_sweep_removes_expired_files():
    made = share().json()
    store.shares.save(made["id"], {**store.shares.info(made["id"]), "expires": 0})
    assert store.sweep() >= 1 and store.shares.info(made["id"]) is None


def test_daily_limit(monkeypatch):
    monkeypatch.setattr(store, "DAILY_JOBS", 2)
    monkeypatch.setattr(store, "counter", store.MemoryCounter())
    headers = {"x-forwarded-for": "203.0.113.9"}  # ignored unless the server is behind a proxy
    assert client.get("/health").json()["jobs_left"] == 2
    assert share().status_code == 200
    # a failed job is not counted
    assert share(data=b"").status_code == 422
    assert client.get("/health").json()["jobs_left"] == 1
    assert share().status_code == 200
    refused = client.post("/share", files={"file": ("a.txt", b"a")}, headers=headers)
    assert refused.status_code == 429 and "midnight" in refused.json()["detail"]
    # looking at a link is never counted
    assert client.get("/health").json()["jobs_left"] == 0


def test_proxy_address(monkeypatch):
    monkeypatch.setattr(store, "DAILY_JOBS", 1)
    monkeypatch.setattr(store, "counter", store.MemoryCounter())
    monkeypatch.setenv("TOOLBOX_BEHIND_PROXY", "1")
    # the proxy adds the real address last; a made-up first one changes nothing
    one = client.post("/share", files={"file": ("a.txt", b"a")}, headers={"x-forwarded-for": "fake, 198.51.100.1"})
    two = client.post("/share", files={"file": ("a.txt", b"a")}, headers={"x-forwarded-for": "other-fake, 198.51.100.1"})
    three = client.post("/share", files={"file": ("a.txt", b"a")}, headers={"x-forwarded-for": "198.51.100.2"})
    assert (one.status_code, two.status_code, three.status_code) == (200, 429, 200)


def test_usage_numbers(monkeypatch):
    monkeypatch.setattr(store, "counter", store.MemoryCounter())
    share()
    share()
    numbers = client.get("/usage").json()
    assert numbers["day"] == store.today() and numbers["tools"]["share"] == 2 and numbers["jobs"] == 2
    # nothing personal is kept
    assert all(not key.startswith("jobs") for key in numbers["tools"])


def test_visitor_codes_hide_the_address():
    code = store.visitor("198.51.100.7")
    assert code == store.visitor("198.51.100.7") and "198" not in code and code != store.visitor("198.51.100.8")


def test_upstash_requests(monkeypatch):
    """Upstash's REST pipeline: INCR then EXPIRE, with the token; no real account is used"""
    sent = []

    def fake(request, timeout=10):
        import json

        sent.append((request.full_url, request.headers.get("Authorization"), json.loads(request.data)))
        commands = json.loads(request.data)
        return 200, json.dumps([{"result": 3 if c[0] == "INCR" else 1} for c in commands]).encode()

    monkeypatch.setattr(store, "_call", fake)
    upstash = store.UpstashCounter("https://example.upstash.io/", "token-123")
    assert upstash.add("jobs:x", 60) == 3
    url, auth, commands = sent[0]
    assert url == "https://example.upstash.io/pipeline" and auth == "Bearer token-123"
    assert commands == [["INCR", "jobs:x"], ["EXPIRE", "jobs:x", "60", "NX"]]


def test_supabase_requests(monkeypatch):
    """Supabase Storage: the file and its details go to a private bucket; no real account is used"""
    sent, saved = [], {}

    def fake(request, timeout=10):
        sent.append((request.get_method(), request.full_url))
        name = request.full_url.rsplit("/", 1)[1]
        if request.get_method() == "POST":
            saved[name] = request.data
            return 200, b"{}"
        return (200, saved[name]) if name in saved else (400, b"{}")

    monkeypatch.setattr(store, "_call", fake)
    monkeypatch.setattr(store, "shares", store.SupabaseShares("https://abc.supabase.co", "service-key", "shares"))
    made = store.create_share(b"pdf bytes", "cv.pdf", "application/pdf", "7d", False)
    assert sent[0] == ("POST", f"https://abc.supabase.co/storage/v1/object/shares/{made['id']}.bin")
    data, info = store.share_download(made["id"])
    assert data == b"pdf bytes" and info["downloads"] == 1
