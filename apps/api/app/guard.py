"""Protection that wraps every request: a size check before any upload is read, and security headers on
every answer. Both are plain ASGI middleware, so they work the same for normal and streamed responses."""

import json

# Interactive API docs load their page from a CDN, so they keep the browser's defaults
_DOCS = ("/docs", "/redoc", "/openapi.json")

SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
    # nothing this server sends is a web page: if a browser ever opened one (a shared .html file),
    # it may run no scripts, load nothing and can't be put inside another site
    (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'; sandbox"),
    (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
]


class SecurityHeaders:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"].startswith(_DOCS):
            return await self.app(scope, receive, send)

        async def with_headers(message):
            if message["type"] == "http.response.start":
                names = {name.lower() for name, _ in message.get("headers", [])}
                message["headers"] = list(message.get("headers", [])) + [h for h in SECURITY_HEADERS if h[0] not in names]
            await send(message)

        await self.app(scope, receive, with_headers)


class UploadLimit:
    """Refuses an upload that is too big before any of it is read, instead of after it has filled the disk.
    The limit depends on the path: most tools take one file, the Document Scanner up to 20 photos."""

    def __init__(self, app, limit_for):
        """limit_for(path) gives the most bytes a request may have, and the message to give when it has more"""
        self.app = app
        self.limit_for = limit_for

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT", "PATCH"):
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        length = headers.get(b"content-length", b"").decode("latin-1").strip()
        if not length.isdigit():
            # browsers always say how big an upload is; only hand-made requests leave it out
            return await _refuse(send, 411, "Send the upload with its size (Content-Length).")
        limit, message = self.limit_for(scope["path"])
        if int(length) > limit:
            return await _refuse(send, 413, message)

        # a request that sends more than it said is cut off at the size it gave
        received = 0

        async def counted():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > int(length):
                    return {"type": "http.disconnect"}
            return message

        await self.app(scope, counted, send)


async def _refuse(send, status: int, message: str):
    body = json.dumps({"detail": message}).encode()
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
    await send({"type": "http.response.body", "body": body})
