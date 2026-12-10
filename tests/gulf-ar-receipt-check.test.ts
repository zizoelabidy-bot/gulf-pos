/* Arabic KWD receipt layout check (review harness, keep as regression test). */
import path from 'node:path';

function loadFrontend() {
  const moduleApi = require('module') as any;
  const orig = moduleApi._resolveFilename;
  moduleApi._resolveFilename = function (request: string, parent: any, isMain: boolean, options?: any) {
    let r = request;
    if (request === '@countries') r = path.resolve(__dirname, '../main/countries.ts');
    else if (request.startsWith('@/')) r = path.resolve(__dirname, '../frontend/src', request.slice(2));
    else if (request.startsWith('@print/')) r = path.resolve(__dirname, '../shared/print', request.slice('@print/'.length));
    return orig.call(this, r, parent, isMain, options);
  };
  try {
    return {
      webPrint: require('../frontend/src/lib/printer/web-print'),
      i18nLoader: require('../frontend/src/lib/i18n/loader'),
    };
  } finally {
    moduleApi._resolveFilename = orig;
  }
}

const { webPrint, i18nLoader } = loadFrontend();

const bill: any = {
  bill_number: 'BILL-2001',
  subtotal: 5.5,
  tax_amount: 0,
  total: 5.5,
  paid_amount: 6.0,
  balance: 0,
  payment_status: 'paid',
  payment_details: JSON.stringify([{ method: 'cash', amount: 6.0 }]),
  created_at: '2026-12-09T20:00:00.000Z',
  order: {
    order_number: 'ORD-2001',
    type: 'dine_in',
    table: { number: 'T2' },
    items: [
      { product_name: 'مشاوي مشكلة', quantity: 1, unit_price: 4.5, total: 4.5 },
      { product_name: 'شاي كرك', quantity: 2, unit_price: 0.5, total: 1.0 },
    ],
  },
  customer: { name: 'خالد العوضي', phone: '+96590000001' },
};
const tenant: any = { business_name: 'مطعم السفينة', country: 'KW', currency: 'KWD' };

const main = async () => {
await i18nLoader.loadLocaleMessages('ar');

const html: string = webPrint.generateBillHtml(bill, tenant, {
  paperSize: 'thermal80',
  language: 'ar',
  phone: '+96567766846',
});

const results: Array<[string, boolean]> = [];
const check = (name: string, ok: boolean) => { results.push([name, ok]); console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name); };

check('RTL direction set', html.includes('dir="rtl"') || html.includes('direction:rtl') || html.includes('direction: rtl'));
check('Arabic business name present', html.includes('مطعم السفينة'));
check('Arabic item names present', html.includes('مشاوي مشكلة') && html.includes('شاي كرك'));
check('KWD amounts 3 decimals, Eastern digits (ar-KW default)', html.includes('٤٫٥٠٠') && html.includes('٥٫٥٠٠'));
check('Arabic labels render after locale load', /المجموع|الإجمالي/.test(html));

const htmlLatin: string = webPrint.generateBillHtml(bill, { ...tenant, number_digits: 'latin' }, {
  paperSize: 'thermal80',
  language: 'ar',
  phone: '+96567766846',
});
check('number_digits=latin: Western digits 3 decimals', htmlLatin.includes('4.500') && htmlLatin.includes('5.500'));
check('number_digits=latin: still RTL + Arabic labels', (htmlLatin.includes('dir="rtl"') || htmlLatin.includes('direction:rtl') || htmlLatin.includes('direction: rtl')) && htmlLatin.includes('مشاوي مشكلة'));
check('shop phone bidi-isolated LTR', /class="ltr" dir="ltr">\+96567766846<\/span>/.test(html) || /dir="ltr"[^>]*>\+96567766846</.test(html));
check('customer phone bidi-isolated LTR', /dir="ltr"[^>]*>\+96590000001</.test(html) || html.includes('unicode-bidi'));
check('no raw translation keys leak', !html.includes('receipt.'));
check('no script injection', !html.includes('<script>'));

check('branding footer is GULF POS with verified company domain', html.includes('GULF POS (gulfcctv.com)'));

const fails = results.filter(([, ok]) => !ok).length;
console.log(`=== ${results.length} checks, ${results.length - fails} passed, ${fails} failed ===`);
if (process.env.DUMP_HTML) {
  require('fs').writeFileSync('/tmp/ar-receipt.html', html);
}
process.exit(fails ? 1 : 0);
};

main().catch((e) => { console.error(e); process.exit(1); });
