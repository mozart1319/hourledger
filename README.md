# HourLedger — offline time tracker for freelancers

HourLedger is a billable-time tracker, deliberately different from a focus/Pomodoro timer such as FocusFlow: there are no presets, cycles or breaks. Instead, every block of work is logged against a client, project and task at an hourly rate, and becomes timesheet and invoice lines.

## Features
- Billable timer with client/project/task/rate/note; survives reload while running
- Manual entries (edit and delete), billable / non-billable flag
- Timesheet with client, date-range and text filters
- CSV export of the current filter, and a real Excel `.xlsx` workbook (generated locally in the browser, no library, no network): a Timesheet sheet plus an Invoice summary sheet
- Invoice summary grouped by client/project/task with period and client selection, currency choice ($ / € / £ / ¥), and a print view
- JSON backup export/import, sample entries, clear-all with confirmation
- Fully offline PWA: single-machine localStorage only, no account, no analytics, no tracking

## Run locally
Serve this folder over localhost or HTTPS (service workers do not run from `file://`):

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## Test
A Playwright smoke test exercises the live UI: timer start/stop with reload persistence, a manual entry with exact invoice math ($75.00/h × 1.5h = $112.50), edit, filter, CSV/XLSX/JSON download and re-import, and offline reload from the service-worker cache. It needs Playwright and a Chromium binary:

```sh
python3 -m http.server 8765   # from this folder, in one terminal
NODE_PATH=/home/user/workspace/focusflow-work/node_modules node ../tests/test-hourledger.js   # in another
```

`BASE_URL` overrides the base URL (default `http://127.0.0.1:8765/`). Downloads and screenshots are written to `../shots/` next to the test.

## Status — 31 Dec 2026
Built and deployed as a public web app at https://mozart1319.github.io/hourledger/ and exercised through the test above. Store name HourLedger reserved in Partner Center (Store ID 9NMQ8TRFJ0R2); MSIX built from windows/ with the reserved identity.

## Still required before Microsoft Store submission
1. Reserve the product name in Partner Center (availability unchecked) and complete the IARC age-rating questionnaire; collect the reserved Package Name / Publisher values.
2. Set pricing in Partner Center (working draft: USD 29.99 one-time lifetime (40% below the USD 49.99 lifetime anchor; supersedes the earlier USD 34.99 research-stage draft)) and confirm markets.
3. Package as MSIX with the reserved identity, reusing the proven self-build route from the FocusFlow pilot (GitHub Actions `windows-latest`, WebView2 host, `makeappx` + signing), install-test on Windows, then make the first submission from the web (the submission API cannot create an app or a first submission).
4. Later updates can prefer the official submission API once account eligibility is confirmed; any client secret must be stored only in Wallet, never in this repo or chat.

Privacy: see `PRIVACY.md`. Support: moozaa1319@gmail.com.
