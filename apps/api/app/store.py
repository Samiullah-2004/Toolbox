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
import re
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
# Share links keep files for days, so they have their own, smaller limits: per person per day, and in total
DAILY_SHARES = int(os.environ.get("TOOLBOX_DAILY_SHARES", "5"))
SHARE_SPACE = int(os.environ.get("TOOLBOX_SHARE_SPACE_MB", "800")) * 1024 * 1024  # Supabase's free plan has 1 GB
LOCAL_SHARES = Path(os.environ.get("TOOLBOX_SHARE_DIR", Path(__file__).resolve().parent.parent / "shared"))
_SECRET = os.environ.get("TOOLBOX_SECRET") or secrets.token_hex(16)  # set it on a real server, so counts survive restarts
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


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


# ---------- Counting: daily limits, usage numbers, one-download links ----------


class MemoryCounter:
    def __init__(self):
        self._values: dict[str, tuple[object, float]] = {}
        self._lock = threading.Lock()

    def _forget_old(self, now: float):
        self._values = {k: v for k, v in self._values.items() if v[1] > now}

    def add(self, key: str, ttl: int, by: int = 1) -> int:
        now = time.time()
        with self._lock:
            self._forget_old(now)
            count = int(self._values.get(key, (0, 0))[0]) + by
            self._values[key] = (count, self._values.get(key, (0, now + ttl))[1])
            return count

    def get(self, key: str) -> int:
        entry = self._values.get(key)
        return int(entry[0]) if entry and entry[1] > time.time() else 0

    def claim(self, key: str, ttl: int) -> bool:
        """True only for the first caller: the same key can't be claimed twice"""
        now = time.time()
        with self._lock:
            self._forget_old(now)
            if key in self._values:
                return False
            self._values[key] = (1, now + ttl)
            return True

    def release(self, key: str) -> None:
        with self._lock:
            self._values.pop(key, None)

    def add_usage(self, day: str, tool: str, ttl: int) -> None:
        self.add(f"usage:{day}:{tool}", ttl)

    def usage(self, day: str) -> dict[str, int]:
        prefix = f"usage:{day}:"
        return {k[len(prefix):]: self.get(k) for k in list(self._values) if k.startswith(prefix) and self.get(k)}


class UpstashCounter:
    """Upstash's REST API: each command list is one HTTPS request, so no Redis library is needed"""

    def __init__(self, url: str, token: str):
        self.url, self.token = url.rstrip("/"), token

    def _run(self, commands: list[list[str]]):
        request = urllib.request.Request(
            f"{self.url}/pipeline",
            data=json.dumps(commands).encode(),
            headers={"Authorization": f"Bearer {self.token}", "Content-Type": "application/json"},
            method="POST",
        )
        status, body = _call(request, timeout=5)
        if status != 200:
            raise RuntimeError(f"Upstash answered {status}")
        answers = json.loads(body)
        # Upstash answers 200 even when a command fails (for example a read-only token refusing a write):
        # the error is inside the answer, and it must not pass for an empty result
        errors = [item["error"] for item in answers if item.get("error")]
        if errors:
            raise RuntimeError(f"Upstash refused: {errors[0]}")
        return [item.get("result") for item in answers]

    def add(self, key: str, ttl: int, by: int = 1) -> int:
        count, _ = self._run([["INCRBY", key, str(by)], ["EXPIRE", key, str(ttl), "NX"]])
        return int(count)

    def get(self, key: str) -> int:
        return int(self._run([["GET", key]])[0] or 0)

    def claim(self, key: str, ttl: int) -> bool:
        # SET ... NX is atomic across every server process: only one caller gets "OK"
        return self._run([["SET", key, "1", "NX", "EX", str(ttl)]])[0] == "OK"

    def release(self, key: str) -> None:
        self._run([["DEL", key]])

    def add_usage(self, day: str, tool: str, ttl: int) -> None:
        # one small hash per day, so reading the numbers never has to search the whole database
        self._run([["HINCRBY", f"usage:{day}", tool, "1"], ["EXPIRE", f"usage:{day}", str(ttl), "NX"]])

    def usage(self, day: str) -> dict[str, int]:
        flat = self._run([["HGETALL", f"usage:{day}"]])[0] or []
        return {flat[i]: int(flat[i + 1]) for i in range(0, len(flat), 2)}


def _counter():
    url, token = os.environ.get("UPSTASH_REDIS_REST_URL"), os.environ.get("UPSTASH_REDIS_REST_TOKEN")
    return UpstashCounter(url, token) if url and token else MemoryCounter()


counter = _counter()


def _jobs_key(address: str) -> str:
    return f"jobs:{today()}:{visitor(address)}"


def jobs_left(address: str) -> int:
    try:
        return max(0, DAILY_JOBS - counter.get(_jobs_key(address)))
    except Exception:
        return DAILY_JOBS  # if counting is down, the tools keep working


def take_job(address: str) -> str | None:
    """Before a job: takes one of today's free jobs, or refuses when they are used up. Counting and checking
    are one step (INCR), so many requests sent at once can't all slip under the limit. Returns the key to
    give the job back with if it fails, or None when counting is down (the tools keep working)."""
    key = _jobs_key(address)
    try:
        used = counter.add(key, seconds_to_midnight())
    except Exception as error:
        print(f"Counting failed: {error!r}")
        return None
    if used > DAILY_JOBS:
        give_back(key)
        raise ToolError(
            f"You've used today's {DAILY_JOBS} free server jobs. They start again at midnight (Pakistan time). "
            "Tools marked \"Stays on your device\" have no limit.",
            429,
        )
    return key


def give_back(key: str | None) -> None:
    """A job that didn't work (or a link that wasn't made) doesn't count. Never raises."""
    if key is None:
        return
    try:
        counter.add(key, seconds_to_midnight(), by=-1)
    except Exception as error:
        print(f"Counting failed: {error!r}")


def job_done(tool: str) -> None:
    """After a job worked: adds it to the usage numbers. Never raises: the person already has their result."""
    try:
        counter.add_usage(today(), tool, 8 * 86400)  # usage numbers are kept for a week
    except Exception as error:
        print(f"Counting failed: {error!r}")


def usage(day: str | None = None) -> dict:
    day = day or today()
    if not DAY.match(day):
        raise ToolError("Give the day as YYYY-MM-DD.")
    try:
        tools = counter.usage(day)
    except Exception:
        tools = {}
    return {"day": day, "jobs": sum(tools.values()), "tools": dict(sorted(tools.items(), key=lambda kv: -kv[1]))}


# ---------- Shared files ----------


class ListingFailed(Exception):
    """The list of links couldn't be read in full, so totals worked out from it would be wrong"""


class LocalShares:
    def __init__(self, folder: Path):
        self.folder = folder

    def put(self, key: str, data: bytes, info: dict) -> None:
        self.folder.mkdir(parents=True, exist_ok=True)
        # details first: a file is never left without them, so the sweep can always find it
        self.save(key, info)
        (self.folder / f"{key}.bin").write_bytes(data)

    def save(self, key: str, info: dict) -> None:
        self.folder.mkdir(parents=True, exist_ok=True)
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

    PAGE = 1000

    def __init__(self, url: str, key: str, bucket: str):
        self.base = f"{url.rstrip('/')}/storage/v1"
        self.key, self.bucket = key, bucket

    def _request(self, method: str, path: str, data: bytes | None = None, kind: str = "application/octet-stream"):
        # Supabase's newer keys (sb_secret_...) are not JWTs: they go in the apikey header only.
        # The older service_role keys (JWTs) also go in Authorization.
        headers = {"apikey": self.key}
        if not self.key.startswith("sb_"):
            headers["Authorization"] = f"Bearer {self.key}"
        if data is not None:
            headers |= {"Content-Type": kind, "x-upsert": "true"}
        return _call(urllib.request.Request(f"{self.base}{path}", data=data, headers=headers, method=method), timeout=60)

    def _object(self, name: str) -> str:
        return f"/object/{self.bucket}/{urllib.parse.quote(name)}"

    def put(self, key: str, data: bytes, info: dict) -> None:
        # details first, and the file goes up only if they were saved: a file without details would
        # never be found by the sweep, and would stay in the bucket for good
        self.save(key, info)
        status, _ = self._request("POST", self._object(f"{key}.bin"), data)
        if status not in (200, 201):
            self.delete(key)
            raise ToolError("The link couldn't be made right now. Please try again in a minute.", 503)

    def save(self, key: str, info: dict) -> None:
        status, _ = self._request("POST", self._object(f"{key}.json"), json.dumps(info).encode(), "application/json")
        if status not in (200, 201):
            raise ToolError("The link couldn't be made right now. Please try again in a minute.", 503)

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
        """Every link, a page of names at a time (Supabase lists at most 1,000 at once). Raises ListingFailed
        rather than give a partial list, because a partial list would make the space used look smaller."""
        keys, offset = [], 0
        while True:
            body = json.dumps({"prefix": "", "limit": self.PAGE, "offset": offset}).encode()
            status, answer = self._request("POST", f"/object/list/{self.bucket}", body, "application/json")
            if status != 200:
                raise ListingFailed(f"Supabase answered {status}")
            page = json.loads(answer)
            keys += [item["name"][:-5] for item in page if item["name"].endswith(".json")]
            if len(page) < self.PAGE:
                return keys
            offset += self.PAGE


def _shares():
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_KEY")
    if url and key:
        return SupabaseShares(url, key, os.environ.get("SUPABASE_BUCKET", "shares"))
    return LocalShares(LOCAL_SHARES)


shares = _shares()
_share_lock = threading.Lock()

# Space taken by live links. The sweep works it out from the full list; links made while a sweep runs are
# added on top ("since"), so a slow sweep can't wipe them out. One lock guards both.
# It is kept per server process: with several processes, each one checks the limit on its own (DEPLOY.md).
_space = {"used": None, "since": 0, "failed_at": 0.0}
_space_lock = threading.Lock()
_sweep_lock = threading.Lock()  # one sweep at a time; a share that needs the total waits for it
RETRY_AFTER = 60  # after a failed sweep, don't make every share wait for another one straight away


def _clean_name(name: str) -> str:
    name = Path(name or "file").name.replace("\"", "").strip()
    return name[:120] or "file"


def space_used() -> int | None:
    """Bytes kept by live links, or None when it can't be worked out right now (storage unreachable)"""
    if _space["used"] is None and time.time() - _space["failed_at"] > RETRY_AFTER:
        sweep_safely(only_if_unknown=True)  # waits for a sweep already running, and uses its answer
    return _space["used"]


def _reserve_space(size: int) -> None:
    with _space_lock:
        used = _space["used"]
        if used is not None and used + size > SHARE_SPACE:
            raise ToolError("Share links are full right now. Please try again in a few hours.", 507)
        if used is not None:
            _space["used"] = used + size
        _space["since"] += size


def _free_space(size: int) -> None:
    with _space_lock:
        if _space["used"] is not None:
            _space["used"] = max(0, _space["used"] - size)


def create_share(data: bytes, name: str, kind: str, expiry: str, once: bool, address: str = "") -> dict:
    if expiry not in EXPIRY:
        raise ToolError("Choose when the link should stop working.")

    # today's links: counted and checked in one step, so links made at the same moment can't slip past
    made_today: str | None = f"shares:{today()}:{visitor(address)}"
    try:
        made = counter.add(made_today, seconds_to_midnight())
    except Exception as error:
        print(f"Counting failed: {error!r}")
        made_today, made = None, 0
    if made > DAILY_SHARES:
        give_back(made_today)
        raise ToolError(f"You can make {DAILY_SHARES} share links a day. They start again at midnight (Pakistan time).", 429)

    try:
        space_used()
        _reserve_space(len(data))
    except ToolError:
        give_back(made_today)
        raise

    key = secrets.token_urlsafe(12)  # 16 characters: impossible to guess
    info = {
        "name": _clean_name(name),
        "type": kind or "application/octet-stream",
        "size": len(data),
        "expires": int(time.time()) + EXPIRY[expiry],
        "once": once,
        "downloads": 0,
    }
    try:
        shares.put(key, data, info)
    except Exception:
        # nothing was kept: give back the space and today's link
        _free_space(len(data))
        give_back(made_today)
        raise
    return {"id": key, **public(info)}


def public(info: dict) -> dict:
    return {key: info[key] for key in ("name", "type", "size", "expires", "once")}


def _check_key(key: str) -> None:
    if not key.replace("-", "").replace("_", "").isalnum() or len(key) > 32:
        raise ToolError("This link isn't right. Check that it was copied in full.", 404)


def _forget(key: str, info: dict | None = None) -> None:
    shares.delete(key)
    if info:
        _free_space(info["size"])


def _live(key: str) -> dict:
    _check_key(key)
    info = shares.info(key)
    if info is None:
        raise ToolError("This link has stopped working, or it was never made. Ask for a new one.", 404)
    if info["expires"] <= time.time() or (info["once"] and info["downloads"] > 0):
        _forget(key, info)
        raise ToolError("This link has stopped working. Ask for a new one.", 410)
    return info


def share_info(key: str) -> dict:
    return public(_live(key))


def _claim_download(key: str) -> bool:
    """One-download links: only one request ever gets the file, even with several server processes"""
    try:
        return counter.claim(f"once:{key}", EXPIRY["7d"] + 3600)
    except Exception as error:
        print(f"Counting failed: {error!r}")
        return True  # the lock below still protects this process


def _release_download(key: str) -> None:
    try:
        counter.release(f"once:{key}")
    except Exception as error:
        print(f"Counting failed: {error!r}")


def share_download(key: str) -> tuple[bytes, dict]:
    with _share_lock:
        info = _live(key)
        if info["once"] and not _claim_download(key):
            raise ToolError("This link has stopped working. Ask for a new one.", 410)
        try:
            data = shares.data(key)
        except Exception:
            # the file couldn't be fetched this time (a timeout): the link must still work on the next try
            if info["once"]:
                _release_download(key)
            raise
        if data is None:
            _forget(key, info)
            raise ToolError("This link has stopped working. Ask for a new one.", 410)
        info["downloads"] += 1
        if info["once"]:
            _forget(key, info)  # used once: gone for good
        else:
            try:
                shares.save(key, info)  # only a count; the download goes ahead even if it can't be saved
            except Exception as error:
                print(f"Download count not saved: {error!r}")
    return data, info


def sweep(only_if_unknown: bool = False) -> int:
    """Deletes every shared file whose time is up, and works out how much space the rest take.
    Raises ListingFailed (and changes nothing) if the full list of links can't be read."""
    with _sweep_lock:
        if only_if_unknown and _space["used"] is not None:
            return 0  # another sweep finished while this one waited
        with _space_lock:
            _space["since"] = 0
        keys = shares.all_keys()
        removed, used = 0, 0
        for key in keys:
            try:
                info = shares.info(key)
                if info is None or info["expires"] <= time.time():
                    shares.delete(key)
                    removed += 1
                else:
                    used += info["size"]
            except Exception as error:
                print(f"Sweep skipped {key}: {error!r}")
        with _space_lock:
            # links made during the sweep may be missing from its list: add them on top. If one was
            # listed too, it is counted twice until the next sweep, which errs on the safe side.
            _space["used"] = used + _space["since"]
            _space["since"] = 0
        return removed


def sweep_safely(only_if_unknown: bool = False) -> int:
    """The sweep for background use and for space_used: never raises, says what went wrong in the log"""
    try:
        return sweep(only_if_unknown)
    except Exception as error:
        _space["failed_at"] = time.time()
        print(f"Sweep failed, will try again later: {error!r}")
        return 0
