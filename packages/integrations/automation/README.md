# Zapier and Make app definitions

These JSON files are templates for publishing official QRdx apps on Zapier
and Make. They are not published from this repository.

## What they call

Triggers (`new_scan`, `new_form_response`, `scan_milestone`):

- Subscribe: `POST /v1/hooks/triggers/{trigger}` with `target_url`
- Sample: `GET /v1/hooks/triggers/{trigger}`
- Unsubscribe: `DELETE /v1/hooks/triggers/{trigger}/{id}`

The same subscriptions also work through `POST /v1/hooks` with `event` set
to `scan.created`, `form.submitted` or `scan.milestone`.

Actions:

- `POST /v1/actions/create_dynamic_code`
- `POST /v1/actions/update_dynamic_code`
- `POST /v1/actions/generate_qr_image`

Authenticate with a workspace API key (`Authorization: Bearer qrdx_…`).
Triggers need the Business plan.

## Publishing (outside this repository)

1. Zapier: create an app in the [Zapier Developer Platform](https://developer.zapier.com/),
   import `zapier-app.json` (or recreate the triggers and actions from it),
   add the QRdx logo, and submit the app for review.
2. Make: create an app in the [Make Developer Hub](https://www.make.com/en/help/apps/app-builder),
   recreate the webhooks and modules from `make-app.json`, and submit it
   for review.

Until those listings are live, people can still connect Zapier and Make
with a Catch Hook / Custom webhook, as the integrations catalogue describes.
