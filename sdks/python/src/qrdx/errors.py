"""Errors raised by qrdx."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any


class QrdxError(Exception):
    """Base class of every error qrdx raises."""


class DesignError(QrdxError, ValueError):
    """The design breaks a rule of the design schema (an unknown prop, a wrong type or value)."""


class UnsupportedLocally(QrdxError, ValueError):  # noqa: N818
    """The design uses styles only the QRdx API draws.

    ``props`` names each one. ``Client.render(...)`` draws such designs
    through ``GET /qr``.
    """

    def __init__(self, props: Sequence[str]) -> None:
        self.props: list[str] = list(props)
        super().__init__(
            f"qrdx draws T1 designs locally, and this design uses {', '.join(self.props)}. "
            "client.render(...) draws it through the QRdx API."
        )


class DataTooLongError(QrdxError, ValueError):
    """The value doesn't fit in a QR code (version 40) at the requested level."""


class APIError(QrdxError):
    """The QRdx API answered with an error.

    ``status`` is the HTTP status, ``code`` the API's error code (for example
    ``"rate_limited"``) and ``message`` its explanation. ``body`` is the whole
    error response, ``request_id`` the ``X-Request-Id`` header when sent.
    """

    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        *,
        body: Mapping[str, Any] | None = None,
        request_id: str | None = None,
        retry_after: float | None = None,
    ) -> None:
        self.status = status
        self.code = code
        self.message = message
        self.body: dict[str, Any] = dict(body or {})
        self.request_id = request_id
        self.retry_after = retry_after
        super().__init__(f"{status} {code}: {message}")


class BadRequestError(APIError):
    """400: the request didn't validate (``invalid_request``, ``invalid_json``)."""


class AuthenticationError(APIError):
    """401: the API key is missing or wrong (``unauthorized``)."""


class PermissionDeniedError(APIError):
    """403: the key or plan can't do this (``forbidden``, ``plan_limit``, ``insufficient_scope``)."""


class NotFoundError(APIError):
    """404: no such resource (``not_found``)."""


class ConflictError(APIError):
    """409: the request conflicts with existing data (``conflict``)."""


class PayloadTooLargeError(APIError):
    """413: the request body is too large (``payload_too_large``)."""


class RateLimitError(APIError):
    """429: too many requests (``rate_limited``). ``retry_after`` is in seconds."""


class InternalServerError(APIError):
    """5xx: the API failed (``internal_error``, ``unavailable``)."""


class APIConnectionError(QrdxError):
    """The API couldn't be reached (network error or timeout)."""
