# GULF POS 1.7.0 (draft, not released)

Status: review branch only. Not merged to main. Not run on a real Windows PC.

## Changes (from PRs #10 and #11)
- Delivery webhooks: signature checked on the raw body before mapping; bad totals, currency or prices rejected.
- Integration "test" reports configuration only, never claims live connection.
- Integration credential key protected by the OS secure store. Old plaintext credentials must be re-entered.
- Tap SmartPOS: simulator only. Live charges are blocked until certified with a real Tap merchant account.
- Licenses: stricter validation. New keys must be bound to a device fingerprint (pending owner confirmation).
- Legacy GULF POS cloud sync and telemetry are off.
- Separate Administration Center app: license issuing and a local, encrypted customer/subscription/KWD receipt ledger (manual records).
- New corporate sky-blue and navy interface.

## Known limits
- No ledger backup/export yet in the Administration Center.
- Auto-update is not active (no latest.yml published).
- Deactivation receipts are claims, reviewed manually.
- Delivery-app and Tap live connections untested.
