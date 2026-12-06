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


class MissingAPIKeyError(QrdxError):
    """The call needs an API key and the client has none (``api_key=`` or ``QRDX_API_KEY``)."""


class APIConnectionError(QrdxError):
    """The API couldn't be reached: a network error or a timeout, after any retries."""


class APIError(QrdxError):
    """The QRdx API answered with an error.

    ``status`` is the HTTP status and ``code`` the API's stable error code
    (``"VALIDATION_ERROR"``, ``"RATE_LIMITED"``…, listed at
    https://qrdx.dev/docs/developers/errors); ``message`` is written for
    people and may be reworded. ``body`` is the whole error response (its
    ``data`` holds details such as ``data.details`` for validation errors),
    ``headers`` the response headers, and ``retry_after`` the seconds
    ``Retry-After`` asked for, when it was sent.
    """

    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        *,
        body: Mapping[str, Any] | None = None,
        headers: Mapping[str, str] | None = None,
        retry_after: float | None = None,
    ) -> None:
        self.status = status
        self.code = code
        self.message = message
        self.body: dict[str, Any] = dict(body or {})
        self.headers: dict[str, str] = dict(headers or {})
        self.retry_after = retry_after
        super().__init__(f"{status} {code}: {message}")


class BadRequestError(APIError):
    """400: ``VALIDATION_ERROR``, ``INVALID_SLUG``, ``DOMAIN_NOT_VERIFIED`` and the like."""


class AuthenticationError(APIError):
    """401: ``UNAUTHORIZED`` (no key) or ``INVALID_TOKEN`` (unknown, revoked or expired)."""


class PaymentRequiredError(APIError):
    """402: ``PLAN_REQUIRED``, ``LIMIT_REACHED``, ``CODE_FROZEN`` or ``AI_ART_CREDITS_EXHAUSTED``."""


class PermissionDeniedError(APIError):
    """403: ``INSUFFICIENT_SCOPE``, ``FORBIDDEN`` and the like."""


class NotFoundError(APIError):
    """404: ``NOT_FOUND`` or ``INVALID_SID``."""


class ConflictError(APIError):
    """409: ``SLUG_TAKEN``, ``NO_CUSTOM_DOMAIN``, ``PATH_ALIAS_TAKEN`` or ``PATH_ALIAS_LIMIT``."""


class PayloadTooLargeError(APIError):
    """413: ``PAYLOAD_TOO_LARGE`` or ``AI_ART_IMAGE_TOO_LARGE``."""


class UnsupportedMediaTypeError(APIError):
    """415: ``UNSUPPORTED_MEDIA_TYPE``."""


class UnprocessableEntityError(APIError):
    """422: ``UNSAFE_DESTINATION`` (the destination URL is flagged)."""


class RateLimitError(APIError):
    """429: ``RATE_LIMITED`` and the AI art limits. ``retry_after`` is in seconds."""


class InternalServerError(APIError):
    """5xx: ``INTERNAL_ERROR``, ``UNAVAILABLE``, the AI art failures and the like."""
