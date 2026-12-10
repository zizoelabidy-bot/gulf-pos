# Sales demo dataset — Al Safina (fictional)

`scripts/demo/seed-gulf-demo.cjs` seeds a complete fictional Kuwaiti restaurant for sales demos and screenshots. All names, phones, and sales are fictional. Prices are in KWD with 3 decimals; taxes are off (Kuwait has no VAT).

## What it contains

- **Store**: Al Safina Restaurant - مطعم السفينة, Salmiya (demo address), country KW, currency KWD, timezone Asia/Kuwait, Arabic UI.
- **Menu**: 20 items in 5 Arabic categories (المقبلات، المشويات، الأطباق الرئيسية، الحلويات، المشروبات) — مشاوي مشكلة 4.500، مجبوس دجاج 2.750، شاي كرك 0.500، إلخ. Add-on groups: إضافات (صوصات وخبز) and نوع الأرز.
- **Staff** (demo logins only — never for a real business): owner `owner@alsafina.demo` / password `E2ePass123!` / PIN 1111; manager 2222; cashier 3333; chef 4444; server 5555.
- **Tables**: 4 tables in two sections (الصالة الرئيسية + الجلسة الخارجية), one occupied.
- **Customers**: 3 fictional Kuwaiti customers.
- **Sales**: 3 completed paid orders (2 dine-in, 1 takeaway) so reports and analytics have data.
- **Printer**: virtual receipt printer on 127.0.0.1:9123 so demo prints succeed without hardware.

## How to load

From a built checkout (`npm run build` first):

```
node -e "const {getDatabase,initDatabase}=require('./dist/main/db');initDatabase();const {seedGulfDemoRestaurant}=require('./scripts/demo/seed-gulf-demo.cjs');seedGulfDemoRestaurant(getDatabase())"
```

Then start the app normally. To reset, close the app and delete the database file, then seed again.

## Suggested 5-minute demo flow

1. Log in as cashier (PIN 3333) → new order on table T2 → add مشاوي مشكلة + حمص + كرك, show add-ons (صوص ثوم).
2. Send to kitchen → open the KDS (login chef, PIN 4444) → move the item قيد الانتظار → قيد التحضير → جاهز.
3. Back on cashier: pay the bill in cash, print the receipt (Arabic, KWD 3 decimals).
4. Open reports: today's sales show the 3 seeded orders plus the new one.
5. Show Arabic/English switch and RTL.

## Honesty notes

- Label screenshots from this dataset as demo data.
- The dataset does not include delivery-app integrations or the Tap terminal (simulator-only features).
