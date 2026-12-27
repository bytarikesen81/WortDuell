# WortDuell MVC 0.2.0

A German–Turkish vocabulary duel extracted from Mehmet Emir Esen's single-file prototype. Developed by Tarık Esen and Mehmet Emir Esen.

## Local development

Use Node.js 22 or 24. From the repository root, run `npm --prefix web start`; from `web/`, run `npm start`. On Windows, `web/runserver.bat` starts the same server. Open http://127.0.0.1:8080/ and stop the process with Ctrl+C.

Set `PORT` to use another port. In PowerShell, for example: `$env:PORT='8187'`, followed by `npm.cmd --prefix web start`. Use `npm.cmd` when the execution policy blocks `npm.ps1`; changing the system policy is unnecessary. Do not stop another process merely because it occupies port 8080.

No build or dependency installation is required. Serve ES modules and JSON over HTTP; opening index.html through `file://` is insufficient.

## Tests

Run `npm --prefix web test` from the repository root or `npm test` inside `web/`. Tests cover data, answer validation, the game engine, HTTP delivery, simulated UI/session flows, and legacy protocol compatibility. Simulated networking does not establish real multiplayer acceptance.

The optional `tests/e2e/smoke.py` script requires an existing Python Playwright/Chromium installation. With the development server running, execute `python tests/e2e/smoke.py` from `web/`; set `PORT` if needed. It blocks external requests and disables speech recognition. Installing browser tooling is a separate environment setup step.

See [the initial test record](res/docs/initial-test.md), [local verification](res/docs/local-verification-2026-12-26.md), and [the language policy](res/docs/language-policy.md).

## Architecture and compatibility

HTML/CSS/Vanilla JavaScript ES modules implement MVC without a framework. See [the module guide](res/docs/architecture.md). Internal technical names and documentation are English; interface text and linguistic content remain unchanged. Serialization adapters preserve the existing network, JSON, URL, and storage formats.

## Static hosting

Keep the relative positions of `index.html`, `src/`, `data/`, and `res/assets/`. The development server is local-only; it is not a production server and currently serves the existing HTML/JS/CSS/JSON resources. Paths are relative for GitHub Pages subdirectories. Deployment is not part of local verification.

The original Google Fonts, PeerJS, and MQTT connections remain. The home screen attempts to reach external presence services. Online play and speech recognition depend on browser support, permissions, and network access.
