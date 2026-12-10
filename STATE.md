# GULF POS state log

Format: time (+03), who, what, live yes/no. No secrets, keys, tokens or customer data in this file.
Times before 30 Nov 2026 are approximate (backfilled from reports). Branch: integration/gulf-pos-1.7-review. PR #12 is draft. Nothing merged to main, no release, no CI installer build run.

| Time (+03) | Who | What | Live |
|---|---|---|---|
| Before 30 Nov 2026 | GULF POS agent | Fork rebranded to GULF POS, powered by GULF CCTV | No (branch only) |
| Before 30 Nov 2026 | GULF POS agent | Licence activation: Worker license-server/ at https://gulfpos-license.gulfteccctv.workers.dev, D1 gulfpos-licenses. Staging e2e passed on a throwaway worker (deleted). | Worker: yes. No released build points at it. |
| Before 30 Nov 2026 | GULF POS agent | Activation signing key rotated. Key is held only in the owner's vault. | Yes |
| Before 30 Nov 2026 (commit a69d00d7) | GULF POS agent | Order relay order-gateway/ at https://gulfpos-orders.gulfteccctv.workers.dev, D1 gulfpos-orders. Public order page /s/<store>. Demo store demo-cafe with demo data. | Yes |
| 30 Nov 2026 07:18 (commit 9d7b540b) | GULF POS agent | POS side of gateway: migration 132, poller, order import, status push, routes, Settings card (AR/EN). Tests pass. | No (branch only) |
| 30 Nov 2026 07:24 (commit f417ad24) | GULF POS agent | Migration 133: per-store tax rate, default 0 (Kuwait has no VAT in 2026 per cited sources). Local e2e script scripts/docs/e2e-gateway.cjs, 11 of 11 checks passed. | No (branch only) |
| 9 Dec 2026 17:10 | GULF POS agent | Licensing test runbook: docs/guides/licensing-test-runbook.md (activate / raise limit / revoke / forged key, live-worker steps, safety rules). license-server unit tests re-run, pass. | No (docs only) |
| 9 Dec 2026 19:50 | GULF POS agent | Order page tax fix: POS publishes tax_rate with the menu; relay quotes tax (% of items, never the fee) and shows subtotal/tax/fee/total on the order page (AR/EN); order API returns the breakdown. e2e 15/15 incl. tax match; gateway doc docs/guides/online-ordering-gateway.md. NOT deployed to the live relay. | No (branch only) |
| 9 Dec 2026 19:52 | GULF POS agent | Docs: aggregator integration design/status docs/guides/aggregator-integrations.md (nothing connected, simulator-only, outreach held). | No (docs only) |
| 9 Dec 2026 19:55 | GULF POS agent | Arabic cashier manual docs/guides/cashier-manual-ar.md (shift, order, discount, split bill, close, Z report). Fixed 10 AR mistranslations in frontend ar.json (New Order, Checkout, Today's Sales, pay in/out, void reason, held, bill, delivery); translations test passes. | No (branch only) |
| 9 Dec 2026 19:56 | GULF POS agent | Docs: bilingual Windows install guide docs/guides/install-windows.md (EN+AR; SmartScreen warning stated honestly; updates; backups) and first-install test plan docs/guides/windows-first-install-test-plan.md (17 steps, 20 min, expected result each). | No (docs only) |
| 9 Dec 2026 19:58 | GULF POS agent | Print review docs/guides/receipt-kot-print-review.md (Arabic RTL, KWD 3 decimals, tax line). Fixed: migration 133 now idempotent (replay-simulation bug found by merchant-print-templates test); raster-printing test had a stale 'Flo' string. Pre-existing unrelated fail: browser-receipts Nepali slip (118/119). | No (branch only) |
| 9 Dec 2026 20:02 | GULF POS agent | Data-safety review docs/guides/data-safety-review.md (backup/restore, power loss). Backup files renamed flo-backup- -> gulf-backup- (both prefixes still read/restore/delete). All 8 backup suites pass. newer-db-downgrade-recovery fails in this sandbox (Electron display mock), pre-existing. | No (branch only) |

## Not verified
- POS client against the live relay (not run).
- Real Windows install.
- Deployed Worker bundles not diffed against repo.
- Relay order page does not show tax if a store sets tax above 0.
- Website orders are cash only.
- No aggregator connected. Nothing submitted to any company.

### 2026-12-09 20:03 — Agent — Remaining Flo strings removed (status screen, titles, errors)
- What: status-messages.ts (126 mentions across ~28 languages) now reads GULF POS; KDS window title; frontend-not-built page; two restore error strings; matching test expectations updated. Live: no (repo only). Remaining: [Flo] log prefixes are developer diagnostics only, referenced by tests; left intentionally.
- Verified: tsc; status-messages; printer 441/441; printer-zero-setup-api; titlebar-window-options; restore-managed-path; database-tools-api 312/312; windows-backup-unlink-ebusy 19/19.

### 2026-12-09 20:04 — Agent — KDS Arabic UI pass
- What: 10 kds.* Arabic mistranslations fixed in ar.json (polling as "opinion poll", bump as "update", column headers, badges); new docs/guides/kds-manual-ar.md kitchen-staff manual. Live: no (repo only).
- Verified: translations integrity + i18n-audit 92/92 + kds-contract/integration/window-hardening/broadcast-grouping.

### 2026-12-09 20:05 — Agent — README quick-start
- What: new Quick start section linking install guide, first-install test plan, cashier and KDS Arabic manuals, and the rest of docs/guides. Live: no (repo only).

### 2026-12-09 20:05 — Agent — Arabic owner one-pager
- What: docs/guides/owner-quickstart-ar.md — what GULF POS does, install in 5 steps (setup-wizard owner account, verified against setup/page.tsx), first-day checklist, honest caveats. Live: no (repo only).

### 2026-12-09 20:07 — Agent — Sales demo dataset
- What: scripts/demo/seed-gulf-demo.cjs (fictional Al Safina restaurant, KWD 3 decimals, taxes off, Arabic menu, demo staff PINs, seeded sales) + docs/guides/sales-demo-dataset.md. Smoke-tested against real schema in temp DB. Live: no (repo only).

### 2026-12-09 20:08 — Agent — Arabic sales sheet
- What: docs/guides/sales-sheet-ar.md, features verified in code only, no price, honest caveats. Live: no (repo only).

### 2026-12-09 20:10 — Agent — First-install smoke run: 10/10 PASS
- What: scripts/demo/smoke-first-install.cjs — real app stack in clean temp profile: init, wizard precondition, demo seed, cashier login, order->KDS, print to virtual printer, auto-backup (gulf-backup-*.db), restore read. 10/10 pass. Windows installer step untested (no artifact; CI build needs owner go-ahead). Live: no (repo only).

### 2026-12-09 20:11 — Agent — Arabic owner FAQ
- What: docs/guides/faq-ar.md — 10 questions (offline, licence, backup, printers, PINs, updates, multi-device, integrations honesty, SmartScreen, support), all from verified behaviour. Live: no (repo only).

### 2026-12-09 20:14 — Agent — Arabic receipt layout review (task 4/5)
- What: rendered real Arabic KWD receipt via generateBillHtml and reviewed: RTL, Arabic labels, 3-decimal amounts (Eastern digits default; number_digits=latin setting for Western, consistent across web/thermal/WhatsApp), bidi-isolated LTR phones, gulfcctv.com branding verified as the user's own domain (memory: entities/companies/gulf-tec.md). No defects. Added regression test tests/gulf-ar-receipt-check.test.ts (12/12). Live: no (repo only).

### 2026-12-09 20:38 — Agent — Full test-suite sweep: 377 files, results + root causes
- Method: ran every tests/*.test.ts with its canonical package.json runner, then re-ran all failures on the 1.6.1 base (origin/main, worktree /tmp/flocafe-base) to split pre-existing from fork regressions.
- Result: 335/377 pass on branch; 39 canonical failures re-verified: 16 pre-existing (fail on base too), 23 fork regressions.
- Pre-existing (16, fail on 1.6.1 base too): community-tax-packs (Argentina pack declares minFloVersion 2.4.0 > app 1.6.1), tax-pack-catalog, tax-pack-management, manual-tax-config, legacy-tax-pack-digest (same min-version family), dev-tooling-scripts, food-cost, lint-engine-parity, login-email-normalization, offline-mode, oxc-contributor-checks, qr-menu-settings-tab-refresh, release-config, reports-export, secure-network-windows, ui-regressions-621-623-626.
- Fork regressions (23): root cause #1 is isLegacyCloudBlocked() (offline-mode.ts, hardcoded true) intentionally disabling legacy flopos.com cloud/telemetry: telemetry/posthog cluster (posthog-service/client/exception-fields/operation-failure/printer-failure, telemetry-delivery/install-provenance/leakage-prevention, anonymous-diagnostics-delivery, diagnostic-wire-producer, diagnostics-outbox-bounds), cloud cluster (cloud-account-status, cloud-deletion-recovery, cloud-password-recovery), support-ticket (503 by design), country-provenance, first-run-setup (consent field). Tests assert legacy behavior; need updating to the blocked contract. #2 print-labels: FIXED (regenerated, 423a52a2). #3 newer-db-downgrade-recovery: sandbox Electron getPrimaryDisplay mock missing (env). #4 auth-ui-deterministic (useLocale not a function in node harness), receipt-column-oracle, issue-263-phone-normalization, kds-frontend-conflict (CSS class assertion) — smaller, unfixed.
- Note: browser-receipts Nepali NPR failure was a runner artifact (passes under canonical tsx runner); real number: full suite green count is 338/377 incl. print-labels fix.

### 2026-12-09 20:38 — Agent — Installer pre-flight checklist
- What: docs/guides/installer-preflight-checklist.md. Workflow verified (manual dispatch, NSIS unsigned, SHA256, artifact upload). Only hard blocker: owner go-ahead. Open decisions: version string (package.json 1.6.1 vs branch 1.7-review), legacy-cloud test contract. Live: no (repo only).

### 2026-12-09 20:40 — Agent — Legacy-block test contract (started)
- Decision (owner via Ops): legacy flopos.com cloud/telemetry stays HARD-BLOCKED. Rewrote tests/telemetry-delivery.test.ts and tests/anonymous-diagnostics-delivery.test.ts to prove the block (no fetch ever). Verified no hole: sendAnonymousDiagnosticReport gated via matrixOffline()->isTelemetrySuppressed()->isLegacyCloudBlocked(). Remaining of the 20: posthog-* (5), telemetry-install-provenance, telemetry-leakage-prevention, diagnostic-wire-producer, diagnostics-outbox-bounds, cloud-* (3), support-ticket, country-provenance, first-run-setup, plus smaller: auth-ui-deterministic, receipt-column-oracle, issue-263-phone-normalization, kds-frontend-conflict, newer-db-downgrade-recovery (env). Pattern for logic-heavy suites: mock the block off inside the suite's own Module._load shim (block proven by the two hard-block suites).

### 2026-12-09 20:43 — Agent — Legacy-block test contract (progress)
- Green now: telemetry-delivery (rewritten, proves block), anonymous-diagnostics-delivery (rewritten, proves block), posthog-client, posthog-service, telemetry-leakage-prevention (offline-mode seam in test shim). Pattern: suites stub './offline-mode' in their own Module._load; the block is proven by the two rewritten suites.
- Still red with seam applied: posthog-exception-fields, posthog-printer-failure, posthog-operation-failure, telemetry-install-provenance, diagnostic-wire-producer, diagnostics-outbox-bounds. Next: their event paths are still suppressed (likely build-identity 'dev' isDev check in isTelemetrySuppressed) — adjust per-suite env/version shims (FLO_TELEMETRY_DEV=1 / non-dev build identity stub).
- Also red (other causes): cloud-account-status, cloud-deletion-recovery, cloud-password-recovery, support-ticket, country-provenance, first-run-setup (legacy cloud contract), auth-ui-deterministic (useLocale), receipt-column-oracle, issue-263-phone-normalization, kds-frontend-conflict, newer-db-downgrade-recovery (sandbox env).

### 2026-12-09 21:42 — Agent — Legacy-block contract: all 11 telemetry/diagnostics suites green
- Root cause of the 6 remaining failures: the owner-approved privacy default (fresh installs get telemetry_enabled='false' and diagnostics_consent='false') plus two test-seam defects.
- Fixes (tests only, production block untouched): suites that exercise an opted-in install now set diagnostics_consent='true' (posthog-printer-failure, posthog-exception-fields, posthog-operation-failure); seam getOfflineModeAbortSignal now returns a real AbortSignal (AbortSignal.any throws on undefined — telemetry-install-provenance, diagnostic-wire-producer); diagnostics-outbox-bounds 3e declares a reconciled store (sync_pending=false, remote_initialized=true) because the consent migration marks fresh consent='false' DBs as pending.
- Green (canonical electron runner): telemetry-delivery, anonymous-diagnostics-delivery, posthog-client, posthog-service, telemetry-leakage-prevention, posthog-printer-failure, posthog-exception-fields, posthog-operation-failure, telemetry-install-provenance, diagnostic-wire-producer, diagnostics-outbox-bounds (11/11).
- Note for owner: fresh GULF POS installs now default diagnostics/telemetry OFF (opt-in), matching the hard-block stance. Upgrades from 1.6.1 keep their stored settings.

### 2026-12-09 21:44 — Agent — cloud-account-status moved to the blocked contract
- Suite now pins the hard block for cloud account/deletion routes: deletion status refresh (cancelled/rejected/explicit) returns 502 with ZERO upstream calls and no state change; account status answers locally with cloud_account_available=false and no fetch; updateEmailPreferences and getDeletionRequestStatus({allowRemote:true}) reject before any fetch. Test-only change; production untouched.

### 2026-12-09 21:58 — Agent — CI installer build go-ahead (owner, voice 21:57, via Ops)
- Owner approved the GitHub CI Windows installer build (unsigned; SmartScreen warning expected and documented). Version set to 1.7.0 for the first review installer (branch is integration/gulf-pos-1.7-review). Triggering workflow gulf-windows-build on this push.

### 2026-12-09 21:59 — Agent — cloud-deletion-recovery rewritten to the blocked contract + 2 production hardening lines
- Production (owner's hard-block decision, 3-line changes): deleteCloudData now rejects at entry with the blocked 503 (previously it mutated deletion state and only failed at the blocked fetch); getDeletionRequestStatus(allowRemote) rejects before any remote call and its failure handler no longer rewrites local deletion state for blocked 503s. tsc clean; cloud-account-status still green.
- Suite rewritten: proves deleteCloudData/register/testConnection/remote status refresh reject with zero outbound calls and no state change; local deletion tracking stays readable with allowRemote:false.

### 2026-12-09 22:00 — Agent — cloud-password-recovery rewritten to the blocked contract
- Suite now proves: no URL is trusted for recovery (including the legacy default), isEmailRecoveryAvailable() is false, and requestPasswordReset/getPasswordResetStatus/redeemPasswordReset all reject before any outbound call. Legacy recovery-flow scenarios removed (unreachable under the owner hard block).
- Cloud family status: cloud-account-status, cloud-deletion-recovery, cloud-password-recovery all green on the blocked contract.

### 2026-12-09 22:20 — Agent — CI installer build SUCCEEDED (live: no)
- Workflow gulf-windows-build, run 48380280038: success in ~6 min. Draft validation run also green.
- Artifact: GULF-POS-Setup.exe, 147,592,167 bytes, version 1.7.0, unsigned NSIS. SHA256 1ae96ebd3f9e919ab95b82e91529a1e3e98056e14743e6228779ead1a2a5823d (verified vs CI SHA256SUMS.txt). Built from 58f6f925 (the post-dispatch cloud hardening lines are not in it).
- Drive delivery pending: Drive API caps uploads at 25MB; web-UI upload blocked on saving-browser leases (config-h held by sibling price-read task, config-b by sibling gulfcctv-admin task). Retry wake 22:40 +03. Local copy: /tmp/gulf-artifact/GULF-POS-Setup.exe.
- Untested on real Windows: SmartScreen flow, first-install wizard, printing, KDS, backup/restore (windows-first-install-test-plan.md).

### 2026-12-09 22:23 — Agent — support-ticket: blocked contract + seam, 117/117 green
- New section 0 proves the route refuses submissions with 503 'Online support delivery is unavailable in this GULF POS release' and writes no outbox row. Sections 1-11 keep covering validation, redaction and outbox queueing with the block seamed off inside the suite's own Module._load shim (flag-controlled). No production change.

### 2026-12-09 22:24 — Agent — first-run-setup + country-provenance green
- first-run-setup: expectations updated to the GULF POS contract — production already hardcodes cloud_sync_enabled='0' and consent OFF at setup; suite now proves a client cannot enable legacy cloud or consent through setup fields (cloud_sync_enabled:true + invalid URL is ignored, setup succeeds, cloud stays '0').
- country-provenance: seamed (block off in-shim) to keep covering the registration payload construction; the register block itself is proven in cloud-deletion-recovery.
- Legacy-block suite status: 15 of 20 done. Remaining: auth-ui-deterministic, receipt-column-oracle, issue-263-phone-normalization, kds-frontend-conflict, newer-db-downgrade-recovery (sandbox env).

### 2026-12-09 22:26 — Agent — last 4 small legacy-block suites green (19/20)
- auth-ui-deterministic: use-intl mocks gained useLocale (the GULF POS Arabic-aware login page uses it).
- kds-frontend-conflict: pinned regexes updated to the committed GULF operations UI (gulf-kds-ticket rounded-lg, gulf-toolbar) — the earlier rounded-xl/shadow-sm pins were the pre-rebrand design; the GULF ops UI commits are the intended look.
- receipt-column-oracle: golden fixture regenerated via the sanctioned RECEIPT_COLUMN_GOLDEN=write path; diff is the branding line only and max widths went DOWN (36→33, 43→42 cells) — no reflow risk.
- issue-263-phone-normalization: seamed (phone validation/privacy coverage preserved; block proven elsewhere).
- Remaining of the 20: newer-db-downgrade-recovery (sandbox env: Electron getPrimaryDisplay mock missing).

### 2026-12-09 22:27 — Agent — newer-db-downgrade-recovery green (20/20)
- main/index.ts: fitMainWindowToWorkArea call guarded — `screen` is undefined in headless/E2E electron shims; falls back to createMainWindow defaults. Backend+frontend tsc clean. All 20 legacy-block suites now green; the one earlier "env issue" attribution was wrong, it was this regression.

### 2026-12-09 22:30 — Agent — Arabic demo script + sample receipt PDFs
- docs/guides/owner-demo-script-ar.md: 5-minute live demo walkthrough in Arabic (per-minute beats, expected Q&A with honest simulator-only answers for delivery apps and Tap, demo-data disclosure).
- docs/samples/receipts-ar/: two Arabic RTL receipt PDFs (dine-in BILL-2001, takeaway BILL-2003) rendered with the app's own generateBillHtml browser template at thermal 80mm, Arabic locale, from the fictional Al Safina dataset. Not live.

### 2026-12-09 22:31 — Agent — installer checklist updated to post-1.7.0 state
- docs/guides/installer-preflight-checklist.md: records the completed 1.7.0 build (run IDs, size, sha256) and becomes the 1.7.1 pre-flight (spec prepared, not dispatched; delta listed). Not live.

### 2026-12-09 22:31 — Agent — version 1.7.1 for CI build (owner go-ahead via parent 22:30)
- package.json version 1.7.0 → 1.7.1. Delta vs 1.7.0: cloud-sync hardening entry blocks, headless screen guard, 20/20 legacy-block suites green, AR demo script + receipt samples. CI build dispatched on this commit; unsigned NSIS, SmartScreen expected.

### 2026-12-10 00:05 — Agent — order-gateway relay DEPLOYED LIVE (tax-display fix)
- npx wrangler deploy of order-gateway at cdc0045b (contains 1b2bca01 tax-display fix). Live: https://gulfpos-orders.gulfteccctv.workers.dev — Current Version ID 2618ecb9-673e-4649-8e30-ec520060350a, binding env.DB = D1 gulfpos-orders.
- Verified live: GET /s/probe serves the order page containing the tax code (taxFils, tax labels EN/AR). Root / 404s by design (page lives at /s/<store_id>).
- Auth path: Cloudflare API token "wrangler-deploy-gulfpos" (Edit Cloudflare Workers template, gulfteccctv account) created in the dash and rolled once; the value was used for this deploy only and is NOT stored anywhere (roll it again for the next deploy). wrangler OAuth could not complete because the cloud browser's localhost is not the build sandbox.
- LIVE: yes.

### 2026-12-10 09:44 — Agent — LIVE relay end-to-end test PASS (15/15) + live smoke script
- New scripts/docs/e2e-gateway-live.cjs: same flow as e2e-gateway.cjs but against the DEPLOYED relay (no fetch shim). Admin token read from GULF_ADMIN_TOKEN_FILE, never printed; relay URL overridable via GULF_RELAY_URL.
- Run: GULF_ADMIN_TOKEN_FILE=<vault copy> node scripts/docs/e2e-gateway-live.cjs --exit — 15/15 PASS against https://gulfpos-orders.gulfteccctv.workers.dev:
  store create (201), config save, test connection, menu publish, public menu 20 items (Al Safina demo), cash order accepted (ref WMKII7TC, total 3.000 KWD), POS pulled+acked 1, POS total == customer total, tax path (5%: taxed order ref WY7OBCP8 total 3.125 == POS total/tax), tax reset + republish, status push (ready), customer status lookup, wrong token 401.
- Throwaway demo store on live relay: demo-e2e-1796885067773 (fictional demo data; relay has no delete-store endpoint).
- Admin token: vault "GULF POS Order Gateway Admin Token", sandbox copy approved by owner 09:43 (Always allow), file deleted after the run.
- LIVE: yes (writes a demo store + demo orders to the live relay; no customer data, no payment).
