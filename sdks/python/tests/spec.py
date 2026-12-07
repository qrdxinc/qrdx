"""A mock of the QRdx API built from its OpenAPI document (``apps/app/public/openapi.json``).

Responses are the document's own examples; requests the client sends are
checked against the document's schemas for that operation.
"""

from __future__ import annotations

import json
import re
from functools import cache
from pathlib import Path
from typing import Any, cast
from urllib.parse import parse_qsl

import httpx
from jsonschema import Draft202012Validator
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT202012

OPENAPI = Path(__file__).resolve().parents[3] / "apps" / "app" / "public" / "openapi.json"
BASE_URL = "https://api.test.invalid/v1"
FAKE_KEY = "qrdx_test_not_a_real_key"


@cache
def document() -> dict[str, Any]:
    text = OPENAPI.read_text(encoding="utf-8")
    # Python's re has no \p{…} classes (sdks/openapi-readiness.md): the
    # conversions' name pattern is left to the server here
    text = text.replace(r'"pattern": "^[\\p{L}\\p{N} _.:/-]+$"', '"pattern": ".*"')
    return cast("dict[str, Any]", json.loads(text))


@cache
def _registry() -> Registry[Any]:
    return Registry().with_resource(
        "urn:openapi", Resource.from_contents(document(), default_specification=DRAFT202012)
    )


def operations() -> dict[str, tuple[str, str]]:
    """Every operationId with its method and path."""
    out: dict[str, tuple[str, str]] = {}
    for path, item in document()["paths"].items():
        for method, op in item.items():
            if method in ("get", "post", "put", "patch", "delete"):
                out[op["operationId"]] = (method.upper(), path)
    return out


def _pointer(*parts: str) -> str:
    return "/".join(part.replace("~", "~0").replace("/", "~1") for part in parts)


def _operation(operation_id: str) -> dict[str, Any]:
    method, path = operations()[operation_id]
    return document()["paths"][path][method.lower()]


def example(
    operation_id: str,
    status: str = "200",
    content_type: str = "application/json",
    name: str | None = None,
) -> Any:
    """The document's example response of an operation (its first, or the one called ``name``)."""
    response = _operation(operation_id)["responses"][status]
    if "$ref" in response:
        response = document()["components"]["responses"][response["$ref"].rsplit("/", 1)[1]]
    media = response["content"][content_type]
    if "example" in media:
        return media["example"]
    examples = media["examples"]
    return (examples[name] if name else next(iter(examples.values())))["value"]


def error_example(name: str) -> dict[str, Any]:
    """An error body from ``components.responses`` (``Error429_RateLimited``…)."""
    media = document()["components"]["responses"][name]["content"]["application/json"]
    return cast("dict[str, Any]", next(iter(media["examples"].values()))["value"])


def _typed(value: str, schema: dict[str, Any]) -> Any:
    """A query string value as the type its schema asks for."""
    kind = schema.get("type")
    try:
        if kind == "integer":
            return int(value)
        if kind == "number":
            return float(value)
    except ValueError:
        return value
    return value


def check_component(name: str, value: Any) -> None:
    """Raises when ``value`` breaks the document's ``components.schemas[name]``."""
    validator = Draft202012Validator(
        {"$ref": f"urn:openapi#/components/schemas/{name}"}, registry=_registry()
    )
    validator.validate(value)


def check_request(operation_id: str, request: httpx.Request) -> None:
    """Raises when the request breaks the operation's schemas (path, query, body)."""
    method, path = operations()[operation_id]
    op = _operation(operation_id)
    assert request.method == method, f"{operation_id}: {request.method} is not {method}"
    pattern = re.sub(r"\{[^}]+\}", "[^/]+", path)
    assert re.fullmatch(re.escape(BASE_URL) + pattern, str(request.url).split("?")[0]), request.url
    query = dict(parse_qsl(request.url.query.decode()))
    declared = {p["name"]: p for p in op.get("parameters", []) if p.get("in") == "query"}
    for name in query:
        assert name in declared, f"{operation_id}: unknown query parameter {name}"
    for name, parameter in declared.items():
        if parameter.get("required"):
            assert name in query, f"{operation_id}: missing query parameter {name}"
        if name in query:
            Draft202012Validator(parameter["schema"], registry=_registry()).validate(
                _typed(query[name], parameter["schema"])
            )
    body = op.get("requestBody")
    if body is not None:
        assert request.headers.get("content-type", "").startswith("application/json")
        pointer = _pointer(
            "paths", path, method.lower(), "requestBody", "content", "application/json", "schema"
        )
        validator = Draft202012Validator({"$ref": f"urn:openapi#/{pointer}"}, registry=_registry())
        validator.validate(json.loads(request.content))
    else:
        assert not request.content, f"{operation_id} sends no body"
