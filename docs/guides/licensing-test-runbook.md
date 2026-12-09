# GULF POS licensing: test runbook

How to test the four licensing scenarios end to end: **activate**, **raise limit**, **revoke**, **forged key**.

Components under test:

- **POS client** (`main/services/licensing.ts`): verifies the `GPL1` key offline with the embedded issuer public key, binds the device through the activation service at install, then runs offline. 7-day grace waiting for first activation, 30-day re-check after that.
- **Activation service** (`license-server/`, Cloudflare Worker): live at `https://gulfpos-license.gulfteccctv.workers.dev`, D1 `gulfpos-licenses`. Stores only licence id, device fingerprint, first/last seen, app version. No customer or sales data.
- **Admin CLI** (`admin-app/license-admin.cjs`): issues keys and manages the service (devices, limits, revoke). Runs only on a GULF CCTV machine.

## Safety rules

1. **Never test with a real customer's key or lic_id.** Issue a dedicated test key (`--customer "TEST - runbook"`). Today there are no paying customers; keep this rule once there are.
2. **Secrets stay out of the repo and out of logs.** `GULF_LICENSE_ADMIN_TOKEN`, the issuer private key and the activation private key are never pasted into files, tickets or chat. The admin token is passed as an environment variable for the duration of the test only.
3. **No writes to production data you did not create.** Admin commands (`set-limit`, `revoke`, `free-device`) only ever target test lic_ids created for the runbook.
4. The repo is public. Screenshots and transcripts attached to reports must show test data only.

## Prerequisites

- Node 20+ for the CLI and the automated tests.
- For the live HTTP scenarios: `curl`, and the admin token in the environment:
  ```sh
  export GULF_LICENSE_SERVER_URL="https://gulfpos-license.gulfteccctv.workers.dev"
  export GULF_LICENSE_ADMIN_TOKEN="<from the GULF POS vault, session only>"
  ```
- A test key, issued on the admin machine:
  ```sh
  node admin-app/license-admin.cjs issue --customer "TEST - runbook" --type annual --days 30 --max-devices 1
  ```
  Note the `lic_id` (starts `GL-`). The key string itself is test data, not a secret.
- Two test "devices". A fingerprint is 32 lowercase hex characters; anything unique works:
  `DEV_A=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` `DEV_B=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`

## Level 1 — automated tests (run first, no network)

| Suite | Command | Covers |
|---|---|---|
| Worker core | `cd license-server && npm test` | activate, limit reached, re-activate idempotent, raise limit, revoke, forged key rejected, admin auth |
| POS client + service in-process | `node tests/run-electron-node-test.cjs tests/licensing-online.test.ts` | device limit counted by the service, receipts, 7-day no-internet grace, 30-day re-check, revoke, deactivate frees a slot |
| Offline keys and expiry | `node tests/run-electron-node-test.cjs tests/licensing.test.ts` | offline key verification, grace, forged/offline rejection |

All three must pass before the manual scenarios mean anything.

## Level 2 — manual scenarios against the live worker

Record actual results in the table at the bottom. `jq` is optional but convenient.

### Scenario A — activate

1. Health check: `curl -s $GULF_LICENSE_SERVER_URL/v1/health` → `{"ok":true}`.
2. Activate DEV_A:
   ```sh
   curl -s -X POST $GULF_LICENSE_SERVER_URL/v1/activate \
     -H 'content-type: application/json' \
     -d '{"key":"<TEST KEY>","fingerprint":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","app_version":"1.7.0"}'
   ```
   **Expect:** 200, a `receipt` starting `GPD1.`, `devices_used: 1`, `max_devices: 1`.
3. Re-activate the same device (idempotent reinstall): repeat step 2.
   **Expect:** 200, `devices_used` still `1` — a reinstall must not consume a second slot.
4. Activate DEV_B over the limit:
   same call with `"fingerprint":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"`.
   **Expect:** 403, `code: "limit"`, message mentions the limit and "contact GULF CCTV".
5. Check the admin view:
   ```sh
   node admin-app/license-admin.cjs devices --lic-id <GL-...>
   ```
   **Expect:** exactly one device (DEV_A), no override.

### Scenario B — raise limit

1. Raise the test licence to 2 devices:
   ```sh
   node admin-app/license-admin.cjs set-limit --lic-id <GL-...> --max-devices 2
   ```
   **Expect:** `{ ok: true }`.
2. Retry DEV_B activation (the call that failed in A4).
   **Expect:** 200, `devices_used: 2`, `max_devices: 2`. The service override wins over the limit baked into the key.
3. `devices --lic-id <GL-...>` → **Expect:** two devices, override shows `max_devices: 2`.
4. (Optional) Lower it back to 1 with `set-limit --max-devices 1`, then try a third fingerprint.
   **Expect:** 403 `limit`. Lowering the limit never kicks out already-registered devices; it only blocks new ones.

### Scenario C — revoke

1. Revoke the test licence:
   ```sh
   node admin-app/license-admin.cjs revoke --lic-id <GL-...>
   ```
   **Expect:** `{ ok: true }`.
2. Try to activate a fresh fingerprint `cccc...` (32 c's).
   **Expect:** 403, `code: "revoked"`, message "contact GULF CCTV".
3. Re-check an already-registered device (what the POS does every 30 days):
   ```sh
   curl -s -X POST $GULF_LICENSE_SERVER_URL/v1/check \
     -H 'content-type: application/json' \
     -d '{"key":"<TEST KEY>","fingerprint":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'
   ```
   **Expect:** 403 `revoked`. A revoked licence stops working at the next re-check even on a bound device. (The installed POS keeps its offline grace; revocation takes effect when the device next contacts the service.)
4. Unrevoke:
   ```sh
   node admin-app/license-admin.cjs unrevoke --lic-id <GL-...>
   ```
   Then repeat step 3. **Expect:** 200 with a fresh receipt.

### Scenario D — forged key

Each of these must be rejected. Use the `/v1/activate` call from A2, swapping only the key.

1. **Tampered payload:** take the test key, decode the middle segment, change `max_devices` from 1 to 99, re-encode, keep the original signature.
   **Expect:** 403, `code: "bad_signature"`. The Ed25519 signature no longer matches.
2. **Self-signed key:** generate a fresh Ed25519 keypair, sign a valid-looking payload with it.
   **Expect:** 403 `bad_signature`. Only the GULF CCTV issuer key is accepted.
3. **Garbage string:** `"key":"GPL1.notreal.nope"` → **Expect:** 400 `bad_key`.
4. **Missing fields:** a correctly signed payload with no `max_devices` (sign it on the admin machine by hand, or skip if not practical) → **Expect:** 400 `bad_key`.
5. **Wrong admin token:** call any `/v1/admin/*` endpoint with a wrong bearer token → **Expect:** 401 `unauthorized`.

### Client-side spot check (optional, dev build)

Point a dev build at the worker (`GULF_LICENSE_SERVER_URL`), enter the test key in Settings → License, and confirm: activation succeeds on device 1, the limit message appears on device 2, and the banner shows the grace state when offline. Not yet run on real Windows — treat as unverified until it is.

## Results table

| Step | Expected | Actual | Pass? |
|---|---|---|---|
| A2 activate device 1 | 200, receipt, used 1/1 | | |
| A3 re-activate same device | 200, still used 1 | | |
| A4 activate over limit | 403 `limit` | | |
| B2 activate after raise | 200, used 2/2 | | |
| C2 activate while revoked | 403 `revoked` | | |
| C3 re-check while revoked | 403 `revoked` | | |
| C4 re-check after unrevoke | 200 | | |
| D1 tampered payload | 403 `bad_signature` | | |
| D2 self-signed key | 403 `bad_signature` | | |
| D3 garbage key | 400 `bad_key` | | |
| D5 wrong admin token | 401 `unauthorized` | | |

## Cleanup

- Free the test devices and revoke the test key when done:
  `node admin-app/license-admin.cjs revoke --lic-id <GL-...>` and `free-device --lic-id <GL-...> --fingerprint <fp>` for each test fingerprint.
- `unset GULF_LICENSE_ADMIN_TOKEN`.
- Delete the test key line from any notes. The issued-key registry on the admin machine (`admin-app/keys/issued-licenses.jsonl`, mode 0600, never committed) can keep the record for audit.

## Verification status (as of 9 Dec 2026)

- Worker core unit tests and POS client online-licensing tests pass on the integration branch.
- A staging end-to-end run of all four scenarios passed on 30 Nov 2026 against a throwaway worker (since deleted).
- The production worker is live, but the manual Level 2 scenarios above have **not** been run against it, and no released build points at it yet.
