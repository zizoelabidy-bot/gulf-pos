'use strict';

/**
 * GULF POS sales-demo dataset seeder.
 *
 * Fictional Kuwaiti restaurant "Al Safina / السفينة" with a full Arabic/English
 * menu priced in Kuwaiti Dinar (3 decimals). Kuwait has no VAT, so taxes are
 * disabled. All people, phones, and sales are fictional demo data.
 *
 * Usage (from a built checkout):
 *   node -e "const {getDatabase}=require('./dist/main/db');const {seedGulfDemoRestaurant}=require('./scripts/demo/seed-gulf-demo.cjs');seedGulfDemoRestaurant(getDatabase())"
 *
 * Demo logins (demo data only - never use on a real business):
 *   owner@alsafina.demo / password: E2ePass123! / PIN 1111 (owner)
 *   cashier PIN 3333, chef PIN 4444, server PIN 5555
 */

const bcrypt = require('bcryptjs');

function now() {
  return new Date().toISOString();
}

function seedGulfDemoRestaurant(db) {
  const createdAt = now();

  // 1. Settings (Kuwait, KWD, Arabic-first, no VAT in Kuwait)
  const settings = [
    ['country', 'KW'],
    ['currency', 'KWD'],
    ['timezone', 'Asia/Kuwait'],
    ['billing_type', 'prepaid'],
    ['business_type', 'restaurant'],
    ['tables_required', 'true'],
    ['store_name', 'Al Safina Restaurant - السفينة'],
    ['business_name', 'Al Safina Restaurant - مطعم السفينة'],
    ['store_address', 'Salmiya, Block 2, Salem Al Mubarak St (demo address)'],
    ['store_phone', '+96567766846'],
    ['taxes_enabled', 'false'],
    ['kds_enabled', 'true'],
    ['split_checks_enabled', 'true'],
    ['kot_printing_enabled', 'true'],
    ['language', 'ar'],
    ['orders_layout', 'split'],
  ];
  for (const [k, v] of settings) {
    db.prepare('INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)').run(k, v, createdAt);
  }

  // 2. Staff (fictional demo accounts)
  const passwordHash = bcrypt.hashSync('E2ePass123!', 10);
  const users = [
    ['user-owner', 'Abdullah Al-Salem', 'owner@alsafina.demo', 'owner', '1111'],
    ['user-manager', 'Fahad Al-Mutairi', 'manager@alsafina.demo', 'manager', '2222'],
    ['user-cashier', 'Sara Al-Rashidi', 'cashier@alsafina.demo', 'cashier', '3333'],
    ['user-chef', 'Yousef Al-Otaibi', 'chef@alsafina.demo', 'chef', '4444'],
    ['user-server', 'Mariam Al-Enezi', 'server@alsafina.demo', 'server', '5555'],
  ];
  for (const [id, name, email, role, pin] of users) {
    const pinHash = bcrypt.hashSync(pin, 10);
    db.prepare(`
      INSERT OR REPLACE INTO users (id, name, email, password, role, pin_hash, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(id, name, email, passwordHash, role, pinHash, createdAt, createdAt);
  }

  // 3. Menu categories (Arabic names)
  const categories = [
    ['cat-appetizers', 'المقبلات', '#16A34A', '🥗', 1],
    ['cat-grills', 'المشويات', '#DC2626', '🍢', 2],
    ['cat-mains', 'الأطباق الرئيسية', '#EA580C', '🍽️', 3],
    ['cat-desserts', 'الحلويات', '#9333EA', '🍮', 4],
    ['cat-drinks', 'المشروبات', '#0284C7', '🥤', 5],
  ];
  for (const [id, name, color, icon, order] of categories) {
    db.prepare(`
      INSERT OR REPLACE INTO categories (id, name, color, icon, sort_order, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `).run(id, name, color, icon, order, createdAt, createdAt);
  }

  // 4. Add-on groups
  const addonGroups = [
    ['ag-extras', 'إضافات', 'Add-ons for grills and mains', 0, 0, 3, 1],
    ['ag-rice', 'نوع الأرز', 'Rice choice', 1, 1, 1, 2],
  ];
  for (const [id, name, desc, req, min, max, order] of addonGroups) {
    db.prepare(`
      INSERT OR REPLACE INTO addon_groups (id, name, description, is_required, min_selection, max_selection, is_active, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
    `).run(id, name, desc, req, min, max, order, createdAt, createdAt);
  }

  const addons = [
    ['add-garlic', 'ag-extras', 'صوص ثوم', 0.250, 1],
    ['add-spicy', 'ag-extras', 'صوص حار', 0.250, 2],
    ['add-bread', 'ag-extras', 'خبز إضافي', 0.250, 3],
    ['add-rice-white', 'ag-rice', 'أرز أبيض', 0.0, 1],
    ['add-rice-bukhari', 'ag-rice', 'أرز بخاري', 0.500, 2],
  ];
  for (const [id, groupId, name, price, order] of addons) {
    db.prepare(`
      INSERT OR REPLACE INTO addons (id, addon_group_id, name, price, tax_behavior, inherit_parent_tax_category, is_active, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'country_default', 1, 1, ?, ?, ?)
    `).run(id, groupId, name, price, order, createdAt, createdAt);
  }

  // 5. Products (KWD, 3 decimals)
  const products = [
    ['prod-hummus', 'cat-appetizers', 'حمص', 1.250, 1],
    ['prod-mutabbal', 'cat-appetizers', 'متبل', 1.250, 2],
    ['prod-kibbeh', 'cat-appetizers', 'كبة (٤ قطع)', 1.750, 3],
    ['prod-fattoush', 'cat-appetizers', 'فتوش', 1.500, 4],
    ['prod-tabbouleh', 'cat-appetizers', 'تبولة', 1.500, 5],
    ['prod-mixed-grill', 'cat-grills', 'مشاوي مشكلة', 4.500, 1],
    ['prod-shish-tawook', 'cat-grills', 'شيش طاووق', 3.000, 2],
    ['prod-kebab', 'cat-grills', 'كباب حلبي', 3.250, 3],
    ['prod-lamb-chops', 'cat-grills', 'ريش غنم', 4.750, 4],
    ['prod-majboos-chicken', 'cat-mains', 'مجبوس دجاج', 2.750, 1],
    ['prod-majboos-meat', 'cat-mains', 'مجبوس لحم', 3.500, 2],
    ['prod-shrimp-biryani', 'cat-mains', 'برياني روبيان', 3.750, 3],
    ['prod-quzi', 'cat-mains', 'قوزي لحم', 3.950, 4],
    ['prod-umm-ali', 'cat-desserts', 'أم علي', 1.500, 1],
    ['prod-kunafa', 'cat-desserts', 'كنافة', 1.750, 2],
    ['prod-luqaimat', 'cat-desserts', 'لقيمات', 1.250, 3],
    ['prod-karak', 'cat-drinks', 'شاي كرك', 0.500, 1],
    ['prod-arabic-coffee', 'cat-drinks', 'قهوة عربية (دلة)', 1.500, 2],
    ['prod-lemon-mint', 'cat-drinks', 'عصير ليمون بالنعناع', 0.750, 3],
    ['prod-water', 'cat-drinks', 'ماء', 0.250, 4],
  ];
  for (const [id, catId, name, price, order] of products) {
    db.prepare(`
      INSERT OR REPLACE INTO products (id, category_id, name, price, tax_type, tax_category_id, tax_behavior,
        cb_percent, track_inventory, stock_quantity, image_url, is_active, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'none', 'standard', 'exclusive', 0, 0, 999, NULL, 1, ?, ?, ?)
    `).run(id, catId, name, price, order, createdAt, createdAt);
  }

  // Link add-on groups: rice choice on mains, extras on grills and mains
  for (const pId of ['prod-majboos-chicken', 'prod-majboos-meat', 'prod-shrimp-biryani', 'prod-quzi']) {
    db.prepare('INSERT OR IGNORE INTO addon_group_product (product_id, addon_group_id) VALUES (?, ?)').run(pId, 'ag-rice');
    db.prepare('INSERT OR IGNORE INTO addon_group_product (product_id, addon_group_id) VALUES (?, ?)').run(pId, 'ag-extras');
  }
  for (const pId of ['prod-mixed-grill', 'prod-shish-tawook', 'prod-kebab', 'prod-lamb-chops']) {
    db.prepare('INSERT OR IGNORE INTO addon_group_product (product_id, addon_group_id) VALUES (?, ?)').run(pId, 'ag-extras');
  }

  // 6. Virtual receipt printer (prints succeed without hardware)
  db.prepare(`
    INSERT OR REPLACE INTO printers (id, name, connection_type, ip_address, port, is_default, cash_drawer_pulse_enabled, paper_width, created_at, updated_at)
    VALUES (?, ?, 'network', '127.0.0.1', 9123, 1, 0, '80mm', ?, ?)
  `).run('printer-counter', 'طابعة الفواتير (تجريبية)', createdAt, createdAt);

  // 7. Tables (two sections)
  const tables = [
    ['tab-1', 'T1', 2, 'available', 'الصالة الرئيسية', 'وسط', 25, 35],
    ['tab-2', 'T2', 4, 'occupied', 'الصالة الرئيسية', 'نافذة', 65, 35],
    ['tab-3', 'T3', 6, 'available', 'الصالة الرئيسية', 'زاوية', 45, 70],
    ['tab-4', 'T4', 4, 'available', 'الجلسة الخارجية', 'خارجي', 50, 50],
  ];
  for (const [id, num, cap, status, floor, sec, x, y] of tables) {
    db.prepare(`
      INSERT OR REPLACE INTO tables (id, number, capacity, status, floor, section, position_x, position_y, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(id, num, cap, status, floor, sec, x, y, createdAt, createdAt);
  }

  // 8. Customers (fictional)
  const customers = [
    ['cust-1', 'Khaled Al-Awadhi', '+96590000001', '+965'],
    ['cust-2', 'Noor Al-Sabah', '+96590000002', '+965'],
    ['cust-3', 'Bader Al-Kandari', '+96590000003', '+965'],
  ];
  for (const [id, name, phone, code] of customers) {
    db.prepare(`
      INSERT OR REPLACE INTO customers (id, name, phone, country_code, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `).run(id, name, phone, code, createdAt, createdAt);
  }

  // 9. Completed orders (no VAT: tax_amount = 0) for sales analytics
  const completedOrders = [
    {
      orderNumber: 'ORD-2001', tableId: 'tab-2', customerId: 'cust-1', userId: 'user-server',
      items: [
        ['prod-mixed-grill', 'مشاوي مشكلة', 4.500, 1],
        ['prod-hummus', 'حمص', 1.250, 1],
        ['prod-karak', 'شاي كرك', 0.500, 2],
      ],
      subtotal: 6.750,
    },
    {
      orderNumber: 'ORD-2002', tableId: 'tab-1', customerId: 'cust-2', userId: 'user-server',
      items: [
        ['prod-majboos-chicken', 'مجبوس دجاج', 2.750, 2],
        ['prod-lemon-mint', 'عصير ليمون بالنعناع', 0.750, 2],
        ['prod-umm-ali', 'أم علي', 1.500, 1],
      ],
      subtotal: 8.500,
    },
    {
      orderNumber: 'ORD-2003', tableId: null, customerId: 'cust-3', userId: 'user-cashier',
      type: 'takeaway',
      items: [
        ['prod-shish-tawook', 'شيش طاووق', 3.000, 1],
        ['prod-fattoush', 'فتوش', 1.500, 1],
        ['prod-water', 'ماء', 0.250, 1],
      ],
      subtotal: 4.750,
    },
  ];
  for (const o of completedOrders) {
    const res = db.prepare(`
      INSERT INTO orders (order_number, table_id, customer_id, user_id, type, guest_count,
        status, subtotal, tax_amount, total, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 2, 'completed', ?, 0, ?, ?, ?)
    `).run(o.orderNumber, o.tableId, o.customerId, o.userId, o.type || 'dine_in', o.subtotal, o.subtotal, createdAt, createdAt);
    const orderId = res.lastInsertRowid;
    for (const [prodId, name, price, qty] of o.items) {
      db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, subtotal, tax_amount, total, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'served', ?, ?)
      `).run(orderId, prodId, name, price, qty, price * qty, price * qty, createdAt, createdAt);
    }
    const billNumber = 'BILL-' + o.orderNumber.slice(4);
    const paymentDetails = JSON.stringify([{ method: 'cash', amount: o.subtotal }]);
    db.prepare(`
      INSERT INTO bills (order_id, bill_number, subtotal, tax_amount, total, paid_amount, balance, payment_status, payment_details, paid_at, created_at, updated_at)
      VALUES (?, ?, ?, 0, ?, ?, 0, 'paid', ?, ?, ?, ?)
    `).run(orderId, billNumber, o.subtotal, o.subtotal, o.subtotal, paymentDetails, createdAt, createdAt, createdAt);
  }

  console.log('[GULF Demo Seed] Al Safina demo restaurant data initialized (KWD, taxes off, fictional data).');
}

module.exports = { seedGulfDemoRestaurant };
