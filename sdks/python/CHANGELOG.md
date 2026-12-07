# Changelog

## 0.0.1

The first version, not yet on PyPI.

- `qrdx.QR` draws QR codes in pure Python as SVG and, with the `png` extra, PNG: parity tier T1 of the conformance corpus from engine 0.0.69, all 240 cases, SVG byte for byte.
- `qrdx.Client` and `qrdx.AsyncClient` cover the 30 operations of the QRdx REST API.
- `qrdx.webhooks` verifies `X-QRdx-Signature`.
- `python -m qrdx` draws a code from the command line.
