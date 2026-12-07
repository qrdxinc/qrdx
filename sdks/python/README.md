# qrdx

QRdx QR codes for Python. `qrdx` draws codes on your machine in [QRdx](https://qrdx.dev)'s styles, with no network call, and wraps the [QRdx REST API](https://qrdx.dev/docs/developers/rest-api) for dynamic codes, scans, webhooks and the styles it doesn't draw itself.

```bash
pip install qrdx          # SVG output and the API client
pip install "qrdx[png]"   # adds PNG output
```

Python 3.10 or later. The only dependency is [httpx](https://www.python-httpx.org/); the `png` extra adds [resvg-py](https://pypi.org/project/resvg-py/).

## Draw a code

```python
import qrdx

code = qrdx.QR(
    "https://example.com/menu",
    body_pattern="rounded",
    corner_eye_pattern="leaf",
    corner_eye_dot_pattern="leaf",
    fg_color="#1d4ed8",
    margin=2,
)
code.save("menu.svg")
code.save("menu.png", width=1024)  # needs qrdx[png]
print(code.version, code.level)    # 3 H
```

The design goes in as snake_case keyword arguments, as a dict in the engine's camelCase JSON shape (a design saved from the QRdx editor or the API), or both. `svg()` returns the same bytes the JavaScript engine writes for that design; `png(width)` draws it with resvg; `matrix` is the symbol as rows of booleans.

What draws locally is parity tier T1 of the [conformance corpus](https://github.com/qrdxinc/qrdx/tree/main/sdks/conformance): every dot pattern, eye frame and eye centre, per-eye colours and shapes, solid colours and linear and radial gradients, the rounded background, `module_scale`, and a centre logo with its clear space and error correction budget. This release passes all 240 T1 cases of the corpus from engine 0.0.69, SVG byte for byte.

Frames, circle and heart codes, halo, shadow, palettes, angular gradients, image fills, finishes and art are drawn by the API: a design that uses one raises `qrdx.UnsupportedLocally`, and `qrdx.Client().render(value, design)` draws it.

## Call the API

```python
import qrdx

with qrdx.Client() as client:  # api_key=... or QRDX_API_KEY
    code = client.codes.create("https://example.com/menu", title="Spring menu")
    print(code["shortLink"])
    client.codes.update(code["id"], destination_url="https://example.com/autumn")
    for each in client.codes.iter():
        print(each["title"], each["scanCount"])
```

`qrdx.Client` and `qrdx.AsyncClient` cover every endpoint of the API: codes, scans, path aliases, hooks, themes, barcodes, community items, conversions, AI art and `GET /qr` (`client.render`). Responses are typed dicts (`qrdx.types`). Errors raise a subclass of `qrdx.APIError` with the API's error `code`. `429` answers, and `5xx` answers to requests that are safe to repeat, are retried, honouring `Retry-After`. `base_url=` (or `QRDX_BASE_URL`) points the client at a self-hosted deployment.

`client.codes.create_many(codes)` creates up to 1,000 codes in one request and returns each in full. `client.codes.create_many_minimal(codes)` sends `Prefer: return=minimal` and returns a `CodeSummary` per code instead: `id`, `slug`, `shortLink`, `defaultShortLink`, `nfcLink`, `destinationUrl`, `title`, `status` and `createdAt`, without the design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry.

## Verify webhooks

```python
from qrdx import webhooks

event = webhooks.construct_event(raw_body, request.headers["X-QRdx-Signature"], secret)
```

`verify()` raises `webhooks.InvalidSignatureError` when the signature doesn't match or is more than five minutes old.

## Command line

```bash
python -m qrdx "https://qrdx.dev" -o qr.png --size 1024 --body rounded --fg "#1d4ed8"
```

## More

- Docs: https://qrdx.dev/docs/developers/sdks/python
- Source and issues: https://github.com/qrdxinc/qrdx (`sdks/python`)
- License: MIT. The encoder is Project Nayuki's QR Code generator library (MIT), see `THIRD_PARTY_NOTICES.md`.
