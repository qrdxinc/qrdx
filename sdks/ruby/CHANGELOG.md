# Changelog

## 0.0.1

The first version, not yet published.

- `Qrdx::Client` covers the 30 operations of the QRdx REST API, with keyword arguments, frozen `Data` answers that keep the API's hash, lazy `Enumerator`s over lists, one error class per status, and retries.
- `client.render`, `barcodes.render`, `barcodes.image` and `art.create_png` return images as bytes with their content type (`Qrdx::Image`).
- `Qrdx::Webhook` checks `X-QRdx-Signature`.
- RBS signatures in `sig/`, checked with Steep.
- Standard library only; Ruby 3.3 or later.
