# Receipt and kitchen-ticket print review (Arabic RTL, KWD, tax line)

Review of the print pipeline for a Kuwait restaurant, 9 Dec 2026. Branch: integration/gulf-pos-1.7-review.

## What was checked

- Arabic correctness: documents detect RTL text (`containsRtlScript`) and the raster renderer shapes Arabic (`arabicShaping`), so item names print connected and right-to-left, not reversed or broken. Kitchen tickets (KOT) go through the same shared pipeline.
- KWD formatting: fraction digits come from the currency registry (KWD = 3, `shared/charges.ts`), and the thermal ASCII fallback maps د.ك. to `KWD` on printers that cannot render the Arabic symbol (`shared/print/currency.ts`).
- Tax line: the receipt shows a tax row whenever the order's tax amount is non-zero (`main/printers/thermal.ts`), plus an optional breakdown. Orders created from the online gateway carry per-line and order-level tax from the per-store rate (migration 133), so a taxed website order prints its tax line. Z reports have a dedicated tax section.

## Test evidence (all run this branch)

- Passed: receipt-printing 8/8, currency-print-fallback 51 checks, issue-266-currency-symbol-print 24/24, print-language-settings, kot-order-notes, kot-locale-cold-start, issue-1442-kot-and-58mm-print, issue-133-kds-kot-toggles 41/41, print-parity 625 assertions, print-document 48 checks, merchant-print-templates 38 checks, raster-printing.

## Findings fixed during the review

1. **Migration 133 was not idempotent.** The repo's upgrade-path simulation rewinds `user_version` and replays migrations; the `ALTER TABLE ... ADD COLUMN tax_rate` then failed with "duplicate column name" (caught by merchant-print-templates.test.ts). Fixed: the migration now checks `PRAGMA table_info` first. Any database that already ran v133 is unaffected.
2. **Stale brand string in raster-printing.test.ts.** The test expected the old "Flo Yazıcı Testi" printer-test title; the generated label is now "GULF POS Yazıcı Testi". Test updated.

## Known pre-existing issue (not caused by this branch, not fixed)

- browser-receipts.test.ts: 118/119. The Nepali order-slip case (NPR symbol `रू` on the browser-rendered slip) fails. Unrelated to Kuwait/Arabic/KWD and to today's changes. Needs its own look.

## Not verified

- Real thermal printer hardware. All evidence is from the renderer and test oracles; the first real print should follow [testing-printers.md](testing-printers.md) and step 11 of [windows-first-install-test-plan.md](windows-first-install-test-plan.md).
