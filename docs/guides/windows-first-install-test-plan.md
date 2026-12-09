# First real Windows install: 20-minute test plan

Run this checklist the first time GULF POS is installed on a real Windows machine. Every step has its expected result. If a step fails, stop, note the exact step and what happened, and report it to GULF CCTV.

**Before you start:** 64-bit Windows 10/11, `GULF-POS-Setup.exe` from GULF CCTV, internet for the activation step only.

| # | Min | Step | Expected result | Pass |
|---|---|---|---|---|
| 1 | 0-2 | Double-click `GULF-POS-Setup.exe` | SmartScreen may warn ("Windows protected your PC"). That is expected for an unsigned build. More info → Run anyway | ☐ |
| 2 | 2-3 | Follow the installer | Installs without errors; GULF POS shortcut on the desktop and in the Start menu | ☐ |
| 3 | 3-4 | Launch from the desktop shortcut | App opens to the first-run setup, no error dialog, no console window | ☐ |
| 4 | 4-6 | First run: restaurant name, owner account, Master PIN | Setup completes and lands on the dashboard. PIN is accepted (4-6 digits) | ☐ |
| 5 | 6-7 | Enter the licence key (Settings → License) | Online activation succeeds on first device; licence status shows active with a re-check date | ☐ |
| 6 | 7-8 | Switch the app to Arabic (language toggle) | Whole UI flips to RTL Arabic. "طلب جديد" for New Order, "الدفع" for Checkout | ☐ |
| 7 | 8-9 | Add one test product (price 1.250 KWD) in Settings | Product saved; price shows three decimals (1.250) | ☐ |
| 8 | 9-10 | Open a shift with a counted cash amount | "تم فتح الوردية" appears; shift shows as open on the dashboard | ☐ |
| 9 | 10-12 | Take an order: 2 × the test product, pay cash | Order completes; total is exactly 2.500 KWD; receipt prints (if a printer is connected) | ☐ |
| 10 | 12-13 | Apply a 10% discount on a second order, then pay | Discount line on the receipt; total = items − 10%; reason recorded | ☐ |
| 11 | 13-14 | If a kitchen printer/KDS is set up: send an order | Ticket arrives in the kitchen, Arabic item names readable (not squares/reversed) | ☐ |
| 12 | 14-15 | Hold an order, then recall it from held orders | Order returns with all items and notes intact | ☐ |
| 13 | 15-16 | Close the app **mid-order** (unsent items), reopen | Saved orders are intact; the unsent cart may be gone, that is acceptable; no crash report or corruption | ☐ |
| 14 | 16-17 | Close the shift: enter counted cash, print Z report | Expected vs counted cash shown; Z report prints; reprint adds a "reprint" marker | ☐ |
| 15 | 17-18 | Settings → Backup & Data → Create Backup | Backup completes; file appears in the backup history | ☐ |
| 16 | 18-19 | Settings → Software Updates → Check for Updates | Either "up to date" or an update offer; never an error loop | ☐ |
| 17 | 19-20 | Restart the PC, open GULF POS, sign in with PIN | Everything (products, orders, Z report, licence) is still there | ☐ |

**Notes for the runner**

- Steps 1-6 need internet once (activation). Everything else works offline.
- Record Windows version, app version (Settings → Version), and anything unexpected next to the step.
- This plan does not cover printers beyond a basic print check; use [testing-printers.md](testing-printers.md) for full printer validation.
- Do not enter real customer data during the test; use test products and delete them after.
