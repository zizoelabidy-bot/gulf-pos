# Installer CI build — pre-flight checklist

Everything needed to start the `gulf-windows-build` GitHub Actions workflow the moment the owner says go. Status as of 2026-12-09.

## Workflow facts (verified in `.github/workflows/gulf-windows-build.yml`)

- Trigger: `workflow_dispatch` only (manual) — no accidental builds.
- Runner: `windows-latest`, Node 22, 120-minute cap.
- Steps: `npm ci` → `npm run build:frontend` → `npm run build` → `electron-builder --win nsis --publish never` → SHA256 verify → artifact upload (`GULF-POS-Setup.exe` + `SHA256SUMS.txt`).
- Unsigned NSIS installer by design; SmartScreen warning is documented in the install guide and FAQ.
- electron-builder config (package.json): productName `GULF POS`, appId `com.gulfcctv.gulfpos`, artifactName `GULF-POS-Setup.exe`.

## Ready (verified)

- [x] Workflow file exists and is syntactically valid; manual trigger only.
- [x] Frontend build (`build:frontend`) green locally; backend `npm run build` (tsc) green.
- [x] Full test-suite sweep done: 338/377 green, all failures root-caused (STATE.md 2026-12-09 20:38). None block the installer: failures are the intentional legacy-cloud block contract, the pre-existing tax-pack min-version family, and sandbox-env issues.
- [x] Install guide (EN/AR) + first-install test plan written (docs/guides/).
- [x] Smoke runner proves the app stack end-to-end on a clean profile (10/10).
- [x] Branding: no user-visible "Flo" in app surfaces; licence file exception documented.
- [x] No secrets in repo; token handling via vault only.

## Open before/at build (decisions, not blockers)

- [ ] **Owner go-ahead** — the only hard blocker (owner's rule).
- [ ] **Version string**: package.json says `1.6.1`; the review branch is named `1.7-review`. Decide the version the first review installer carries (bump to 1.7.0 or keep 1.6.1) — one-line change, do at build time.
- [ ] **Legacy cloud/telemetry tests**: 20 suites still assert the legacy flopos.com contract that `isLegacyCloudBlocked()` intentionally disables. Not a build blocker, but CI test steps (if added later) would fail until the suites are updated to the blocked contract.

## After the build (already prepared)

- [ ] Download artifact, verify SHA256 against SHA256SUMS.txt.
- [ ] Run docs/guides/windows-first-install-test-plan.md on a real Windows machine (install, SmartScreen note, wizard, demo seed, order → KDS, print, backup).
- [ ] Screenshots from the demo dataset, labeled as demo data.

## Explicitly NOT in this build

- Merge to main, release tag, code signing, auto-update publishing (`--publish never`).
- Live Tap/delivery-app integrations (simulator-only), licence endpoint wiring for released builds (awaits owner confirmation).
