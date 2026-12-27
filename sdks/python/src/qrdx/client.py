"""``qrdx.Client``: the QRdx REST API, synchronous (httpx)."""

from __future__ import annotations

import time
from collections.abc import Iterator, Mapping, Sequence
from types import TracebackType
from typing import Any, TypeVar

import httpx

from . import _api
from ._api import UNSET
from ._http import (
    DEFAULT_MAX_RETRIES,
    DEFAULT_MAX_RETRY_WAIT,
    DEFAULT_TIMEOUT,
    Config,
    Image,
    Page,
    Request,
    build,
    finish,
    retry_delay,
)
from .errors import APIConnectionError
from .types import (
    AgeGate,
    ArtResult,
    Barcode,
    BarcodeFormat,
    BarcodeImageType,
    BrandKit,
    Code,
    CodeInput,
    CodeSummary,
    CommunityItem,
    CommunityItemDetail,
    CommunityItemType,
    Conversion,
    CreatedHook,
    Deleted,
    HealthIssueType,
    HealthReport,
    HealthSeverity,
    Hook,
    HookEvent,
    LinkPreview,
    PathAlias,
    Profile,
    QRImageFormat,
    ScanAnalytics,
    ScanEvent,
    ScanRange,
    Theme,
    WebhookEvent,
)

T = TypeVar("T")


class Client:
    """The QRdx API (https://qrdx.dev/docs/developers/rest-api).

    ``api_key`` is an API key (``qrdx_…``) or an OAuth access token; it
    defaults to ``QRDX_API_KEY``. ``base_url`` points at a self-hosted
    deployment (``QRDX_BASE_URL``, else ``https://api.qrdx.dev/v1``).
    429 answers, and 5xx answers to requests that are safe to repeat, are
    retried ``max_retries`` times, honouring ``Retry-After`` up to
    ``max_retry_wait`` seconds.

    >>> with Client() as client:
    ...     code = client.codes.create("https://example.com/menu", title="Menu")
    """

    def __init__(
        self,
        api_key: str | None = None,
        *,
        base_url: str | None = None,
        timeout: float | httpx.Timeout = DEFAULT_TIMEOUT,
        max_retries: int = DEFAULT_MAX_RETRIES,
        max_retry_wait: float = DEFAULT_MAX_RETRY_WAIT,
        headers: Mapping[str, str] | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._config = Config.make(api_key, base_url, timeout, max_retries, max_retry_wait, headers)
        self._owns_http = http_client is None
        self._http = http_client or httpx.Client(timeout=timeout)
        self.codes = Codes(self)
        self.aliases = Aliases(self)
        self.conversions = Conversions(self)
        self.hooks = Hooks(self)
        self.actions = Actions(self)
        self.themes = Themes(self)
        self.barcodes = Barcodes(self)
        self.community = Community(self)
        self.art = Art(self)

    def _send(self, request: Request[T]) -> T:
        method, url, headers, params, body = build(self._config, request)
        timeout = request.timeout if request.timeout is not None else self._config.timeout
        attempt = 0
        while True:
            try:
                response = self._http.request(
                    method, url, headers=headers, params=params, json=body, timeout=timeout
                )
            except httpx.TransportError as error:
                delay = retry_delay(self._config, request, attempt, None)
                if delay is None:
                    raise APIConnectionError(f"{method} {url}: {error}") from error
            else:
                if response.status_code < 400:
                    return finish(request, response)
                delay = retry_delay(self._config, request, attempt, response)
                if delay is None:
                    return finish(request, response)
            time.sleep(delay)
            attempt += 1

    def render(
        self,
        value: str,
        design: Mapping[str, Any] | None = None,
        /,
        *,
        format: QRImageFormat = "svg",
        item: str | None = None,
        frame: str | None = None,
        frame_text: str | None = None,
        logo_icon: str | None = None,
        logo_file_id: str | None = None,
        engine_defaults: bool = True,
        **props: Any,
    ) -> Image:
        """A QR code drawn by the API (``GET /qr``): every style, every format.

        Use it for designs ``qrdx.QR`` doesn't draw locally (frames, circle
        and heart codes, palettes, finishes, logo icons) and for formats it
        doesn't write (WebP, GIF, BMP, ICO, TIFF, EPS). The design goes in
        ``style`` as JSON: a dict in the API's camelCase shape, snake_case
        keyword arguments, or both. Fields the design leaves out take the
        engine's defaults (circle dots, gear eyes, circle centres, margin 0,
        level Q), as ``qrdx.QR`` draws them; pass ``engine_defaults=False``
        to leave them to the API's own (square shapes, margin 4). With
        ``item``, no defaults are sent: ``style`` wins over the item, so only
        the fields you give change its design. No key is needed, except for
        ``logo_file_id``.
        """
        return self._send(
            _api.render(
                value,
                design,
                props,
                format=format,
                item=item,
                frame=frame,
                frame_text=frame_text,
                logo_icon=logo_icon,
                logo_file_id=logo_file_id,
                engine_defaults=engine_defaults,
            )
        )

    def me(self) -> Profile:
        """The user the key or token acts for (``GET /me``)."""
        return self._send(_api.me())

    def close(self) -> None:
        if self._owns_http:
            self._http.close()

    def __enter__(self) -> Client:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        self.close()


class _Resource:
    def __init__(self, client: Client) -> None:
        self._client = client

    def _send(self, request: Request[T]) -> T:
        return self._client._send(request)  # pyright: ignore[reportPrivateUsage]


class Codes(_Resource):
    """Dynamic codes: ``client.codes``."""

    def list(
        self,
        *,
        status: str | None = None,
        q: str | None = None,
        limit: int | None = None,
        offset: int | None = None,
    ) -> Page[Code]:
        """One page of codes (``GET /codes``): ``status`` is active (default), archived or all."""
        return self._send(_api.list_codes(status, q, limit, offset))

    def iter(
        self, *, status: str | None = None, q: str | None = None, page_size: int = 100
    ) -> Iterator[Code]:
        """Every code, page by page."""
        offset = 0
        while True:
            page = self.list(status=status, q=q, limit=page_size, offset=offset)
            yield from page.data
            if not page.data or not page.has_more:
                return
            offset += len(page.data)

    def create(
        self,
        destination_url: str,
        *,
        title: str | None = UNSET,
        style: Mapping[str, Any] | None = UNSET,
        domain_id: str | None = UNSET,
        slug: str | None = UNSET,
        link_preview: LinkPreview | Mapping[str, Any] | None = UNSET,
        age_gate: AgeGate | Mapping[str, Any] | None = UNSET,
        idempotency_key: str | None = None,
    ) -> Code:
        """Creates a dynamic code (``POST /codes``). Its ``shortLink`` is what the QR code encodes.

        ``link_preview`` is the card chat and social apps show when the short
        link is shared (``title``, ``description``, ``image``). ``age_gate`` is
        a screen before the code opens that asks the visitor's age, shows a
        notice they accept, or both (Pro and Business; its keys are the API's,
        such as ``underAgeUrl``). Each call sends an ``Idempotency-Key``
        (``idempotency_key``, or a new UUID), so a retry after a timeout returns
        the code the first try made.
        """
        return self._send(
            _api.create_code(
                destination_url,
                title,
                style,
                domain_id,
                slug,
                idempotency_key,
                link_preview,
                age_gate,
            )
        )

    def create_many(
        self, codes: Sequence[CodeInput | Mapping[str, Any]], *, idempotency_key: str | None = None
    ) -> list[Code]:
        """Creates up to 1,000 codes in one request, all or nothing (Pro)."""
        return self._send(_api.create_codes(codes, idempotency_key))

    def create_many_minimal(
        self, codes: Sequence[CodeInput | Mapping[str, Any]], *, idempotency_key: str | None = None
    ) -> list[CodeSummary]:
        """``create_many`` with ``Prefer: return=minimal``: a ``CodeSummary`` per code.

        Each summary has the code's id, links, destination, title, status and
        creation time, without its design or scans, so a large batch answers
        faster and stays under the 4 MB a response can carry. ``get`` returns
        a code in full.
        """
        return self._send(_api.create_codes_minimal(codes, idempotency_key))

    def get(self, code_id: str) -> Code:
        return self._send(_api.get_code(code_id))

    def update(
        self,
        code_id: str,
        *,
        destination_url: str = UNSET,
        title: str | None = UNSET,
        style: Mapping[str, Any] = UNSET,
        domain_id: str | None = UNSET,
        slug: str = UNSET,
        link_preview: LinkPreview | Mapping[str, Any] | None = UNSET,
        age_gate: AgeGate | Mapping[str, Any] | None = UNSET,
        archived: bool = UNSET,
        kind: str = UNSET,
        page_id: str = UNSET,
        page: Mapping[str, Any] = UNSET,
        precise_location: bool = UNSET,
    ) -> Code:
        """Changes a code (``PATCH /codes/{id}``): only the fields you pass are sent.

        ``link_preview`` replaces the whole card and ``age_gate`` the whole
        gate; None removes either.
        """
        fields = _api.fields(
            destinationUrl=destination_url,
            title=title,
            style=style,
            domainId=domain_id,
            slug=slug,
            linkPreview=link_preview,
            ageGate=age_gate,
            archived=archived,
            kind=kind,
            pageId=page_id,
            page=page,
            preciseLocation=precise_location,
        )
        return self._send(_api.update_code(code_id, fields))

    def delete(self, code_id: str) -> Deleted:
        return self._send(_api.delete_code(code_id))

    def scans(
        self,
        code_id: str,
        *,
        range: ScanRange | None = None,
        limit: int | None = None,
        before: str | None = None,
    ) -> ScanAnalytics:
        """Scan analytics for a range (``GET /codes/{id}/scans``); ``limit`` > 0 adds individual scans."""
        return self._send(_api.code_scans(code_id, range, limit, before))

    def health(
        self,
        *,
        type: HealthIssueType | None = None,
        severity: HealthSeverity | None = None,
        limit: int | None = None,
    ) -> HealthReport:
        """The workspace's live codes that won't work for someone scanning them, the
        worst and most scanned first (``GET /health``), from QRdx's last checks: the
        request never visits a destination. ``limit`` is 1 to 500 (100 by default)."""
        return self._send(_api.code_health(type, severity, limit))

    def iter_scan_events(
        self, code_id: str, *, range: ScanRange | None = None, page_size: int = 500
    ) -> Iterator[ScanEvent]:
        """Every individual scan in the range, newest first, following ``nextBefore``."""
        before: str | None = None
        while True:
            result = self.scans(code_id, range=range, limit=page_size, before=before)
            yield from result.get("events", [])
            before = result.get("nextBefore")
            if not before:
                return


class Aliases(_Resource):
    """Path aliases: old links on a code's custom domain (``client.aliases``)."""

    def list(self, code_id: str) -> list[PathAlias]:
        return self._send(_api.list_aliases(code_id))

    def add(self, code_id: str, path: str) -> PathAlias:
        """Makes ``path`` (such as ``/r/abc``) on the code's custom domain open the code."""
        return self._send(_api.add_alias(code_id, path))

    def delete(self, code_id: str, alias_id: str) -> Deleted:
        return self._send(_api.delete_alias(code_id, alias_id))


class Conversions(_Resource):
    """Conversion tracking (Business): ``client.conversions``."""

    def create(
        self,
        *,
        sid: str | None = None,
        code: str | None = None,
        name: str | None = None,
        value: float | str | None = None,
        currency: str | None = None,
        id: str | None = None,
        metadata: Mapping[str, Any] | None = None,
    ) -> Conversion:
        """Reports a conversion (``POST /conversions``) by the scan's ``sid`` or the code id as ``code``.

        With your own ``id`` (an order id), a repeat is ignored and answered
        with ``duplicate: true``, so the call is retried on a server error.
        """
        return self._send(_api.create_conversion(sid, code, name, value, currency, id, metadata))


class Hooks(_Resource):
    """REST hooks: event subscriptions (``client.hooks``)."""

    def list(self) -> list[Hook]:
        return self._send(_api.list_hooks())

    def create(self, target_url: str, events: Sequence[HookEvent]) -> CreatedHook:
        """Subscribes ``target_url`` to ``events``. The response's ``secret`` is shown only once."""
        return self._send(_api.create_hook(target_url, events))

    def get(self, hook_id: str) -> Hook:
        return self._send(_api.get_hook(hook_id))

    def delete(self, hook_id: str) -> None:
        return self._send(_api.delete_hook(hook_id))

    def samples(self, event: HookEvent) -> list[WebhookEvent]:
        """Sample payloads of ``event``, shaped like real deliveries (``GET /hooks/sample``)."""
        return self._send(_api.hook_samples(event))

    def trigger_samples(self, trigger: str) -> list[WebhookEvent]:
        """Sample payloads for a named Zapier or Make trigger."""
        return self._send(_api.trigger_samples(trigger))

    def subscribe_trigger(self, trigger: str, target_url: str) -> CreatedHook:
        """Subscribes ``target_url`` to one named trigger. The ``secret`` is shown only once."""
        return self._send(_api.subscribe_trigger(trigger, target_url))

    def unsubscribe_trigger(self, trigger: str, hook_id: str) -> None:
        """Unsubscribes a named trigger."""
        return self._send(_api.unsubscribe_trigger(trigger, hook_id))


class Actions(_Resource):
    """Zapier and Make actions (``client.actions``)."""

    def run(self, action: str, body: Mapping[str, Any]) -> Any:
        """Runs one named action (``POST /actions/{action}``)."""
        return self._send(_api.run_action(action, body))


class Themes(_Resource):
    """Saved themes (``client.themes``)."""

    def list(self) -> list[Theme]:
        return self._send(_api.list_themes())

    def get(self, theme_id: str) -> Theme:
        return self._send(_api.get_theme(theme_id))

    def brand_kit(self) -> BrandKit:
        """The workspace Brand Kit (``GET /brand-kit``)."""
        return self._send(_api.get_brand_kit())


class Barcodes(_Resource):
    """Barcodes: images (no key) and saved barcodes (``client.barcodes``)."""

    def render(
        self,
        format: BarcodeFormat,
        data: str,
        *,
        type: BarcodeImageType | None = None,
        fg: str | None = None,
        bg: str | None = None,
        scale: int | None = None,
        height: float | None = None,
        quiet_zone: int | None = None,
        text: bool | None = None,
        rotate: int | None = None,
        method: str = "GET",
    ) -> Image:
        """A barcode image, no key needed: ``GET /barcode``, or ``POST /barcode`` with
        ``method="POST"``, which keeps ``data`` out of URLs and logs (and isn't cached)."""
        return self._send(
            _api.render_barcode(
                format, data, type, fg, bg, scale, height, quiet_zone, text, rotate, method
            )
        )

    def list(
        self,
        *,
        status: str | None = None,
        q: str | None = None,
        format: BarcodeFormat | None = None,
        folder_id: str | None = None,
        limit: int | None = None,
        offset: int | None = None,
    ) -> Page[Barcode]:
        """One page of saved barcodes: ``status`` is active (default) or trash."""
        return self._send(_api.list_barcodes(status, q, format, folder_id, limit, offset))

    def iter(
        self,
        *,
        status: str | None = None,
        q: str | None = None,
        format: BarcodeFormat | None = None,
        folder_id: str | None = None,
        page_size: int = 100,
    ) -> Iterator[Barcode]:
        """Every saved barcode, page by page."""
        offset = 0
        while True:
            page = self.list(
                status=status,
                q=q,
                format=format,
                folder_id=folder_id,
                limit=page_size,
                offset=offset,
            )
            yield from page.data
            if not page.data or not page.has_more:
                return
            offset += len(page.data)

    def create(
        self,
        format: BarcodeFormat,
        value: str,
        *,
        title: str | None = UNSET,
        options: Mapping[str, Any] = UNSET,
        folder_id: str | None = UNSET,
    ) -> Barcode:
        return self._send(_api.create_barcode(format, value, title, options, folder_id))

    def get(self, barcode_id: str) -> Barcode:
        return self._send(_api.get_barcode(barcode_id))

    def update(
        self,
        barcode_id: str,
        *,
        title: str | None = UNSET,
        format: BarcodeFormat = UNSET,
        value: str = UNSET,
        options: Mapping[str, Any] = UNSET,
        folder_id: str | None = UNSET,
    ) -> Barcode:
        fields = _api.fields(
            title=title, format=format, value=value, options=options, folderId=folder_id
        )  # pyright: ignore[reportPrivateUsage]
        return self._send(_api.update_barcode(barcode_id, fields))

    def delete(self, barcode_id: str) -> Deleted:
        """Moves a saved barcode to the trash."""
        return self._send(_api.delete_barcode(barcode_id))

    def image(
        self, barcode_id: str, *, type: BarcodeImageType | None = None, scale: int | None = None
    ) -> Image:
        """A saved barcode's image (``GET /barcodes/{id}/image``)."""
        return self._send(_api.barcode_image(barcode_id, type, scale))


class Community(_Resource):
    """Community frames, themes and templates, no key needed (``client.community``)."""

    def list(
        self,
        *,
        type: CommunityItemType | None = None,
        q: str | None = None,
        tag: str | None = None,
        limit: int | None = None,
        offset: int | None = None,
    ) -> Page[CommunityItem]:
        return self._send(_api.list_community(type, q, tag, limit, offset))

    def iter(
        self,
        *,
        type: CommunityItemType | None = None,
        q: str | None = None,
        tag: str | None = None,
        page_size: int = 50,
    ) -> Iterator[CommunityItem]:
        offset = 0
        while True:
            page = self.list(type=type, q=q, tag=tag, limit=page_size, offset=offset)
            yield from page.data
            if not page.data or not page.has_more:
                return
            offset += len(page.data)

    def get(self, item_id: str) -> CommunityItemDetail:
        """One item, such as ``frame:wifi-card``; render a frame or theme with ``client.render(..., item=…)``."""
        return self._send(_api.get_community_item(item_id))


class Art(_Resource):
    """AI QR art (``client.art``). Each image uses one credit of the workspace's monthly allowance."""

    def _fields(self, **fields: Any) -> dict[str, Any]:
        names = {"negative_prompt": "negativePrompt"}
        return {names.get(key, key): value for key, value in fields.items()}

    def create(
        self,
        *,
        text: str | None = None,
        code: str | None = None,
        prompt: str | None = None,
        negative_prompt: str | None = None,
        visibility: int | None = None,
        creativity: int | None = None,
        seed: int | None = None,
        reference: str | None = None,
        mode: str | None = None,
        style: str | None = None,
        photo: str | None = None,
    ) -> ArtResult:
        """Paints a QR code into AI artwork (``POST /art``): ``data.imageUrl`` is a PNG data URL."""
        fields = self._fields(
            text=text,
            code=code,
            prompt=prompt,
            negative_prompt=negative_prompt,
            visibility=visibility,
            creativity=creativity,
            seed=seed,
            reference=reference,
            mode=mode,
            style=style,
            photo=photo,
        )
        return self._send(_api.create_art(fields))

    def create_png(
        self,
        *,
        text: str | None = None,
        code: str | None = None,
        prompt: str | None = None,
        negative_prompt: str | None = None,
        visibility: int | None = None,
        creativity: int | None = None,
        seed: int | None = None,
        reference: str | None = None,
        mode: str | None = None,
        style: str | None = None,
        photo: str | None = None,
    ) -> Image:
        """The same artwork as ``create``, as PNG bytes (``POST /art?format=png``)."""
        fields = self._fields(
            text=text,
            code=code,
            prompt=prompt,
            negative_prompt=negative_prompt,
            visibility=visibility,
            creativity=creativity,
            seed=seed,
            reference=reference,
            mode=mode,
            style=style,
            photo=photo,
        )
        return self._send(_api.create_art_png(fields))
