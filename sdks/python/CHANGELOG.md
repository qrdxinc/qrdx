# Changelog

## Unreleased

- `ScanRange` has `"6m"`, six calendar months: all of the Free plan's scan history.
- `codes.create(link_preview=…)`, `codes.update(link_preview=…)` and `CodeInput`'s `link_preview`: the card chat and social apps show when a code's short link is shared (`LinkPreview`: `title`, `description`, `image`); `Code` has `linkPreview`. `link_preview=None` in an update removes it.
- `codes.create(age_gate=…)`, `codes.update(age_gate=…)` and `CodeInput`'s `age_gate` (Pro and Business): a screen before a code opens that asks the visitor's age (`AgeGateAge`, answered `"yes-no"` or `"birth-date"`: `AgeGateAnswer`), shows a notice they accept (`AgeGateNotice`, with `AgeGateCheckbox` and `AgeGateLeave`), or both (`AgeGate`); `Code` has `ageGate`. `age_gate=None` in an update removes it.
- `client.codes.health(type=, severity=, limit=)` (`GET /health`, `getCodeHealth`), sync and async, returns a `HealthReport`: the workspace's live codes that won't work for someone scanning them, each `HealthIssue` with its `severity`, `message`, `scans30d` and the dashboard link that fixes it. `HealthIssueType` and `HealthSeverity` type the filters.
- `qrdx.QR` draws half a surrogate pair (an emoji cut in two, such as `"\ud83d"`) as U+FFFD, like the engine, instead of raising `UnicodeEncodeError`.
- `ENGINE_VERSION` is `"0.0.70"`: the conformance corpus of engine 0.0.70, whose cases are byte for byte those of 0.0.69's (only the version in `manifest.json` changed).

## 0.0.1

The first version, not yet on PyPI.

- `qrdx.QR` draws QR codes in pure Python as SVG and, with the `png` extra, PNG: parity tier T1 of the conformance corpus from engine 0.0.69, all 240 cases, SVG byte for byte.
- `qrdx.Client` and `qrdx.AsyncClient` cover the 30 operations of the QRdx REST API.
- `codes.create_many_minimal()` sends `Prefer: return=minimal` and returns a `CodeSummary` per code, the 9 fields the API sends then. `codes.create()` and `codes.create_many()` have no `minimal` option: they always return full codes.
- `qrdx.webhooks` verifies `X-QRdx-Signature`.
- `python -m qrdx` draws a code from the command line.
