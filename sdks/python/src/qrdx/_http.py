"""What the sync and async clients share: requests, retries and errors."""

from __future__ import annotations

import email.utils
import os
import platform
import random
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Generic, TypeVar, cast

import httpx

from . import errors

DEFAULT_BASE_URL = "https://api.qrdx.dev/v1"
DEFAULT_TIMEOUT = 60.0
DEFAULT_MAX_RETRIES = 2
# A Retry-After longer than this isn't waited out (the daily quota resets at
# 00:00 UTC): the RateLimitError is raised with its retry_after instead.
DEFAULT_MAX_RETRY_WAIT = 60.0
VERSION = "0.0.1"

T = TypeVar("T")


def _drop_none(values: Mapping[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in values.items() if value is not None}


@dataclass(frozen=True)
class Request(Generic[T]):
    """One API call: what to send and how to read the answer."""

    method: str
    path: str
    parse: Callable[[httpx.Response], T]
    params: dict[str, Any] = field(default_factory=dict[str, Any])
    json: Any = None
    headers: dict[str, str] = field(default_factory=dict[str, str])
    auth: str = "required"  # "required", "optional" or "none"
    # Whether a 5xx or a dropped connection may be retried (a 429 always may)
    retry_safe: bool = True
    timeout: float | None = None


def request(
    method: str,
    path: str,
    parse: Callable[[httpx.Response], T],
    *,
    params: Mapping[str, Any] | None = None,
    json: Any = None,
    headers: Mapping[str, str | None] | None = None,
    auth: str = "required",
    retry_safe: bool | None = None,
    timeout: float | None = None,
) -> Request[T]:
    """A request; GET, PATCH and DELETE are safe to retry unless ``retry_safe`` says otherwise."""
    return Request(
        method,
        path,
        parse,
        _drop_none(params or {}),
        json,
        {key: value for key, value in (headers or {}).items() if value is not None},
        auth,
        method in ("GET", "PATCH", "DELETE") if retry_safe is None else retry_safe,
        timeout,
    )


@dataclass(frozen=True)
class Image:
    """An image from the API: its bytes and their content type."""

    content: bytes
    content_type: str

    @property
    def text(self) -> str:
        """The image as text: SVG markup or EPS."""
        return self.content.decode("utf-8")

    def save(self, path: str | os.PathLike[str]) -> None:
        Path(path).write_bytes(self.content)


@dataclass(frozen=True)
class Page(Generic[T]):
    """One page of a list (``limit`` and ``offset``), and the list's ``total``."""

    data: list[T]
    total: int
    limit: int
    offset: int

    @property
    def has_more(self) -> bool:
        return self.offset + len(self.data) < self.total

    def __iter__(self):  # type: ignore[override]
        return iter(self.data)

    def __len__(self) -> int:
        return len(self.data)


def json_body(response: httpx.Response) -> Any:
    return response.json()


def data_of(response: httpx.Response) -> Any:
    return response.json()["data"]


def page_of(response: httpx.Response) -> Page[Any]:
    body = response.json()
    pagination = body["pagination"]
    return Page(list(body["data"]), pagination["total"], pagination["limit"], pagination["offset"])


def image_of(response: httpx.Response) -> Image:
    return Image(response.content, response.headers.get("content-type", "application/octet-stream"))


def nothing(_response: httpx.Response) -> None:
    return None


@dataclass(frozen=True)
class Config:
    api_key: str | None
    base_url: str
    timeout: float | httpx.Timeout
    max_retries: int
    max_retry_wait: float
    headers: dict[str, str]

    @staticmethod
    def make(
        api_key: str | None,
        base_url: str | None,
        timeout: float | httpx.Timeout,
        max_retries: int,
        max_retry_wait: float,
        headers: Mapping[str, str] | None,
    ) -> Config:
        key = api_key if api_key is not None else os.environ.get("QRDX_API_KEY") or None
        url = (base_url or os.environ.get("QRDX_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")
        if max_retries < 0:
            raise ValueError("max_retries must be 0 or more")
        agent = (
            f"qrdx-python/{VERSION} httpx/{httpx.__version__} python/{platform.python_version()}"
        )
        return Config(
            key, url, timeout, max_retries, max_retry_wait, {"User-Agent": agent, **(headers or {})}
        )


def build(
    config: Config, request: Request[Any]
) -> tuple[str, str, dict[str, str], dict[str, Any], Any]:
    """Method, URL, headers, params and JSON body for ``request``."""
    headers = {**config.headers, **request.headers}
    if request.auth != "none":
        if config.api_key:
            headers["Authorization"] = f"Bearer {config.api_key}"
        elif request.auth == "required":
            raise errors.MissingAPIKeyError(
                "This call needs an API key: pass api_key= to the client or set QRDX_API_KEY."
            )
    params = {key: _query_value(value) for key, value in request.params.items()}
    return request.method, config.base_url + request.path, headers, params, request.json


def _query_value(value: Any) -> Any:
    if value is True:
        return "true"
    if value is False:
        return "false"
    return value


def parse_retry_after(value: str | None) -> float | None:
    """``Retry-After`` in seconds, from a number or an HTTP date."""
    if not value:
        return None
    try:
        return max(0.0, float(value))
    except ValueError:
        pass
    try:
        when = email.utils.parsedate_to_datetime(value)
    except (TypeError, ValueError):
        return None
    return max(0.0, when.timestamp() - time.time())


_ERRORS: dict[int, type[errors.APIError]] = {
    400: errors.BadRequestError,
    401: errors.AuthenticationError,
    402: errors.PaymentRequiredError,
    403: errors.PermissionDeniedError,
    404: errors.NotFoundError,
    409: errors.ConflictError,
    413: errors.PayloadTooLargeError,
    415: errors.UnsupportedMediaTypeError,
    422: errors.UnprocessableEntityError,
    429: errors.RateLimitError,
}


def error_for(response: httpx.Response) -> errors.APIError:
    try:
        parsed: Any = response.json()
    except ValueError:
        parsed = None
    body: dict[str, Any] = cast("dict[str, Any]", parsed) if isinstance(parsed, dict) else {}
    code = body.get("code") or body.get("error") or "UNKNOWN"
    message = body.get("message") or body.get("error_description") or response.reason_phrase
    status = response.status_code
    kind = _ERRORS.get(status, errors.InternalServerError if status >= 500 else errors.APIError)
    return kind(
        status,
        str(code),
        str(message),
        body=body,
        headers=dict(response.headers),
        retry_after=parse_retry_after(response.headers.get("retry-after")),
    )


RETRY_STATUSES = (500, 502, 503, 504)


def retry_delay(
    config: Config, request: Request[Any], attempt: int, response: httpx.Response | None
) -> float | None:
    """Seconds to wait before retrying, or None to stop."""
    if attempt >= config.max_retries:
        return None
    backoff = min(1.0 * 2**attempt, 8.0) * (1 + random.random() * 0.25)
    if response is None:
        return backoff if request.retry_safe else None
    if response.status_code == 429:
        after = parse_retry_after(response.headers.get("retry-after"))
        if after is None:
            return backoff
        return after if after <= config.max_retry_wait else None
    if response.status_code in RETRY_STATUSES and request.retry_safe:
        after = parse_retry_after(response.headers.get("retry-after"))
        return backoff if after is None else min(after, config.max_retry_wait)
    return None


def finish(request: Request[T], response: httpx.Response) -> T:
    if response.status_code >= 400:
        raise error_for(response)
    return request.parse(response)
