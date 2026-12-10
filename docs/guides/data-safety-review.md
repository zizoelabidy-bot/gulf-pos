# Data-safety review: backups, restore, power loss

Review of GULF POS data safety for a single-PC restaurant install, 9 Dec 2026. Branch: integration/gulf-pos-1.7-review.

## What protects the data today

**Backup**

- Automatic daily backup: checked at app start and close (skipped if the newest is under 1 hour old), keeps the newest 5, stored in `Documents/GULF POS/Backups` so files survive an uninstall. Not encrypted — the PC itself must stay private.
- Manual full backup from Settings → Backup & Data (users, PINs, settings, orders, products, history), plus an optional Google Drive copy for off-machine protection.
- Safety backups are created automatically before every migration and before every restore.

**Restore**

- Restore works from the managed backup list (Settings → Backup & Data) with schema-version checks: a backup from a newer app version is refused with a clear dialog, and compatible older backups are offered instead.
- A successful restore keeps the replaced database as a pre-restore safety copy, so a mistaken restore can be undone.
- Managed-path checks block restoring files outside the backup folder, symlink tricks included.

**Power loss mid-order**

- The database runs SQLite in WAL mode (`synchronous = NORMAL`). An order is written inside one transaction, so a crash or power cut can never leave half an order: it is either fully saved or not there at all.
- On the next start, SQLite replays or discards the journal automatically; migrations run only after an automatic pre-migration backup.
- What power loss costs: items typed but not yet sent live only in the screen's memory and are gone. Every sent order, payment and shift record is on disk.
- One honest limit: with `synchronous = NORMAL`, a power cut at the exact moment of a write can in rare cases roll back the most recent seconds of committed work. This is the standard SQLite trade-off for a responsive till; the daily backup bounds the worst case to one day.

## Fixed during this review

- **Backup files no longer carry the old "flo-backup-" name.** New backups (daily, manual export, pre-restore, pre-migration, schema-repair) are named `gulf-backup-*`. Every reader (list, restore, delete, managed-path check, safety copies) accepts both prefixes, so all backups made before this change still list, restore and delete exactly as before.

## Test evidence

Passed with the rename: local-backup, backup-restore 10/10, backup-restore-production, restore-managed-path, database-tools-api 312/312, windows-backup-unlink-ebusy 19/19, google-drive, kds-window-hardening.

## Known pre-existing issue (environment, not this branch)

- newer-db-downgrade-recovery fails in this Linux sandbox with `getPrimaryDisplay` undefined (an Electron display mock the test harness expects). It fails identically without today's changes. Needs a run in CI or on a desktop environment.

## Recommendations (not done, need owner input)

1. Turn on the Google Drive backup for any store that goes live, so one stolen or dead PC cannot take the data with it.
2. Consider `synchronous = FULL` for the payment write path only, if the till ever feels the trade-off is worth it. Not changed: it affects every write.
