"""QRdx for Python: QR codes drawn locally in QRdx's styles, and a client for the QRdx API.

>>> import qrdx
>>> svg = qrdx.QR("https://qrdx.dev", body_pattern="rounded").svg()
"""

from __future__ import annotations

from .errors import (
    APIConnectionError,
    APIError,
    AuthenticationError,
    BadRequestError,
    ConflictError,
    DataTooLongError,
    DesignError,
    InternalServerError,
    NotFoundError,
    PayloadTooLargeError,
    PermissionDeniedError,
    QrdxError,
    RateLimitError,
    UnsupportedLocally,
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
    "AuthenticationError",
    "BadRequestError",
    "ConflictError",
    "DataTooLongError",
    "DesignError",
    "InternalServerError",
    "NotFoundError",
    "PayloadTooLargeError",
    "PermissionDeniedError",
    "QrdxError",
    "RateLimitError",
    "UnsupportedLocally",
    "__version__",
    "make",
]
