# GULF POS

**Enterprise Restaurant Point of Sale & Management System**

Powered by GULF CCTV, Smart System Solutions. Contact: +965 6776 6846 (phone and WhatsApp), gulfteccctv@gmail.com.

Windows desktop, offline-first POS for restaurants, cafes and fast food. Arabic and English with full RTL support, Kuwaiti Dinar (3 decimals), thermal printing, kitchen display (KDS), tables, inventory, purchasing, delivery management and LAN multi-device mode.

## Status
- Installers are review builds and are not code-signed, so Windows SmartScreen shows a warning.
- Delivery-app integrations and the Tap card terminal are tested with simulators only. Live connections are not verified.
- Releases: https://github.com/zizoelabidy-bot/gulf-pos/releases
- Release notes: `docs/release-notes/`

## Quick start

New to GULF POS? These guides get a restaurant from box to first day:

1. [Install on Windows](docs/guides/install-windows.md) — step-by-step installer guide (English + العربية).
2. [First-install test plan](docs/guides/windows-first-install-test-plan.md) — 20-minute check that everything works on a new machine.
3. [دليل الكاشير](docs/guides/cashier-manual-ar.md) — cashier manual in Arabic.
4. [دليل شاشة المطبخ](docs/guides/kds-manual-ar.md) — kitchen display (KDS) manual in Arabic.

More in `docs/guides/`: receipt/KOT print review, data safety (backup/restore), licensing test runbook, online ordering gateway, delivery-app aggregators.

## Development
```
npm ci
npm run build
(cd frontend && NEXT_BUILD_MODE=desktop npx next build)
```
Windows builds run through the `gulf-windows-build` GitHub Actions workflow.

## Licensing
GULF POS licence keys are signed offline with the GULF CCTV issuer key and verified inside the app. See `docs/gulf-local-first-release.md`.

Open-source licence texts are in [LICENSE](LICENSE) and [OPEN_SOURCE_LICENSES.md](OPEN_SOURCE_LICENSES.md), and ship with the installer under `licenses/`.
