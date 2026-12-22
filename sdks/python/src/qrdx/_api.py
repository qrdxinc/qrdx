"""The API's operations as requests (``apps/app/public/openapi.json``), shared by the
sync and async clients. Arguments are snake_case; the JSON sent is the API's own."""

from __future__ import annotations

import json
import uuid
from collections.abc import Mapping, Sequence
from typing import Any, cast
from urllib.parse import quote

from . import _design
from ._http import Image, Page, Request, data_of, image_of, json_body, nothing, page_of, request
from .errors import DesignError
from .types import (
    ArtResult,
    Barcode,
    BrandKit,
    Code,
    CodeInput,
    CodeSummary,
    CommunityItem,
    CommunityItemDetail,
    Conversion,
    CreatedHook,
    Deleted,
    HealthReport,
    Hook,
    PathAlias,
    Profile,
    ScanAnalytics,
    Theme,
    WebhookEvent,
)


class Unset:
    """Marks an argument that wasn't passed (None clears a field in an update)."""

    def __repr__(self) -> str:
        return "UNSET"


UNSET: Any = Unset()

# What the engine draws when a design leaves these out; GET /qr's own defaults
# differ (square shapes, margin 4), so render() sends them to draw the same code.
ENGINE_DEFAULTS = {
    "bodyPattern": "circle",
    "cornerEyePattern": "gear",
    "cornerEyeDotPattern": "circle",
    "margin": 0,
    "level": "Q",
}
# Engine props GET /qr's style doesn't take
LOCAL_ONLY_PROPS = {
    "imageSettings": "the API takes a logo as logoIcon, logoFileId, or customLogo (a data: URL) with logoOptions",
    "exactLevel": "the API has no exactLevel",
}
# Art can take a minute: give it longer than the default timeout
ART_TIMEOUT = 90.0


def _id(value: str) -> str:
    if not value:
        raise ValueError("an id can't be empty")
    return quote(value, safe="")


def fields(**values: Any) -> dict[str, Any]:
    """JSON fields that were passed (UNSET left out, None kept)."""
    return {key: value for key, value in values.items() if value is not UNSET}


def _camel(fields: Mapping[str, Any]) -> dict[str, Any]:
    """A dict with its snake_case keys in camelCase (per-eye keys too)."""
    return _design.merge(None, fields)


def _style(style: Mapping[str, Any] | None) -> dict[str, Any] | None:
    return None if style is None else _camel(style)


# QR images


def render(
    value: str,
    design: Mapping[str, Any] | None,
    props: Mapping[str, Any],
    *,
    format: str,
    item: str | None,
    frame: str | None,
    frame_text: str | None,
    logo_icon: str | None,
    logo_file_id: str | None,
    engine_defaults: bool,
) -> Request[Image]:
    style = _design.merge(design, props)
    for key, reason in LOCAL_ONLY_PROPS.items():
        if key in style:
            raise DesignError(f"render() can't send {key}: {reason}")
    # GET /qr layers style over an item, so defaults would replace the item's
    # own shapes: with an item, only the fields given are sent
    if engine_defaults and item is None:
        style = {**{k: v for k, v in ENGINE_DEFAULTS.items() if k not in style}, **style}
    params: dict[str, Any] = {
        "data": value,
        "format": format,
        "style": json.dumps(style, separators=(",", ":"), ensure_ascii=False) if style else None,
        "item": item,
        "frame": frame,
        "frameText": frame_text,
        "logoIcon": logo_icon,
        "logoFileId": logo_file_id,
    }
    # A logo you uploaded needs the workspace's key; other renders need none
    return request(
        "GET", "/qr", image_of, params=params, auth="required" if logo_file_id else "none"
    )


# Codes


def list_codes(
    status: str | None, q: str | None, limit: int | None, offset: int | None
) -> Request[Page[Code]]:
    params = {"status": status, "q": q, "limit": limit, "offset": offset}
    return cast("Request[Page[Code]]", request("GET", "/codes", page_of, params=params))


def _create_headers(idempotency_key: str | None, minimal: bool) -> dict[str, str | None]:
    return {
        # A key per call, so a retry after a timeout never creates codes twice
        "Idempotency-Key": idempotency_key or str(uuid.uuid4()),
        "Prefer": "return=minimal" if minimal else None,
    }


def create_code(
    destination_url: str,
    title: str | Unset | None,
    style: Mapping[str, Any] | Unset | None,
    domain_id: str | Unset | None,
    slug: str | Unset | None,
    idempotency_key: str | None,
    link_preview: Mapping[str, Any] | Unset | None = UNSET,
    age_gate: Mapping[str, Any] | Unset | None = UNSET,
) -> Request[Code]:
    body = fields(
        destinationUrl=destination_url,
        title=title,
        style=style if isinstance(style, Unset) else _style(style),
        domainId=domain_id,
        slug=slug,
        linkPreview=link_preview,
        ageGate=age_gate,
    )
    return request(
        "POST",
        "/codes",
        data_of,
        json=body,
        headers=_create_headers(idempotency_key, minimal=False),
        retry_safe=True,
    )


def _create_batch(
    codes: Sequence[CodeInput | Mapping[str, Any]], idempotency_key: str | None, minimal: bool
) -> Request[Any]:
    if not codes:
        raise ValueError("create_many needs at least one code")
    body = [_row(code) for code in codes]
    return request(
        "POST",
        "/codes",
        data_of,
        json=body,
        headers=_create_headers(idempotency_key, minimal),
        retry_safe=True,
    )


def create_codes(
    codes: Sequence[CodeInput | Mapping[str, Any]], idempotency_key: str | None
) -> Request[list[Code]]:
    return cast("Request[list[Code]]", _create_batch(codes, idempotency_key, minimal=False))


def create_codes_minimal(
    codes: Sequence[CodeInput | Mapping[str, Any]], idempotency_key: str | None
) -> Request[list[CodeSummary]]:
    """``Prefer: return=minimal``: the server answers a ``CodeSummary`` per code."""
    return cast("Request[list[CodeSummary]]", _create_batch(codes, idempotency_key, minimal=True))


def _row(code: Mapping[str, Any]) -> dict[str, Any]:
    row = _camel(code)
    if isinstance(row.get("style"), Mapping):
        row["style"] = _style(row["style"])
    return row


def get_code(code_id: str) -> Request[Code]:
    return request("GET", f"/codes/{_id(code_id)}", data_of)


def update_code(code_id: str, fields: dict[str, Any]) -> Request[Code]:
    if "style" in fields and fields["style"] is not None:
        fields["style"] = _style(fields["style"])
    if "page" in fields and isinstance(fields["page"], Mapping):
        fields["page"] = _camel(cast("Mapping[str, Any]", fields["page"]))
    if not fields:
        raise ValueError("update needs at least one field to change")
    return request("PATCH", f"/codes/{_id(code_id)}", data_of, json=fields)


def delete_code(code_id: str) -> Request[Deleted]:
    return request("DELETE", f"/codes/{_id(code_id)}", data_of)


def code_scans(
    code_id: str, range_: str | None, limit: int | None, before: str | None
) -> Request[ScanAnalytics]:
    params = {"range": range_, "limit": limit, "before": before}
    return request("GET", f"/codes/{_id(code_id)}/scans", data_of, params=params)


def code_health(
    type_: str | None, severity: str | None, limit: int | None
) -> Request[HealthReport]:
    params = {"type": type_, "severity": severity, "limit": limit}
    return request("GET", "/health", data_of, params=params)


# Path aliases


def list_aliases(code_id: str) -> Request[list[PathAlias]]:
    return request("GET", f"/codes/{_id(code_id)}/aliases", data_of)


def add_alias(code_id: str, path: str) -> Request[PathAlias]:
    # Adding an alias the code already has answers 200 with it, so a retry is safe
    return request(
        "POST", f"/codes/{_id(code_id)}/aliases", data_of, json={"path": path}, retry_safe=True
    )


def delete_alias(code_id: str, alias_id: str) -> Request[Deleted]:
    return request("DELETE", f"/codes/{_id(code_id)}/aliases/{_id(alias_id)}", data_of)


# Conversions


def create_conversion(
    sid: str | None,
    code: str | None,
    name: str | None,
    value: float | str | None,
    currency: str | None,
    conversion_id: str | None,
    metadata: Mapping[str, Any] | None,
) -> Request[Conversion]:
    body = {
        key: item
        for key, item in {
            "sid": sid,
            "code": code,
            "name": name,
            "value": value,
            "currency": currency,
            "id": conversion_id,
            "metadata": dict(metadata) if metadata is not None else None,
        }.items()
        if item is not None
    }
    # Your own id makes a repeat return the first one (duplicate: true)
    return request(
        "POST",
        "/conversions",
        json_body,
        json=body,
        auth="optional",
        retry_safe=conversion_id is not None,
    )


# Hooks


def list_hooks() -> Request[list[Hook]]:
    return request("GET", "/hooks", data_of)


def create_hook(target_url: str, events: Sequence[str]) -> Request[CreatedHook]:
    if isinstance(events, str):
        raise TypeError("events must be a list of event names, such as ['scan.created']")
    return request(
        "POST", "/hooks", json_body, json={"target_url": target_url, "events": list(events)}
    )


def get_hook(hook_id: str) -> Request[Hook]:
    return request("GET", f"/hooks/{_id(hook_id)}", data_of)


def delete_hook(hook_id: str) -> Request[None]:
    return request("DELETE", f"/hooks/{_id(hook_id)}", nothing)


def hook_samples(event: str) -> Request[list[WebhookEvent]]:
    return request("GET", "/hooks/sample", json_body, params={"event": event})


def trigger_samples(trigger: str) -> Request[list[WebhookEvent]]:
    return request("GET", f"/hooks/triggers/{_id(trigger)}", json_body)


def subscribe_trigger(trigger: str, target_url: str) -> Request[CreatedHook]:
    if not target_url:
        raise ValueError("target_url can't be empty")
    return request(
        "POST",
        f"/hooks/triggers/{_id(trigger)}",
        json_body,
        json={"target_url": target_url},
    )


def unsubscribe_trigger(trigger: str, hook_id: str) -> Request[None]:
    return request(
        "DELETE", f"/hooks/triggers/{_id(trigger)}/{_id(hook_id)}", nothing
    )


def run_action(action: str, body: Mapping[str, Any]) -> Request[Any]:
    if not isinstance(body, Mapping):
        raise TypeError("action body must be a mapping")
    return request("POST", f"/actions/{_id(action)}", data_of, json=dict(body))


# Profile and themes


def me() -> Request[Profile]:
    return request("GET", "/me", data_of)


def list_themes() -> Request[list[Theme]]:
    return request("GET", "/themes", data_of)


def get_theme(theme_id: str) -> Request[Theme]:
    return request("GET", f"/themes/{_id(theme_id)}", data_of)


def get_brand_kit() -> Request[BrandKit]:
    return request("GET", "/brand-kit", data_of)


# Barcodes


def render_barcode(
    format: str,
    data: str,
    type: str | None,
    fg: str | None,
    bg: str | None,
    scale: int | None,
    height: float | None,
    quiet_zone: int | None,
    text: bool | None,
    rotate: int | None,
    method: str,
) -> Request[Image]:
    if method == "GET":
        params = {
            "format": format,
            "data": data,
            "type": type,
            "fg": fg,
            "bg": bg,
            "scale": scale,
            "height": height,
            "quietZone": quiet_zone,
            "text": text,
            "rotate": None if rotate is None else str(rotate),
        }
        return request("GET", "/barcode", image_of, params=params, auth="none")
    if method != "POST":
        raise ValueError('method must be "GET" or "POST"')
    body = {
        key: item
        for key, item in {
            "format": format,
            "data": data,
            "type": type,
            "fg": fg,
            "bg": bg,
            "scale": scale,
            "height": height,
            "quietZone": quiet_zone,
            "text": text,
            "rotate": rotate,
        }.items()
        if item is not None
    }
    return request("POST", "/barcode", image_of, json=body, auth="none", retry_safe=True)


def list_barcodes(
    status: str | None,
    q: str | None,
    format: str | None,
    folder_id: str | None,
    limit: int | None,
    offset: int | None,
) -> Request[Page[Barcode]]:
    params = {
        "status": status,
        "q": q,
        "format": format,
        "folderId": folder_id,
        "limit": limit,
        "offset": offset,
    }
    return cast("Request[Page[Barcode]]", request("GET", "/barcodes", page_of, params=params))


def create_barcode(
    format: str,
    value: str,
    title: str | Unset | None,
    options: Mapping[str, Any] | Unset,
    folder_id: str | Unset | None,
) -> Request[Barcode]:
    body = fields(
        format=format,
        value=value,
        title=title,
        options=options if isinstance(options, Unset) else dict(options),
        folderId=folder_id,
    )
    return request("POST", "/barcodes", data_of, json=body, retry_safe=False)


def get_barcode(barcode_id: str) -> Request[Barcode]:
    return request("GET", f"/barcodes/{_id(barcode_id)}", data_of)


def update_barcode(barcode_id: str, fields: dict[str, Any]) -> Request[Barcode]:
    if not fields:
        raise ValueError("update needs at least one field to change")
    return request("PATCH", f"/barcodes/{_id(barcode_id)}", data_of, json=fields)


def delete_barcode(barcode_id: str) -> Request[Deleted]:
    return request("DELETE", f"/barcodes/{_id(barcode_id)}", data_of)


def barcode_image(barcode_id: str, type: str | None, scale: int | None) -> Request[Image]:
    return request(
        "GET", f"/barcodes/{_id(barcode_id)}/image", image_of, params={"type": type, "scale": scale}
    )


# Community


def list_community(
    type: str | None, q: str | None, tag: str | None, limit: int | None, offset: int | None
) -> Request[Page[CommunityItem]]:
    params = {"type": type, "q": q, "tag": tag, "limit": limit, "offset": offset}
    return cast(
        "Request[Page[CommunityItem]]",
        request("GET", "/community/items", page_of, params=params, auth="none"),
    )


def get_community_item(item_id: str) -> Request[CommunityItemDetail]:
    return request("GET", f"/community/items/{_id(item_id)}", data_of, auth="none")


# AI art


def _art_body(fields: dict[str, Any]) -> dict[str, Any]:
    if fields.get("text") is None and fields.get("code") is None:
        raise ValueError("art needs text= or code=")
    return {key: value for key, value in fields.items() if value is not None}


# A failed art call uses no credit, so a 5xx can be retried


def create_art(fields: dict[str, Any]) -> Request[ArtResult]:
    return request(
        "POST", "/art", json_body, json=_art_body(fields), retry_safe=True, timeout=ART_TIMEOUT
    )


def create_art_png(fields: dict[str, Any]) -> Request[Image]:
    return request(
        "POST",
        "/art",
        image_of,
        params={"format": "png"},
        json=_art_body(fields),
        retry_safe=True,
        timeout=ART_TIMEOUT,
    )
