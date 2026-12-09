# Sample printed receipts (Arabic) — demo data

Rendered with the app's own browser print template (`generateBillHtml`, thermal 80mm, Arabic locale) from the fictional Al Safina demo dataset (docs/guides/sales-demo-dataset.md). All names and sales are fictional demo data.

- receipt-dinein-BILL-2001-ar.pdf — dine-in, table T2 (ORD-2001)
- receipt-takeaway-BILL-2003-ar.pdf — takeaway (ORD-2003)

Regeneration: build a Bill from the seed dataset, call generateBillHtml with languages ['ar'], print the HTML to PDF.
