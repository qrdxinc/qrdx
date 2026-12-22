"""The API client against a mock built from the OpenAPI document (``tests/spec.py``).

No test reaches the network: respx answers every request with the
document's own example, after checking the request against the document's
schemas. The key is fake.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from typing import Any, get_args

import httpx
import pytest
import respx
from spec import (
    BASE_URL,
    FAKE_KEY,
    check_component,
    check_request,
    document,
    error_example,
    example,
    operations,
)

import qrdx
from qrdx import _http
from qrdx.types import (
    AgeGate,
    AgeGateAge,
    AgeGateAnswer,
    AgeGateCheckbox,
    AgeGateLeave,
    AgeGateNotice,
    Code,
    CodeInput,
    CodeSummary,
    HealthDestinations,
    HealthFix,
    HealthIssue,
    HealthIssueCounts,
    HealthIssueDetail,
    HealthIssueType,
    HealthReport,
    HealthSeverity,
    HealthSummary,
    LinkPreview,
    PausedCode,
)


@dataclass(frozen=True)
class Case:
    operation_id: str
    call: Callable[[Any], Any]
    status: int = 200
    response: Any = None
    content_type: str = "application/json"
    expected: Any = None


def _json(operation_id: str, status: str = "200", name: str | None = None) -> Any:
    return example(operation_id, status, name=name)


SVG = example("getQrImage", content_type="image/svg+xml")

CASES = [
    Case(
        "getQrImage",
        lambda c: c.render("https://qrdx.dev", body_pattern="rounded"),
        response=SVG,
        content_type="image/svg+xml",
        expected=qrdx.Image(SVG.encode(), "image/svg+xml"),
    ),
    Case(
        "listCommunityItems",
        lambda c: c.community.list(type="frame", limit=2),
        response=_json("listCommunityItems"),
        expected=lambda r: r.data == _json("listCommunityItems")["data"],
    ),
    Case(
        "getCommunityItem",
        lambda c: c.community.get("frame:wifi-card"),
        response=_json("getCommunityItem"),
        expected=_json("getCommunityItem")["data"],
    ),
    Case(
        "listCodes",
        lambda c: c.codes.list(status="all", q="menu", limit=10, offset=0),
        response=_json("listCodes"),
        expected=lambda r: (
            r.data == _json("listCodes")["data"]
            and r.total == _json("listCodes")["pagination"]["total"]
        ),
    ),
    Case(
        "createCodes",
        lambda c: c.codes.create(
            "https://example.com/menu",
            title="Spring menu",
            style={"body_pattern": "rounded", "fg_color": "#111827"},
        ),
        status=201,
        response=_json("createCodes", "201", "one"),
        expected=_json("createCodes", "201", "one")["data"],
    ),
    Case(
        "getCode",
        lambda c: c.codes.get("cm5code"),
        response=_json("getCode"),
        expected=_json("getCode")["data"],
    ),
    Case(
        "updateCode",
        lambda c: c.codes.update(
            "cm5code", destination_url="https://example.com/autumn", title=None
        ),
        response=_json("updateCode"),
        expected=_json("updateCode")["data"],
    ),
    Case(
        "deleteCode",
        lambda c: c.codes.delete("cm5code"),
        response=_json("deleteCode"),
        expected=_json("deleteCode")["data"],
    ),
    Case(
        "getCodeScans",
        lambda c: c.codes.scans("cm5code", range="30d", limit=5),
        response=_json("getCodeScans"),
        expected=_json("getCodeScans")["data"],
    ),
    Case(
        "getCodeHealth",
        lambda c: c.codes.health(type="destination", severity="critical", limit=20),
        response=_json("getCodeHealth"),
        expected=_json("getCodeHealth")["data"],
    ),
    Case(
        "listCodeAliases",
        lambda c: c.aliases.list("cm5code"),
        response=_json("listCodeAliases"),
        expected=_json("listCodeAliases")["data"],
    ),
    Case(
        "addCodeAlias",
        lambda c: c.aliases.add("cm5code", "/r/abc"),
        status=201,
        response=_json("addCodeAlias", "201"),
        expected=_json("addCodeAlias", "201")["data"],
    ),
    Case(
        "deleteCodeAlias",
        lambda c: c.aliases.delete("cm5code", "cm5alias"),
        response=_json("deleteCodeAlias"),
        expected=_json("deleteCodeAlias")["data"],
    ),
    Case(
        "createConversion",
        lambda c: c.conversions.create(
            code="cm5code", name="purchase", value=49.9, currency="EUR", id="order_1042"
        ),
        status=201,
        response=_json("createConversion", "201"),
        expected=_json("createConversion", "201"),
    ),
    Case(
        "listHooks",
        lambda c: c.hooks.list(),
        response=_json("listHooks"),
        expected=_json("listHooks")["data"],
    ),
    Case(
        "createHook",
        lambda c: c.hooks.create(
            "https://hooks.example.com/qrdx", ["scan.created", "code.created"]
        ),
        status=201,
        response=_json("createHook", "201"),
        expected=_json("createHook", "201"),
    ),
    Case(
        "getHook",
        lambda c: c.hooks.get("cm5hook"),
        response=_json("getHook"),
        expected=_json("getHook")["data"],
    ),
    Case(
        "deleteHook", lambda c: c.hooks.delete("cm5hook"), status=204, response=None, expected=None
    ),
    Case(
        "getHookSamples",
        lambda c: c.hooks.samples("scan.created"),
        response=_json("getHookSamples"),
        expected=_json("getHookSamples"),
    ),
    Case(
        "getTriggerSamples",
        lambda c: c.hooks.trigger_samples("new_scan"),
        response=_json("getTriggerSamples"),
        expected=_json("getTriggerSamples"),
    ),
    Case(
        "subscribeTrigger",
        lambda c: c.hooks.subscribe_trigger("new_scan", "https://hooks.example.com/qrdx"),
        status=201,
        response=_json("subscribeTrigger", "201"),
        expected=_json("subscribeTrigger", "201"),
    ),
    Case(
        "unsubscribeTrigger",
        lambda c: c.hooks.unsubscribe_trigger("new_scan", "cm5hook"),
        status=204,
        response=None,
        expected=None,
    ),
    Case(
        "runAction",
        lambda c: c.actions.run(
            "create_dynamic_code",
            {"destinationUrl": "https://example.com/menu", "title": "Spring menu"},
        ),
        status=201,
        response=_json("runAction", "201"),
        expected=_json("runAction", "201")["data"],
    ),
    Case(
        "getProfile",
        lambda c: c.me(),
        response=_json("getProfile"),
        expected=_json("getProfile")["data"],
    ),
    Case(
        "listThemes",
        lambda c: c.themes.list(),
        response=_json("listThemes"),
        expected=_json("listThemes")["data"],
    ),
    Case(
        "getTheme",
        lambda c: c.themes.get("cm5theme"),
        response=_json("getTheme"),
        expected=_json("getTheme")["data"],
    ),
    Case(
        "getBrandKit",
        lambda c: c.themes.brand_kit(),
        response=_json("getBrandKit"),
        expected=_json("getBrandKit")["data"],
    ),
    Case(
        "getBarcodeImage",
        lambda c: c.barcodes.render(
            "ean13", "4006381333931", type="svg", text=False, rotate=90, quiet_zone=10
        ),
        response="<svg/>",
        content_type="image/svg+xml",
        expected=qrdx.Image(b"<svg/>", "image/svg+xml"),
    ),
    Case(
        "createBarcodeImage",
        lambda c: c.barcodes.render(
            "code128", "ORDER-1042", type="png", scale=3, text=True, method="POST"
        ),
        response="PNG",
        content_type="image/png",
        expected=qrdx.Image(b"PNG", "image/png"),
    ),
    Case(
        "listBarcodes",
        lambda c: c.barcodes.list(status="active", format="ean13", limit=20),
        response=_json("listBarcodes"),
        expected=lambda r: r.data == _json("listBarcodes")["data"],
    ),
    Case(
        "createBarcode",
        lambda c: c.barcodes.create(
            "ean13", "4006381333931", title="Shelf label", options={"showText": True}
        ),
        status=201,
        response=_json("createBarcode", "201"),
        expected=_json("createBarcode", "201")["data"],
    ),
    Case(
        "getBarcode",
        lambda c: c.barcodes.get("cm5barcode"),
        response=_json("getBarcode"),
        expected=_json("getBarcode")["data"],
    ),
    Case(
        "updateBarcode",
        lambda c: c.barcodes.update("cm5barcode", title="Shelf label B", folder_id=None),
        response=_json("updateBarcode"),
        expected=_json("updateBarcode")["data"],
    ),
    Case(
        "deleteBarcode",
        lambda c: c.barcodes.delete("cm5barcode"),
        response=_json("deleteBarcode"),
        expected=_json("deleteBarcode")["data"],
    ),
    Case(
        "getSavedBarcodeImage",
        lambda c: c.barcodes.image("cm5barcode", type="png", scale=4),
        response="PNG",
        content_type="image/png",
        expected=qrdx.Image(b"PNG", "image/png"),
    ),
    Case(
        "createArt",
        lambda c: c.art.create(
            code="cm5code", prompt="a spring garden in watercolor", visibility=60
        ),
        response=_json("createArt"),
        expected=_json("createArt"),
    ),
]


def _respond(case: Case) -> httpx.Response:
    if case.response is None:
        return httpx.Response(case.status)
    if case.content_type == "application/json":
        return httpx.Response(case.status, json=case.response)
    return httpx.Response(
        case.status, content=case.response.encode(), headers={"content-type": case.content_type}
    )


def _public(operation_id: str) -> bool:
    method, path = operations()[operation_id]
    return document()["paths"][path][method.lower()].get("security") == []


def _check(case: Case, result: Any) -> None:
    if callable(case.expected):
        assert case.expected(result)
    else:
        assert result == case.expected


def _assert_sent(case: Case, route: respx.Route) -> None:
    assert route.call_count == 1
    sent = route.calls.last.request
    check_request(case.operation_id, sent)
    if _public(case.operation_id):
        assert "authorization" not in sent.headers
    else:
        assert sent.headers["authorization"] == f"Bearer {FAKE_KEY}"
    assert sent.headers["user-agent"].startswith("qrdx-python/0.0.1 ")


def test_every_operation_has_a_case() -> None:
    assert sorted(case.operation_id for case in CASES) == sorted(operations())
    assert len(operations()) == 36


@pytest.mark.parametrize("case", CASES, ids=[case.operation_id for case in CASES])
def test_sync_client(case: Case, mock: respx.MockRouter) -> None:
    route = mock.route().mock(return_value=_respond(case))
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        _check(case, case.call(client))
    _assert_sent(case, route)


@pytest.mark.parametrize("case", CASES, ids=[case.operation_id for case in CASES])
def test_async_client(case: Case, mock: respx.MockRouter) -> None:
    route = mock.route().mock(return_value=_respond(case))

    async def run() -> Any:
        async with qrdx.AsyncClient(FAKE_KEY, base_url=BASE_URL) as client:
            return await case.call(client)

    _check(case, asyncio.run(run()))
    _assert_sent(case, route)


# Requests in detail


def _sent(route: respx.Route) -> httpx.Request:
    return route.calls.last.request


def test_health_sends_its_filters(mock: respx.MockRouter) -> None:
    route = mock.get(f"{BASE_URL}/health").mock(
        return_value=httpx.Response(200, json=_json("getCodeHealth"))
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        report = client.codes.health(type="scan-limit", severity="warning", limit=500)
        client.codes.health()
    filtered, plain = (call.request for call in route.calls)
    check_request("getCodeHealth", filtered)
    check_request("getCodeHealth", plain)
    assert dict(filtered.url.params) == {
        "type": "scan-limit",
        "severity": "warning",
        "limit": "500",
    }
    assert dict(plain.url.params) == {}
    assert report["issues"][0]["fix"]["url"].startswith("https://")


def test_health_types_have_the_documents_fields() -> None:
    schemas = document()["components"]["schemas"]

    def keys(typed: Any) -> set[str]:
        return set(typed.__required_keys__ | typed.__optional_keys__)

    report = schemas["HealthReport"]["properties"]
    summary = report["summary"]["properties"]
    issue = schemas["HealthIssue"]["properties"]
    assert keys(HealthReport) == set(report)
    assert keys(HealthSummary) == set(summary)
    assert keys(HealthIssueCounts) == set(summary["issues"]["properties"])
    assert keys(HealthDestinations) == set(summary["destinations"]["properties"])
    assert keys(PausedCode) == set(report["paused"]["items"]["properties"])
    assert keys(HealthIssue) == set(issue)
    assert keys(HealthIssueDetail) == set(issue["detail"]["properties"])
    assert keys(HealthFix) == set(issue["fix"]["properties"])
    assert set(get_args(HealthIssueType)) == set(issue["type"]["enum"])
    assert set(get_args(HealthSeverity)) == set(issue["severity"]["enum"])
    parameters = {
        p["name"]: p["schema"] for p in document()["paths"]["/health"]["get"]["parameters"]
    }
    assert set(get_args(HealthIssueType)) == set(parameters["type"]["enum"])
    assert set(get_args(HealthSeverity)) == set(parameters["severity"]["enum"])


def test_render_sends_the_design_as_style_with_the_engine_defaults(mock: respx.MockRouter) -> None:
    route = mock.get(f"{BASE_URL}/qr").mock(return_value=httpx.Response(200, content=b"<svg/>"))
    with qrdx.Client(base_url=BASE_URL) as client:
        client.render(
            "https://qrdx.dev",
            {"frame": {"style": "banner-bottom", "text": "Menu"}},
            fg_color="#1d4ed8",
            format="png",
        )
    params = dict(_sent(route).url.params)
    assert params["data"] == "https://qrdx.dev"
    assert params["format"] == "png"
    assert json.loads(params["style"]) == {
        "bodyPattern": "circle",
        "cornerEyePattern": "gear",
        "cornerEyeDotPattern": "circle",
        "margin": 0,
        "level": "Q",
        "frame": {"style": "banner-bottom", "text": "Menu"},
        "fgColor": "#1d4ed8",
    }


def test_render_can_leave_defaults_to_the_api(mock: respx.MockRouter) -> None:
    route = mock.get(f"{BASE_URL}/qr").mock(return_value=httpx.Response(200, content=b"<svg/>"))
    with qrdx.Client(base_url=BASE_URL) as client:
        client.render("hello", engine_defaults=False, item="frame:wifi-table-card")
    params = dict(_sent(route).url.params)
    assert "style" not in params
    assert params["item"] == "frame:wifi-table-card"


def test_render_with_an_item_sends_only_the_fields_given(mock: respx.MockRouter) -> None:
    # GET /qr layers style over the item: engine defaults would replace a
    # theme's own shapes (apps/app/lib/qr-api/render.ts, resolveRender)
    route = mock.get(f"{BASE_URL}/qr").mock(return_value=httpx.Response(200, content=b"<svg/>"))
    with qrdx.Client(base_url=BASE_URL) as client:
        client.render("hello", item="theme:ocean")
        assert "style" not in dict(_sent(route).url.params)
        client.render("hello", item="theme:ocean", fg_color="#1d4ed8")
    params = dict(_sent(route).url.params)
    assert params["item"] == "theme:ocean"
    assert json.loads(params["style"]) == {"fgColor": "#1d4ed8"}


def test_async_render_with_an_item_sends_only_the_fields_given(mock: respx.MockRouter) -> None:
    route = mock.get(f"{BASE_URL}/qr").mock(return_value=httpx.Response(200, content=b"<svg/>"))

    async def run() -> None:
        async with qrdx.AsyncClient(base_url=BASE_URL) as client:
            await client.render("hello", item="theme:ocean", fg_color="#1d4ed8")

    asyncio.run(run())
    assert json.loads(dict(_sent(route).url.params)["style"]) == {"fgColor": "#1d4ed8"}


def test_render_draws_a_design_qr_refuses(mock: respx.MockRouter) -> None:
    design = {"shape": "circle", "fgColor": {"type": "palette", "colors": ["#111827", "#1d4ed8"]}}
    with pytest.raises(qrdx.UnsupportedLocally) as refused:
        qrdx.QR("https://qrdx.dev", design)
    assert refused.value.props == ["shape 'circle'", "fgColor (palette paint)"]
    route = mock.get(f"{BASE_URL}/qr").mock(return_value=httpx.Response(200, content=b"<svg/>"))
    with qrdx.Client(base_url=BASE_URL) as client:
        image = client.render("https://qrdx.dev", design)
    assert image.content == b"<svg/>"
    assert json.loads(dict(_sent(route).url.params)["style"])["shape"] == "circle"


@pytest.mark.parametrize("prop", ["imageSettings", "exactLevel"])
def test_render_refuses_engine_only_props(prop: str) -> None:
    with qrdx.Client(base_url=BASE_URL) as client, pytest.raises(qrdx.DesignError, match=prop):
        client.render("x", {prop: True})


def test_render_with_an_uploaded_logo_needs_the_key(mock: respx.MockRouter) -> None:
    with qrdx.Client(base_url=BASE_URL) as client, pytest.raises(qrdx.MissingAPIKeyError):
        client.render("x", logo_file_id="abcdefghijklmnopqrstuvwxyz")
    route = mock.get(f"{BASE_URL}/qr").mock(return_value=httpx.Response(200, content=b"<svg/>"))
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        client.render("x", logo_file_id="abcdefghijklmnopqrstuvwxyz")
    assert _sent(route).headers["authorization"] == f"Bearer {FAKE_KEY}"


def test_create_converts_snake_case_and_sends_an_idempotency_key(mock: respx.MockRouter) -> None:
    route = mock.post(f"{BASE_URL}/codes").mock(
        return_value=httpx.Response(201, json=_json("createCodes", "201"))
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        client.codes.create(
            "https://example.com",
            style={"body_pattern": "rounded", "eye_colors": {"top_left": {"outer": "#111"}}},
        )
        client.codes.create("https://example.com", idempotency_key="batch-1")
    first, second = (call.request for call in route.calls)
    assert json.loads(first.content) == {
        "destinationUrl": "https://example.com",
        "style": {"bodyPattern": "rounded", "eyeColors": {"topLeft": {"outer": "#111"}}},
    }
    assert len(first.headers["idempotency-key"]) == 36
    assert "prefer" not in first.headers
    assert second.headers["idempotency-key"] == "batch-1"
    assert "prefer" not in second.headers


def test_link_preview_on_create_and_update(mock: respx.MockRouter) -> None:
    preview = {
        "title": "Spring menu",
        "description": "Seasonal dishes",
        "image": "https://example.com/card.png",
    }
    created = mock.post(f"{BASE_URL}/codes").mock(
        return_value=httpx.Response(201, json=_json("createCodes", "201"))
    )
    updated = mock.patch(f"{BASE_URL}/codes/c1").mock(
        return_value=httpx.Response(200, json=_json("updateCode"))
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        client.codes.create("https://example.com", link_preview=preview)
        client.codes.create_many([{"destination_url": "https://e.com/a", "link_preview": preview}])
        client.codes.update("c1", link_preview=preview)
        client.codes.update("c1", link_preview=None)
    single, batch = (call.request for call in created.calls)
    check_request("createCodes", single)
    check_request("createCodes", batch)
    assert json.loads(single.content)["linkPreview"] == preview
    assert json.loads(batch.content)[0]["linkPreview"] == preview
    replace, remove = (call.request for call in updated.calls)
    check_request("updateCode", replace)
    check_request("updateCode", remove)
    assert json.loads(replace.content) == {"linkPreview": preview}
    assert json.loads(remove.content) == {"linkPreview": None}


def test_age_gate_on_create_and_update(mock: respx.MockRouter) -> None:
    gate = {
        "age": {"minimum": 18, "answer": "birth-date", "underAgeUrl": None},
        "notice": {
            "title": None,
            "message": "Contains alcohol",
            "checkbox": {"label": "I agree"},
            "continueLabel": None,
            "leave": {"label": "Back", "url": "https://example.com"},
        },
        "logo": "https://example.com/logo.png",
    }
    created = mock.post(f"{BASE_URL}/codes").mock(
        return_value=httpx.Response(201, json=_json("createCodes", "201"))
    )
    updated = mock.patch(f"{BASE_URL}/codes/c1").mock(
        return_value=httpx.Response(200, json=_json("updateCode"))
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        client.codes.create("https://example.com", age_gate=gate)
        client.codes.create_many([{"destination_url": "https://e.com/a", "age_gate": gate}])
        client.codes.update("c1", age_gate=gate)
        client.codes.update("c1", age_gate=None)
    single, batch = (call.request for call in created.calls)
    check_request("createCodes", single)
    check_request("createCodes", batch)
    assert json.loads(single.content)["ageGate"] == gate
    assert json.loads(batch.content)[0]["ageGate"] == gate
    replace, remove = (call.request for call in updated.calls)
    check_request("updateCode", replace)
    check_request("updateCode", remove)
    assert json.loads(replace.content) == {"ageGate": gate}
    assert json.loads(remove.content) == {"ageGate": None}


def test_code_type_has_the_documents_fields() -> None:
    schemas = document()["components"]["schemas"]

    def keys(typed: Any) -> set[str]:
        return set(typed.__required_keys__ | typed.__optional_keys__)

    assert keys(Code) == set(schemas["Code"]["properties"])
    assert keys(CodeInput) == set(schemas["CodeInput"]["properties"])
    preview = schemas["Code"]["properties"]["linkPreview"]["anyOf"][0]
    assert keys(LinkPreview) == set(preview["properties"])
    gate = schemas["Code"]["properties"]["ageGate"]["anyOf"][0]
    assert keys(AgeGate) == set(gate["properties"])
    age = gate["properties"]["age"]["anyOf"][0]
    assert keys(AgeGateAge) == set(age["properties"])
    notice = gate["properties"]["notice"]["anyOf"][0]
    assert keys(AgeGateNotice) == set(notice["properties"])
    checkbox = notice["properties"]["checkbox"]["anyOf"][0]
    assert keys(AgeGateCheckbox) == set(checkbox["properties"])
    leave = notice["properties"]["leave"]["anyOf"][0]
    assert keys(AgeGateLeave) == set(leave["properties"])
    assert set(get_args(AgeGateAnswer)) == set(age["properties"]["answer"]["enum"])


def test_create_many_sends_an_array(mock: respx.MockRouter) -> None:
    several = _json("createCodes", "201", "several")
    route = mock.post(f"{BASE_URL}/codes").mock(return_value=httpx.Response(201, json=several))
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        codes = client.codes.create_many(
            [
                {"destination_url": "https://example.com/a"},
                {"destinationUrl": "https://example.com/b", "slug": "b"},
            ]
        )
    assert codes == several["data"]
    check_request("createCodes", _sent(route))
    assert json.loads(_sent(route).content) == [
        {"destinationUrl": "https://example.com/a"},
        {"destinationUrl": "https://example.com/b", "slug": "b"},
    ]


SUMMARY_KEYS = {
    "id",
    "slug",
    "shortLink",
    "defaultShortLink",
    "nfcLink",
    "destinationUrl",
    "title",
    "status",
    "createdAt",
}


def test_code_summary_has_the_documents_fields() -> None:
    schema = document()["components"]["schemas"]["CodeSummary"]
    assert set(schema["properties"]) == SUMMARY_KEYS
    assert set(schema["required"]) == SUMMARY_KEYS
    assert CodeSummary.__required_keys__ == SUMMARY_KEYS
    assert CodeSummary.__optional_keys__ == frozenset()


def test_create_many_minimal_asks_for_summaries_and_returns_them(mock: respx.MockRouter) -> None:
    minimal = _json("createCodes", "201", "severalMinimal")
    route = mock.post(f"{BASE_URL}/codes").mock(return_value=httpx.Response(201, json=minimal))
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        summaries = client.codes.create_many_minimal(
            [{"destination_url": "https://example.com/a"}], idempotency_key="batch-1"
        )
    sent = _sent(route)
    check_request("createCodes", sent)
    assert sent.headers["prefer"] == "return=minimal"
    assert sent.headers["idempotency-key"] == "batch-1"
    assert summaries == minimal["data"]
    for summary in summaries:
        # Exactly the 9 fields the server writes: no style, scans or update time
        assert set(summary) == SUMMARY_KEYS
        check_component("CodeSummary", summary)


def test_async_create_many_minimal(mock: respx.MockRouter) -> None:
    minimal = _json("createCodes", "201", "severalMinimal")
    route = mock.post(f"{BASE_URL}/codes").mock(return_value=httpx.Response(201, json=minimal))

    async def run() -> list[CodeSummary]:
        async with qrdx.AsyncClient(FAKE_KEY, base_url=BASE_URL) as client:
            return await client.codes.create_many_minimal([{"destinationUrl": "https://e.com/a"}])

    assert asyncio.run(run()) == minimal["data"]
    assert _sent(route).headers["prefer"] == "return=minimal"


def test_update_sends_only_what_was_passed(mock: respx.MockRouter) -> None:
    route = mock.patch(f"{BASE_URL}/codes/a%2Fb").mock(
        return_value=httpx.Response(200, json=_json("updateCode"))
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        client.codes.update("a/b", title=None, archived=True)
        with pytest.raises(ValueError, match="at least one field"):
            client.codes.update("a/b")
    assert json.loads(_sent(route).content) == {"title": None, "archived": True}


def test_missing_key_fails_before_any_request() -> None:
    with qrdx.Client(base_url=BASE_URL) as client, pytest.raises(qrdx.MissingAPIKeyError):
        client.codes.list()


def test_key_and_base_url_from_the_environment(
    mock: respx.MockRouter, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("QRDX_API_KEY", "qrdx_from_env")
    monkeypatch.setenv("QRDX_BASE_URL", "https://qrdx.example.org/api/v1/")
    route = mock.get("https://qrdx.example.org/api/v1/me").mock(
        return_value=httpx.Response(200, json=_json("getProfile"))
    )
    with qrdx.Client() as client:
        client.me()
    assert _sent(route).headers["authorization"] == "Bearer qrdx_from_env"


# Pagination


def test_codes_iter_follows_pages(mock: respx.MockRouter) -> None:
    code = _json("getCode")["data"]
    pages = [
        {"data": [code, code], "pagination": {"total": 5, "limit": 2, "offset": 0}},
        {"data": [code, code], "pagination": {"total": 5, "limit": 2, "offset": 2}},
        {"data": [code], "pagination": {"total": 5, "limit": 2, "offset": 4}},
    ]
    route = mock.get(f"{BASE_URL}/codes").mock(
        side_effect=[httpx.Response(200, json=page) for page in pages]
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        assert len(list(client.codes.iter(page_size=2))) == 5
    assert [dict(call.request.url.params)["offset"] for call in route.calls] == ["0", "2", "4"]


def test_async_iter_follows_pages(mock: respx.MockRouter) -> None:
    item = _json("listCommunityItems")["data"][0]
    pages = [
        {"data": [item], "pagination": {"total": 2, "limit": 1, "offset": 0}},
        {"data": [item], "pagination": {"total": 2, "limit": 1, "offset": 1}},
    ]
    mock.get(f"{BASE_URL}/community/items").mock(
        side_effect=[httpx.Response(200, json=page) for page in pages]
    )

    async def run() -> int:
        async with qrdx.AsyncClient(base_url=BASE_URL) as client:
            return len([item async for item in client.community.iter(page_size=1)])

    assert asyncio.run(run()) == 2


def test_scan_events_follow_next_before(mock: respx.MockRouter) -> None:
    analytics = _json("getCodeScans")["data"]
    event = {"scannedAt": "2026-11-01T10:00:00.000Z"}
    pages = [
        {"data": {**analytics, "events": [event, event], "nextBefore": "2026-11-01T09:00:00.000Z"}},
        {"data": {**analytics, "events": [event], "nextBefore": None}},
    ]
    route = mock.get(f"{BASE_URL}/codes/cm5code/scans").mock(
        side_effect=[httpx.Response(200, json=page) for page in pages]
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        assert len(list(client.codes.iter_scan_events("cm5code", range="7d"))) == 3
    assert dict(route.calls[1].request.url.params)["before"] == "2026-11-01T09:00:00.000Z"


# Errors and retries


@pytest.fixture
def no_sleep(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    waits: list[float] = []
    monkeypatch.setattr(qrdx.client.time, "sleep", waits.append)

    async def fake_sleep(delay: float) -> None:
        waits.append(delay)

    monkeypatch.setattr(qrdx.async_client.asyncio, "sleep", fake_sleep)
    return waits


@pytest.mark.parametrize(
    ("status", "component", "kind"),
    [
        (400, "Error400_ValidationError", qrdx.BadRequestError),
        (401, "Error401_Unauthorized_InvalidToken", qrdx.AuthenticationError),
        (402, "Error402_PlanRequired_LimitReached", qrdx.PaymentRequiredError),
        (403, "Error403_InsufficientScope_CodesRead", qrdx.PermissionDeniedError),
        (404, "Error404_NotFound", qrdx.NotFoundError),
        (409, "Error409_SlugTaken", qrdx.ConflictError),
        (413, "Error413_PayloadTooLarge", qrdx.PayloadTooLargeError),
        (415, "Error415_UnsupportedMediaType", qrdx.UnsupportedMediaTypeError),
        (422, "Error422_UnsafeDestination", qrdx.UnprocessableEntityError),
    ],
)
def test_errors_carry_the_api_code(
    status: int, component: str, kind: type[qrdx.APIError], mock: respx.MockRouter
) -> None:
    body = error_example(component)
    mock.get(f"{BASE_URL}/codes/x").mock(return_value=httpx.Response(status, json=body))
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client, pytest.raises(kind) as raised:
        client.codes.get("x")
    assert raised.value.status == status
    assert raised.value.code == body["code"]
    assert raised.value.message == body["message"]
    assert raised.value.body == body


def test_oauth_style_errors_keep_their_code(mock: respx.MockRouter) -> None:
    body = error_example("Error401_Unauthorized_InvalidToken_OAuth")
    mock.get(f"{BASE_URL}/me").mock(return_value=httpx.Response(401, json=body))
    with (
        qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client,
        pytest.raises(qrdx.AuthenticationError) as raised,
    ):
        client.me()
    assert raised.value.code == body["code"]


def test_429_is_retried_after_retry_after(mock: respx.MockRouter, no_sleep: list[float]) -> None:
    limited = httpx.Response(
        429, json=error_example("Error429_RateLimited"), headers={"Retry-After": "2"}
    )
    route = mock.get(f"{BASE_URL}/codes/x").mock(
        side_effect=[limited, httpx.Response(200, json=_json("getCode"))]
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        assert client.codes.get("x") == _json("getCode")["data"]
    assert route.call_count == 2
    assert no_sleep == [2.0]


def test_429_with_a_long_retry_after_is_raised_at_once(
    mock: respx.MockRouter, no_sleep: list[float]
) -> None:
    limited = httpx.Response(
        429,
        json=error_example("Error429_RateLimited"),
        headers={"Retry-After": "3600", "X-RateLimit-Limit": "1000"},
    )
    route = mock.get(f"{BASE_URL}/codes/x").mock(return_value=limited)
    with (
        qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client,
        pytest.raises(qrdx.RateLimitError) as raised,
    ):
        client.codes.get("x")
    assert route.call_count == 1
    assert no_sleep == []
    assert raised.value.retry_after == 3600
    assert raised.value.headers["x-ratelimit-limit"] == "1000"


def test_5xx_is_retried_with_backoff_then_raised(
    mock: respx.MockRouter, no_sleep: list[float]
) -> None:
    failing = httpx.Response(503, json=error_example("Error503_SlugUnavailable_Unavailable"))
    route = mock.get(f"{BASE_URL}/codes/x").mock(return_value=failing)
    with (
        qrdx.Client(FAKE_KEY, base_url=BASE_URL, max_retries=2) as client,
        pytest.raises(qrdx.InternalServerError),
    ):
        client.codes.get("x")
    assert route.call_count == 3
    assert len(no_sleep) == 2
    assert 1 <= no_sleep[0] <= 1.25
    assert 2 <= no_sleep[1] <= 2.5


def test_5xx_on_a_post_that_isnt_safe_to_repeat_is_not_retried(
    mock: respx.MockRouter, no_sleep: list[float]
) -> None:
    route = mock.post(f"{BASE_URL}/hooks").mock(
        return_value=httpx.Response(500, json=error_example("Error500_InternalError"))
    )
    with (
        qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client,
        pytest.raises(qrdx.InternalServerError),
    ):
        client.hooks.create("https://hooks.example.com/qrdx", ["scan.created"])
    assert route.call_count == 1
    assert no_sleep == []


def test_create_code_is_retried_with_the_same_idempotency_key(
    mock: respx.MockRouter, no_sleep: list[float]
) -> None:
    route = mock.post(f"{BASE_URL}/codes").mock(
        side_effect=[
            httpx.Response(500, json=error_example("Error500_InternalError")),
            httpx.Response(201, json=_json("createCodes", "201")),
        ]
    )
    with qrdx.Client(FAKE_KEY, base_url=BASE_URL) as client:
        client.codes.create("https://example.com")
    first, second = (call.request for call in route.calls)
    assert first.headers["idempotency-key"] == second.headers["idempotency-key"]
    assert len(no_sleep) == 1


def test_connection_errors_are_retried_then_raised(
    mock: respx.MockRouter, no_sleep: list[float]
) -> None:
    route = mock.get(f"{BASE_URL}/me").mock(side_effect=httpx.ConnectError("refused"))
    with (
        qrdx.Client(FAKE_KEY, base_url=BASE_URL, max_retries=1) as client,
        pytest.raises(qrdx.APIConnectionError),
    ):
        client.me()
    assert route.call_count == 2


def test_async_retries(mock: respx.MockRouter, no_sleep: list[float]) -> None:
    route = mock.get(f"{BASE_URL}/me").mock(
        side_effect=[
            httpx.Response(502, json={"code": "INTERNAL_ERROR", "message": "x", "status": 502}),
            httpx.Response(200, json=_json("getProfile")),
        ]
    )

    async def run() -> Any:
        async with qrdx.AsyncClient(FAKE_KEY, base_url=BASE_URL) as client:
            return await client.me()

    assert asyncio.run(run()) == _json("getProfile")["data"]
    assert route.call_count == 2
    assert len(no_sleep) == 1


def test_retry_after_as_an_http_date() -> None:
    assert _http.parse_retry_after("Wed, 21 Oct 2015 07:28:00 GMT") == 0
    assert _http.parse_retry_after("12") == 12
    assert _http.parse_retry_after("soon") is None


@pytest.fixture
def mock() -> Iterator[respx.MockRouter]:
    with respx.mock(assert_all_mocked=True, assert_all_called=False) as router:
        yield router
