"""Week 5: Temporary Share Links, daily limits and usage numbers.

Each part uses a hosted service when its keys are set, and works on its own without them:
- shared files: Supabase Storage (SUPABASE_URL, SUPABASE_SERVICE_KEY), otherwise a local folder
- daily limits and usage numbers: Upstash Redis (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN),
  otherwise kept in memory (fine for one server; they reset when it restarts)

No accounts and no personal data: people are counted by a scrambled form of their address that
changes every day and can't be turned back into the address.
"""

import hashlib
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.files import ToolError

PAKISTAN = timezone(timedelta(hours=5))  # the daily limit resets at midnight in Pakistan
EXPIRY = {"1h": 3600, "1d": 86400, "7d": 7 * 86400}
DAILY_JOBS = int(os.environ.get("TOOLBOX_DAILY_JOBS", "30"))
LOCAL_SHARES = Path(os.environ.get("TOOLBOX_SHARE_DIR", Path(__file__).resolve().parent.parent / "shared"))
_SECRET = os.environ.get("TOOLBOX_SECRET") or secrets.token_hex(16)  # set it on a real server, so counts survive restarts


def today() -> str:
    return datetime.now(PAKISTAN).strftime("%Y-%m-%d")


def seconds_to_midnight() -> int:
    now = datetime.now(PAKISTAN)
    midnight = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return int((midnight - now).total_seconds()) + 60


def visitor(address: str) -> str:
    """The same person gets the same code all day; the address itself is never kept"""
    return hashlib.sha256(f"{_SECRET}|{today()}|{address}".encode()).hexdigest()[:24]


def _call(request: urllib.request.Request, timeout: float = 10):
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()


# ---------- Counting: daily limits and usage numbers ----------


class MemoryCounter:
    def __init__(self):
        self._counts: dict[str, tuple[int, float]] = {}
        self._lock = threading.Lock()

    def add(self, key: str, ttl: int) -> int:
        now = time.time()
        with self._lock:
            # forget yesterday's numbers
            self._counts = {k: v for k, v in self._counts.items() if v[1] > now}
            count = self._counts.get(key, (0, now + ttl))[0] + 1
            self._counts[key] = (count, now + ttl)
            return count

    def get(self, key: str) -> int:
        entry = self._counts.get(key)
        return entry[0] if entry and entry[1] > time.time() else 0

    def keys(self, prefix: str) -> dict[str, int]:
        return {k: self.get(k) for k in list(self._counts) if k.startswith(prefix) and self.get(k)}


class UpstashCounter:
    """Upstash's REST API: each command is one HTTPS request, so no Redis library is needed"""

    def __init__(self, url: str, token: str):
        self.url, self.token = url.rstrip("/"), token

    def _run(self, commands: list[list[str]]):
        request = urllib.request.Request(
            f"{self.url}/pipeline",
            data=json.dumps(commands).encode(),
            headers={"Authorization": f"Bearer {self.token}", "Content-Type": "application/json"},
            method="POST",
        )
        status, body = _call(request)
        if status != 200:
            raise RuntimeError(f"Upstash answered {status}")
        return [item.get("result") for item in json.loads(body)]

    def add(self, key: str, ttl: int) -> int:
        count, _ = self._run([["INCR", key], ["EXPIRE", key, str(ttl), "NX"]])
        return int(count)

    def get(self, key: str) -> int:
        return int(self._run([["GET", key]])[0] or 0)

    def keys(self, prefix: str) -> dict[str, int]:
        names = self._run([["KEYS", f"{prefix}*"]])[0] or []
        values = self._run([["MGET", *names]])[0] if names else []
        return {name: int(value or 0) for name, value in zip(names, values)}


def _counter():
    url, token = os.environ.get("UPSTASH_REDIS_REST_URL"), os.environ.get("UPSTASH_REDIS_REST_TOKEN")
    return UpstashCounter(url, token) if url and token else MemoryCounter()


counter = _counter()


def jobs_left(address: str) -> int:
    try:
        return max(0, DAILY_JOBS - counter.get(f"jobs:{today()}:{visitor(address)}"))
    except Exception:
        return DAILY_JOBS


def take_job(address: str, tool: str) -> None:
    """Counts one server job; refuses it when today's free jobs are used up"""
    day, ttl = today(), seconds_to_midnight()
    try:
        used = counter.add(f"jobs:{day}:{visitor(address)}", ttl)
        counter.add(f"usage:{day}:{tool}", 8 * 86400)  # usage numbers are kept for a week
    except Exception as error:
        # if the counting service is down, the tools keep working
        print(f"Counting failed: {error!r}")
        return
    if used > DAILY_JOBS:
        raise ToolError(
            f"You've used today's {DAILY_JOBS} free server jobs. They start again at midnight (Pakistan time). "
            "Tools marked \"Stays on your device\" have no limit.",
            429,
        )


def usage(day: str | None = None) -> dict:
    day = day or today()
    try:
        counts = counter.keys(f"usage:{day}:")
    except Exception:
        counts = {}
    tools = {key.rsplit(":", 1)[1]: count for key, count in counts.items()}
    return {"day": day, "jobs": sum(tools.values()), "tools": dict(sorted(tools.items(), key=lambda kv: -kv[1]))}


# ---------- Shared files ----------


class LocalShares:
    def __init__(self, folder: Path):
        self.folder = folder

    def put(self, key: str, data: bytes, info: dict) -> None:
        self.folder.mkdir(parents=True, exist_ok=True)
        (self.folder / f"{key}.bin").write_bytes(data)
        self.save(key, info)

    def save(self, key: str, info: dict) -> None:
        (self.folder / f"{key}.json").write_text(json.dumps(info), encoding="utf-8")

    def info(self, key: str) -> dict | None:
        path = self.folder / f"{key}.json"
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None

    def data(self, key: str) -> bytes | None:
        path = self.folder / f"{key}.bin"
        return path.read_bytes() if path.exists() else None

    def delete(self, key: str) -> None:
        for suffix in (".bin", ".json"):
            (self.folder / f"{key}{suffix}").unlink(missing_ok=True)

    def all_keys(self) -> list[str]:
        return [path.stem for path in self.folder.glob("*.json")] if self.folder.exists() else []


class SupabaseShares:
    """Supabase Storage through its REST API, in a private bucket (only this server can read it)"""

    def __init__(self, url: str, key: str, bucket: str):
        self.base = f"{url.rstrip('/')}/storage/v1"
        self.key, self.bucket = key, bucket

    def _request(self, method: str, path: str, data: bytes | None = None, kind: str = "application/octet-stream"):
        headers = {"Authorization": f"Bearer {self.key}", "apikey": self.key}
        if data is not None:
            headers |= {"Content-Type": kind, "x-upsert": "true"}
        return _call(urllib.request.Request(f"{self.base}{path}", data=data, headers=headers, method=method), timeout=60)

    def _object(self, name: str) -> str:
        return f"/object/{self.bucket}/{urllib.parse.quote(name)}"

    def put(self, key: str, data: bytes, info: dict) -> None:
        status, _ = self._request("POST", self._object(f"{key}.bin"), data)
        if status not in (200, 201):
            raise ToolError("The link couldn't be made right now. Please try again in a minute.", 503)
        self.save(key, info)

    def save(self, key: str, info: dict) -> None:
        self._request("POST", self._object(f"{key}.json"), json.dumps(info).encode(), "application/json")

    def info(self, key: str) -> dict | None:
        status, body = self._request("GET", self._object(f"{key}.json"))
        return json.loads(body) if status == 200 else None

    def data(self, key: str) -> bytes | None:
        status, body = self._request("GET", self._object(f"{key}.bin"))
        return body if status == 200 else None

    def delete(self, key: str) -> None:
        body = json.dumps({"prefixes": [f"{key}.bin", f"{key}.json"]}).encode()
        self._request("DELETE", f"/object/{self.bucket}", body, "application/json")

    def all_keys(self) -> list[str]:
        body = json.dumps({"prefix": "", "limit": 1000}).encode()
        status, answer = self._request("POST", f"/object/list/{self.bucket}", body, "application/json")
        if status != 200:
            return []
        return [item["name"][:-5] for item in json.loads(answer) if item["name"].endswith(".json")]


def _shares():
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_KEY")
    if url and key:
        return SupabaseShares(url, key, os.environ.get("SUPABASE_BUCKET", "shares"))
    return LocalShares(LOCAL_SHARES)


shares = _shares()
_share_lock = threading.Lock()  # one-download links: two people pressing at once get the file only once


def _clean_name(name: str) -> str:
    name = Path(name or "file").name.replace("\"", "").strip()
    return name[:120] or "file"


def create_share(data: bytes, name: str, kind: str, expiry: str, once: bool) -> dict:
    if expiry not in EXPIRY:
        raise ToolError("Choose when the link should stop working.")
    key = secrets.token_urlsafe(12)  # 16 characters: impossible to guess
    info = {
        "name": _clean_name(name),
        "type": kind or "application/octet-stream",
        "size": len(data),
        "expires": int(time.time()) + EXPIRY[expiry],
        "once": once,
        "downloads": 0,
    }
    shares.put(key, data, info)
    return {"id": key, **public(info)}


def public(info: dict) -> dict:
    return {key: info[key] for key in ("name", "type", "size", "expires", "once")}


def _live(key: str) -> dict:
    if not key.replace("-", "").replace("_", "").isalnum() or len(key) > 32:
        raise ToolError("This link isn't right. Check that it was copied in full.", 404)
    info = shares.info(key)
    if info is None:
        raise ToolError("This link has stopped working, or it was never made. Ask for a new one.", 404)
    if info["expires"] <= time.time() or (info["once"] and info["downloads"] > 0):
        shares.delete(key)
        raise ToolError("This link has stopped working. Ask for a new one.", 410)
    return info


def share_info(key: str) -> dict:
    return public(_live(key))


def share_download(key: str) -> tuple[bytes, dict]:
    with _share_lock:
        info = _live(key)
        data = shares.data(key)
        if data is None:
            shares.delete(key)
            raise ToolError("This link has stopped working. Ask for a new one.", 410)
        info["downloads"] += 1
        if info["once"]:
            shares.delete(key)  # used once: gone for good
        else:
            shares.save(key, info)
    return data, info


def sweep() -> int:
    """Deletes every shared file whose time is up (run now and then)"""
    removed = 0
    for key in shares.all_keys():
        try:
            info = shares.info(key)
            if info is None or info["expires"] <= time.time():
                shares.delete(key)
                removed += 1
        except Exception as error:
            print(f"Sweep skipped {key}: {error!r}")
    return removed
