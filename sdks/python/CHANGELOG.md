# Changelog

## 0.0.1

The first version, not yet on PyPI.

- `qrdx.QR` draws QR codes in pure Python as SVG and, with the `png` extra, PNG: parity tier T1 of the conformance corpus from engine 0.0.69, all 240 cases, SVG byte for byte.
- `qrdx.Client` and `qrdx.AsyncClient` cover the 30 operations of the QRdx REST API.
- `codes.create_many_minimal()` sends `Prefer: return=minimal` and returns a `CodeSummary` per code, the 9 fields the API sends then. `codes.create()` and `codes.create_many()` have no `minimal` option: they always return full codes.
- `qrdx.webhooks` verifies `X-QRdx-Signature`.
- `python -m qrdx` draws a code from the command line.
