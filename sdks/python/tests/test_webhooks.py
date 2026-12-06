"""``qrdx.webhooks`` against vectors computed with the docs' own JavaScript check.

The headers below come from running ``isFromQRdx`` in
``apps/docs/content/docs/webhooks.mdx`` (Node's ``createHmac``) on these
bodies, secrets and timestamps; it accepted each one 10 s after signing and
refused it 301 s after, or with another secret.
"""

from __future__ import annotations

import pytest

from qrdx import webhooks

VECTORS = [
    (
        '{"id":"evt_cm3x8c1a20001","type":"code.created","created_at":"2026-10-31T09:30:00.000Z","data":{"code":{"id":"cm3x7q2l40000"}}}',
        "whsec_test_4f1c",
        1793431800,
        "t=1793431800,v1=f90833848035708059c3c8d1a7bb3b1130b4c3fb6aa60322498eb5deb6674219",
    ),
    (
        '{"type":"form.submitted","data":{"name":"Zoë – café ☕","emoji":"🎉"}}',  # noqa: RUF001
        "s3cr3t",
        1793431860,
        "t=1793431860,v1=e231d40a7baee06a8227ce873c7f4f39c070bf976424dac44500c38a2ae29505",
    ),
    (
        "",
        "x",
        1700000000,
        "t=1700000000,v1=a2f1c2cbe7f3c35379fc5782d5d52ee02fac3f454edfa656544d35ab3910cdf9",
    ),
]


@pytest.mark.parametrize(("body", "secret", "timestamp", "header"), VECTORS)
def test_sign_matches_the_docs(body: str, secret: str, timestamp: int, header: str) -> None:
    assert webhooks.sign(body.encode(), secret, timestamp) == header


@pytest.mark.parametrize(("body", "secret", "timestamp", "header"), VECTORS)
def test_verify_accepts_the_docs_vectors(
    body: str, secret: str, timestamp: int, header: str
) -> None:
    webhooks.verify(body.encode(), header, secret, now=timestamp + 10)
    webhooks.verify(body, header, secret, now=timestamp + 10)
    assert webhooks.is_valid(body.encode(), header, secret, now=timestamp + 10)


@pytest.mark.parametrize(("body", "secret", "timestamp", "header"), VECTORS)
def test_verify_refuses_what_the_docs_refuse(
    body: str, secret: str, timestamp: int, header: str
) -> None:
    with pytest.raises(webhooks.InvalidSignatureError, match="tolerance"):
        webhooks.verify(body.encode(), header, secret, now=timestamp + 301)
    with pytest.raises(webhooks.InvalidSignatureError, match="doesn't match"):
        webhooks.verify(body.encode(), header, secret + "x", now=timestamp + 10)
    assert not webhooks.is_valid(body.encode() + b" ", header, secret, now=timestamp + 10)


def test_tolerance_is_configurable() -> None:
    body, secret, timestamp, header = VECTORS[0]
    webhooks.verify(body, header, secret, tolerance=600, now=timestamp + 500)
    with pytest.raises(webhooks.InvalidSignatureError):
        webhooks.verify(body, header, secret, tolerance=60, now=timestamp + 61)


@pytest.mark.parametrize(
    "header", [None, "", "v1=abc", "t=abc,v1=abc", "t=0,v1=abc", "t=1793431800", "garbage"]
)
def test_malformed_headers_are_refused(header: str | None) -> None:
    with pytest.raises(webhooks.InvalidSignatureError):
        webhooks.verify(VECTORS[0][0], header, VECTORS[0][1], now=VECTORS[0][2])


def test_empty_secret_is_refused() -> None:
    body, _, timestamp, header = VECTORS[0]
    with pytest.raises(webhooks.InvalidSignatureError, match="secret"):
        webhooks.verify(body, header, "", now=timestamp)


def test_spaces_in_the_header_are_allowed() -> None:
    body, secret, timestamp, header = VECTORS[0]
    spaced = header.replace(",", ", ")
    webhooks.verify(body, spaced, secret, now=timestamp)


def test_construct_event_returns_the_parsed_body() -> None:
    body, secret, timestamp, header = VECTORS[0]
    event = webhooks.construct_event(body.encode(), header, secret, now=timestamp)
    assert event["type"] == "code.created"
    assert event["data"]["code"]["id"] == "cm3x7q2l40000"


def test_sign_then_verify_with_the_current_time() -> None:
    header = webhooks.sign(b'{"id":"evt_1"}', "secret")
    webhooks.verify(b'{"id":"evt_1"}', header, "secret")


def test_any_v1_signature_may_match() -> None:
    # QRdx's own check (apps/app/lib/events/signature.ts) accepts the header
    # when any of its v1 values matches, e.g. while a secret is rotated
    body, secret, timestamp, header = VECTORS[0]
    good = header.split(",")[1]
    webhooks.verify(body, f"t={timestamp},v1={'0' * 64},{good}", secret, now=timestamp)
    webhooks.verify(body, f"t={timestamp},{good},v1={'0' * 64}", secret, now=timestamp)


@pytest.mark.parametrize("signature", ["é" * 64, chr(0xDCFF) * 64, chr(0xD800) * 64, "ü"])
def test_non_ascii_signatures_are_refused_not_raised(signature: str) -> None:
    body, secret, timestamp, _ = VECTORS[0]
    header = f"t={timestamp},v1={signature}"
    with pytest.raises(webhooks.InvalidSignatureError, match="doesn't match"):
        webhooks.verify(body, header, secret, now=timestamp)
    assert not webhooks.is_valid(body, header, secret, now=timestamp)


# Fullwidth digits, which Python's int() would read
FULLWIDTH = "".join(chr(0xFF10 + int(digit)) for digit in "1793431800")


@pytest.mark.parametrize("stamp", ["+1793431800", "1793_431_800", FULLWIDTH, " "])
def test_timestamps_must_be_plain_digits(stamp: str) -> None:
    body, secret, timestamp, header = VECTORS[0]
    with pytest.raises(webhooks.InvalidSignatureError, match="timestamp"):
        webhooks.verify(body, header.replace(f"t={timestamp}", f"t={stamp}"), secret, now=timestamp)
