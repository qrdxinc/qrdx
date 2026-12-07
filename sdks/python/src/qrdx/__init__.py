"""QRdx for Python: QR codes drawn locally in QRdx's styles, and a client for the QRdx API.

>>> import qrdx
>>> svg = qrdx.QR("https://qrdx.dev", body_pattern="rounded").svg()
"""

from __future__ import annotations

from . import webhooks
from ._http import Image, Page
from .async_client import AsyncClient
from .client import Client
from .errors import (
    APIConnectionError,
    APIError,
    AuthenticationError,
    BadRequestError,
    ConflictError,
    DataTooLongError,
    DesignError,
    InternalServerError,
    MissingAPIKeyError,
    NotFoundError,
    PayloadTooLargeError,
    PaymentRequiredError,
    PermissionDeniedError,
    QrdxError,
    RateLimitError,
    UnprocessableEntityError,
    UnsupportedLocally,
    UnsupportedMediaTypeError,
)
from .qr import QR, make

__version__ = "0.0.1"
# The engine version whose conformance corpus this release passes
ENGINE_VERSION = "0.0.69"

__all__ = [
    "ENGINE_VERSION",
    "QR",
    "APIConnectionError",
    "APIError",
    "AsyncClient",
    "AuthenticationError",
    "BadRequestError",
    "Client",
    "ConflictError",
    "DataTooLongError",
    "DesignError",
    "Image",
    "InternalServerError",
    "MissingAPIKeyError",
    "NotFoundError",
    "Page",
    "PayloadTooLargeError",
    "PaymentRequiredError",
    "PermissionDeniedError",
    "QrdxError",
    "RateLimitError",
    "UnprocessableEntityError",
    "UnsupportedLocally",
    "UnsupportedMediaTypeError",
    "__version__",
    "make",
    "webhooks",
]
