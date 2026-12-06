"""Checking that a webhook delivery came from QRdx (https://qrdx.dev/docs/webhooks#verify-signatures).

Each delivery carries ``X-QRdx-Signature: t=<timestamp>,v1=<hex>``, where
``v1`` is the HMAC-SHA256 of ``<timestamp>.<raw body>`` with the endpoint's
signing secret.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from typing import cast

from .errors import QrdxError
from .types import WebhookEvent

SIGNATURE_HEADER = "X-QRdx-Signature"
DEFAULT_TOLERANCE = 300


class InvalidSignatureError(QrdxError, ValueError):
    """The delivery's signature header is missing, malformed, too old or doesn't match."""


def _parse(header: str) -> tuple[int | None, list[str]]:
    """The header's timestamp and every ``v1`` signature, read as QRdx's own check reads them."""
    timestamp: int | None = None
    signatures: list[str] = []
    for part in header.split(","):
        key, _, value = part.strip().partition("=")
        if key == "t" and value.isascii() and value.isdigit():
            timestamp = int(value)
        elif key == "v1" and value:
            signatures.append(value)
    return timestamp, signatures


def _as_bytes(payload: bytes | str) -> bytes:
    return payload.encode("utf-8") if isinstance(payload, str) else bytes(payload)


def signature(payload: bytes | str, secret: str, timestamp: int) -> str:
    """The hex ``v1`` HMAC-SHA256 of ``<timestamp>.<payload>``."""
    message = f"{timestamp}.".encode() + _as_bytes(payload)
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


def sign(payload: bytes | str, secret: str, timestamp: int | None = None) -> str:
    """A signature header for ``payload``, as QRdx sends it (for your own tests)."""
    when = int(time.time()) if timestamp is None else timestamp
    return f"t={when},v1={signature(payload, secret, when)}"


def verify(
    payload: bytes | str,
    header: str | None,
    secret: str,
    tolerance: float = DEFAULT_TOLERANCE,
    *,
    now: float | None = None,
) -> None:
    """Raises ``InvalidSignatureError`` unless ``header`` signs ``payload`` with ``secret``.

    ``payload`` is the raw request body, before any JSON parsing; ``header``
    is ``X-QRdx-Signature``. Timestamps more than ``tolerance`` seconds from
    now (five minutes by default) are refused.
    """
    if not secret:
        raise InvalidSignatureError("no signing secret given")
    if not header:
        raise InvalidSignatureError(f"no {SIGNATURE_HEADER} header")
    timestamp, received = _parse(header)
    if timestamp is None:
        raise InvalidSignatureError(f"{SIGNATURE_HEADER} has no timestamp")
    current = time.time() if now is None else now
    if not timestamp or abs(current - timestamp) > tolerance:
        raise InvalidSignatureError(
            "the timestamp is outside the tolerance (check the server's clock)"
        )
    # Bytes, so a header with non-ASCII characters is refused rather than
    # raising TypeError; any v1 may match, as in QRdx's own check
    expected = signature(payload, secret, timestamp).encode()
    if not any(
        hmac.compare_digest(value.encode("utf-8", "surrogatepass"), expected) for value in received
    ):
        raise InvalidSignatureError(
            "the signature doesn't match (hash the raw body, with the current secret)"
        )


def is_valid(
    payload: bytes | str,
    header: str | None,
    secret: str,
    tolerance: float = DEFAULT_TOLERANCE,
    *,
    now: float | None = None,
) -> bool:
    """``verify`` as a bool."""
    try:
        verify(payload, header, secret, tolerance, now=now)
    except InvalidSignatureError:
        return False
    return True


def construct_event(
    payload: bytes | str,
    header: str | None,
    secret: str,
    tolerance: float = DEFAULT_TOLERANCE,
    *,
    now: float | None = None,
) -> WebhookEvent:
    """Verifies the delivery, then returns its parsed body (``id``, ``type``, ``created_at``, ``data``)."""
    verify(payload, header, secret, tolerance, now=now)
    return cast("WebhookEvent", json.loads(_as_bytes(payload)))
