# Installer CI build — status + 1.7.1 pre-flight checklist

## 1.7.0 build — DONE (2026-12-09)

- CI run 48380280038 (`gulf-windows-build`, workflow_dispatch) succeeded in ~6 min; draft-validation run 48380287862 green.
- Artifact: `GULF-POS-Setup.exe`, 147,592,167 bytes, version **1.7.0**, unsigned NSIS, built from 58f6f925.
- SHA256 `1ae96ebd3f9e919ab95b82e91529a1e3e98056e14743e6228779ead1a2a5823d`, verified against CI SHA256SUMS.txt.
- Delivery: Drive upload (web UI) to the GULF POS folder, shared viewer-only to zizoelabidy@gmail.com.

## Workflow facts (verified in `.github/workflows/gulf-windows-build.yml`)

- Trigger: `workflow_dispatch` only (manual) — no accidental builds.
- Runner: `windows-latest`, Node 22, 120-minute cap.
- Steps: `npm ci` → `npm run build:frontend` → `npm run build` → `electron-builder --win nsis --publish never` → SHA256 verify → artifact upload (`GULF-POS-Setup.exe` + `SHA256SUMS.txt`).
- Unsigned NSIS by design; SmartScreen warning documented in the install guide and FAQ.
- electron-builder config (package.json): productName `GULF POS`, appId `com.gulfcctv.gulfpos`, artifactName `GULF-POS-Setup.exe`.

## 1.7.1 pre-flight (spec prepared, NOT dispatched — awaits parent go-ahead)

- [ ] Parent go-ahead to dispatch.
- [ ] Version bump 1.7.0 → 1.7.1 (package.json) at build time.
- Delta vs 1.7.0, all already on integration/gulf-pos-1.7-review:
  - cloud-sync.ts hardening: `deleteCloudData` + `getDeletionRequestStatus` reject at entry with blocked 503 before mutating state.
  - main/index.ts: `screen.getPrimaryDisplay()` guarded for headless/E2E shims.
  - All 20 legacy-block suites green (were mid-migration at 1.7.0).
  - Docs: Arabic owner demo script, Arabic sample receipt PDFs, this checklist.
- [ ] Expected artifact: `GULF-POS-Setup-1.7.1-<sha>.exe`, unsigned (SmartScreen warning expected).
- [ ] Same delivery path: Drive folder, viewer-only share to zizoelabidy@gmail.com.

## After each build

- [ ] Download artifact, verify SHA256 against SHA256SUMS.txt.
- [ ] Run docs/guides/windows-first-install-test-plan.md on a real Windows machine (install, SmartScreen note, wizard, demo seed, order → KDS, print, backup).
- [ ] Screenshots from the demo dataset, labeled as demo data.

## Explicitly NOT in any build yet

- Merge to main, release tag, code signing, auto-update publishing (`--publish never`).
- Live Tap/delivery-app integrations (simulator-only), licence endpoint wiring for released builds (awaits owner confirmation).
