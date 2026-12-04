/* ════════════════════════════════════════════════════════════════════════════
   QUICKCART — MODULE CATALOGUE  (single source of truth)
   Used by: pricing page · signup · backend console · dashboard gating · POS gating · API (invoices, quotes)
   To add a module: add ONE entry in MODULES below. To change a price: edit its `price`.  Nothing else needs touching.
   ════════════════════════════════════════════════════════════════════════════ */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.QC_CATALOG = factory(); })(typeof self !== 'undefined' ? self : this, function () {

  /* ── MODULES ───────────────────────────────────────────────────────────────
     id        short key stored in users/<owner>/modules
     price     ₦ per month (annual billing gets `annualDiscount`)
     panels    dashboard panel ids that appear in the sidebar when the module is ON
     roles     role-module names (the staff permission checkboxes) that belong to this module
   features  what is inside the module. Objects { id, name, price, panels, roles, tab } can be switched on/off and priced per owner (see FEATURES below)
     requires  other modules that must also be on                                                  */
  var MODULES = [
    { id: 'core', name: 'QuickCart Core', group: 'Core', price: 15000, icon: '🏪',
      desc: 'Point of sale, products, orders, basic inventory and staff roles. Pick only the parts you need — each one is switched on and priced on its own.',
      features: [
        { id: 'pos', name: 'Point of Sale (POS) with offline mode & auto-sync', price: 5000, roles: ['POS'] },
        { id: 'products', name: 'Products, categories, barcodes & images', price: 3000, panels: ['deals', 'import'], roles: ['Products'] },
        { id: 'orders', name: 'Orders & receipts (58mm / 80mm thermal, A4)', price: 3000, panels: ['orders'], roles: ['Orders'] },
        { id: 'inventory', name: 'Basic inventory & low-stock alerts', price: 2000, panels: ['inventory'], roles: ['Inventory'] },
        { id: 'staff', name: 'Staff accounts with role permissions', price: 1000, panels: ['roles'], roles: ['Roles'] },
        { id: 'reports', name: 'Daily sales reports & CSV export', price: 1000 }
      ] },

    { id: 'accounting', name: 'Accounting & Books', group: 'Finance', price: 10000, icon: '📒',
      desc: 'Double-entry ledger, books of account, receivables/payables, budgets, fixed assets, VAT and financial statements.',
      features: ['Chart of accounts & general ledger', 'Sales, purchases, cash, bank & petty-cash books', 'Profit & Loss, Balance Sheet, Cash Flow, Trial Balance', 'Receivables & payables with ageing', 'Budgets vs actual', 'Fixed assets & depreciation', 'VAT / tax report, outlet P&L'], panels: ['accounting', 'advisor'], roles: ['Accounting'] },

    { id: 'invoicing', name: 'Invoicing & Quotes', group: 'Finance', price: 4000, icon: '🧾',
      desc: 'Create, send, print and export invoices, quotes, proforma, receipts, credit notes, delivery notes and recurring invoices.',
      features: ['11 document types (invoice, proforma, quote, credit note…)', 'Your logo, bank details & terms', 'Print or save as PDF', 'Partial payments & statuses', 'Recurring invoices', 'Export to CSV'], panels: ['invoices'], roles: ['Invoices'] },

    { id: 'advinv', name: 'Advanced Inventory', group: 'Inventory', price: 8000, icon: '📦',
      desc: 'Multi-outlet stock, transfers, suppliers, purchase orders, batches & expiry, stock counts, adjustments and reorder intelligence.',
      features: ['Stock by outlet / warehouse', 'Transfers with in-transit tracking', 'Suppliers & purchase orders → auto bills', 'Batch / lot & expiry alerts', 'Stock count & adjustments with reasons', 'Reorder suggestions from sales velocity', 'Stock valuation (cost vs retail)'], panels: ['advinv', 'stockcount'], roles: ['Stock Count', 'Advanced Inventory'] },

    { id: 'wholesale', name: 'Wholesale & Pricing', group: 'Inventory', price: 6000, icon: '🏷️',
      desc: 'Price levels, price profiles, quantity tiers, customer groups and bulk price tools — live at the POS.',
      features: ['Price levels (wholesale, VIP, staff)', 'Price profiles by % or category', 'Quantity break tiers', 'Customer groups with credit limits', 'Price-list export & bulk price update'], panels: ['wholesale', 'pricelevel'], roles: ['Price Levels', 'Wholesale'] },

    { id: 'production', name: 'Production & Manufacturing', group: 'Operations', price: 9000, icon: '🏭',
      desc: 'Recipes/BOMs linked to products and raw materials, production orders, MRP planning and costing.',
      features: ['BOM linked to finished product', 'Production orders (planned → active → done)', 'Raw-material consumption & waste', 'MRP: shortages → purchase order', 'Auto re-costing of finished goods'], panels: ['production'], roles: ['Production'] },

    { id: 'outlets', name: 'Multi-Outlet & Stores', group: 'Operations', price: 7000, icon: '🏬',
      desc: 'Unlimited stores/outlets, outlet-locked staff, outlet reports and stock per outlet.', features: ['Unlimited outlets / warehouses', 'Staff locked to their outlet', 'Outlet-level reports & P&L', 'Outlet filter at the POS'], panels: ['outlets'], roles: ['Outlets'] },

    { id: 'hr', name: 'HR, Attendance & Payroll', group: 'People', price: 8000, icon: '👥',
      desc: 'Staff records, login/attendance tracking, biometric device sync, shifts, leave, payroll with commission and payslips.',
      features: ['Staff directory & documents', 'Auto attendance from logins', 'Biometric / attendance device sync (ZKTeco, generic)', 'Shifts, lateness & overtime', 'Leave management', 'Payroll with commission, deductions, payslips', 'Admin-only activity log of every staff action'], panels: ['hr'], roles: ['HR'] },

    { id: 'crm', name: 'Customers (360°)', group: 'Customers', price: 4000, icon: '🙋',
      desc: 'Customer profiles, segments, wallet/credit, birthdays and purchase history.', features: ['Auto-built customer profiles', 'VIP / At-risk / Lost segments', 'Wallet & store credit', 'Birthday list', 'Export'], panels: ['customers'], roles: ['Customers'] },

    { id: 'loyalty', name: 'Loyalty & Rewards', group: 'Customers', price: 5000, icon: '🎁',
      desc: 'Points, tiers, rewards, vouchers and bonus events — earn and redeem at the POS.', features: ['Points on every sale', 'Silver / Gold / Diamond tiers', 'Rewards catalogue & vouchers', 'Double-points events', 'Birthday & referral bonuses'], panels: ['loyalty'], roles: ['Loyalty'] },

    { id: 'marketing', name: 'Marketing Suite', group: 'Customers', price: 6000, icon: '📣',
      desc: 'Campaigns, coupons, flash sales, gift cards, referrals and daily automations.', features: ['WhatsApp / SMS / email campaigns to segments', 'Coupon engine with limits & expiry', 'Timed flash sales that reprice at the POS', 'Gift cards', 'Referrals & daily automations'], panels: ['newsletter', 'alerts', 'coupons', 'flash', 'affiliate'], roles: ['Newsletter', 'Coupons', 'Flash Sales'] },

    { id: 'services', name: 'Services & Bookings', group: 'Industry', price: 6000, icon: '🛎️',
      desc: 'Sell services alongside products: catalogue, appointments, providers, packages and commissions.', features: [
        { id: 'book', name: 'Bookings & appointments with clash prevention', price: 1500, tab: 'b' },
        { id: 'catalog', name: 'Service catalogue with duration & cost', price: 1000, tab: 'c' },
        { id: 'providers', name: 'Providers & commissions', price: 1500, tab: 'p' },
        { id: 'packages', name: 'Packages & memberships', price: 1000, tab: 'k' },
        { id: 'reports', name: 'Service reports', price: 1000, tab: 'r' }
      ], panels: ['services'], roles: ['Services'] },

    { id: 'hotel', name: 'Hotel Management', group: 'Industry', price: 20000, icon: '🏨',
      desc: 'Rooms, reservations, check-in/out, folios, housekeeping and hotel reports.', features: [
        { id: 'rooms', name: 'Room board & types', price: 5000, tab: 'r' },
        { id: 'reservations', name: 'Reservations, check-in / check-out & folio charges', price: 7000, tab: 'g' },
        { id: 'housekeeping', name: 'Housekeeping', price: 4000, tab: 'h' },
        { id: 'reports', name: 'Hotel reports (ADR & occupancy)', price: 4000, tab: 'p' }
      ], panels: ['hotel'], roles: ['Hotel'] },

    { id: 'hospital', name: 'Hospital, Clinic & Lab', group: 'Industry', price: 25000, icon: '🏥',
      desc: 'Patient records & medical history, appointments, consultations, laboratory, pharmacy queue, wards and billing.', features: [
        { id: 'patients', name: 'Patient registry & medical history', price: 6000, tab: 'p' },
        { id: 'appointments', name: 'Appointments & consultations', price: 4000, tab: 'a' },
        { id: 'lab', name: 'Laboratory requests, results & printable reports', price: 5000, tab: 'l' },
        { id: 'pharmacy', name: 'Pharmacy / prescription queue', price: 4000, tab: 'ph' },
        { id: 'wards', name: 'Wards & bed management', price: 3000, tab: 'w' },
        { id: 'billing', name: 'Billing queue', price: 3000, tab: 'b' }
      ], panels: ['hospital'], roles: ['Hospital'] },

    { id: 'lounge', name: 'Lounge, Bar & Restaurant', group: 'Industry', price: 12000, icon: '🍸',
      desc: 'Tables, open tabs, reservations, menu margins and shift reports.', features: [
        { id: 'tables', name: 'Tables, zones, open tabs & reservations', price: 6000, tab: 't' },
        { id: 'menu', name: 'Menu & margins', price: 3500, tab: 'm' },
        { id: 'shift', name: 'Waiter / shift sales report', price: 2500, tab: 's' }
      ], panels: ['lounge'], roles: ['Lounge'] },

    { id: 'security', name: 'Security & Fraud Detection', group: 'Protection', price: 6000, icon: '🛡️',
      desc: 'Risk alerts for voids, discounts, after-hours sales, stock shrinkage and suspicious logins, plus a tamper-proof audit trail.', features: ['Fraud rules with live alerts', 'Risk score per staff', 'Tamper-proof audit trail (admin-only)', 'Login & device monitoring', 'Permission matrix review'], panels: ['security'], roles: ['Security'] },

    { id: 'storefront', name: 'Online Store & Website', group: 'Sales Channels', price: 8000, icon: '🌐',
      desc: 'Your online shop, page editor and custom domain.', features: ['Online storefront', 'Page / store editor', 'Custom domain', 'Online orders into your POS stock'], panels: ['domain', 'pageeditor'], roles: [] }
  ];

  /* ── FEATURES ─────────────────────────────────────────────────────────────
     A module's `features` are either plain strings (just a description) or objects { id, name, price, panels?, roles?, tab? }.
     Object features can be switched on/off and priced PER OWNER in the Backend Console. They are stored on the owner's record as
       config.features      = { <moduleId>: [ids of features that are ON] }     (no entry for a module = every feature of it is ON)
       config.featurePrices = { '<moduleId>.<featureId>': ₦ per month }          (no entry = the default price written here)
     `panels` = dashboard screens the feature opens · `roles` = staff permission names · `tab` = the tab (inside hotel / hospital / lounge / services) it opens. */
  var ESSENTIAL_PANELS = ['dashboard', 'settings', 'help', 'pending', 'adslots', 'botconfig'];   /* always available to every account — nothing to run the business from without them */
  function featuresOf(m) { m = typeof m === 'string' ? byIdRaw(m) : m; if (!m) return []; return (m.features || []).map(function (f, i) { return typeof f === 'string' ? { id: 'f' + i, name: f, price: 0, plain: true } : f; }); }
  function byIdRaw(id) { for (var i = 0; i < MODULES.length; i++) if (MODULES[i].id === id) return MODULES[i]; return null; }
  function isPriced(m) { return featuresOf(m).some(function (f) { return !f.plain; }); }
  function featureOn(cfgFeatures, modId, featId) { var l = cfgFeatures && cfgFeatures[modId]; return !Array.isArray(l) || l.indexOf(featId) > -1; }
  function featurePrice(modId, f, prices) { var k = modId + '.' + f.id; return prices && prices[k] != null && prices[k] !== '' ? Number(prices[k]) || 0 : (Number(f.price) || 0); }
  function moduleMonthly(m, opts) {
    opts = opts || {}; if (!isPriced(m)) return m.price;
    return featuresOf(m).reduce(function (s, f) { return s + (f.plain || !featureOn(opts.features, m.id, f.id) ? 0 : featurePrice(m.id, f, opts.prices)); }, 0);
  }

  /* panel id → module id (derived) and role-name → module id (derived) */
  var panelModule = {}, roleModule = {}, panelFeature = {}, roleFeature = {}, byId = {};
  MODULES.forEach(function (m) {
    byId[m.id] = m; m.panels = (m.panels || []).slice(); m.roles = (m.roles || []).slice();
    featuresOf(m).forEach(function (f) { (f.panels || []).forEach(function (p) { if (m.panels.indexOf(p) < 0) m.panels.push(p); panelFeature[p] = m.id + '.' + f.id; }); (f.roles || []).forEach(function (r) { if (m.roles.indexOf(r) < 0) m.roles.push(r); roleFeature[r] = m.id + '.' + f.id; }); });
    m.panels.forEach(function (p) { panelModule[p] = m.id; }); m.roles.forEach(function (r) { roleModule[r] = m.id; });
  });

  /* ── BUNDLES (starting points when you register a client; every module can still be toggled) ── */
  var BUNDLES = [
    { id: 'retail', name: 'Retail / Supermarket', modules: ['core', 'advinv', 'wholesale', 'crm', 'loyalty', 'marketing', 'accounting', 'hr', 'outlets', 'security'] },
    { id: 'restaurant', name: 'Restaurant / Lounge', modules: ['core', 'lounge', 'production', 'advinv', 'accounting', 'hr', 'loyalty'] },
    { id: 'hotel', name: 'Hotel', modules: ['core', 'hotel', 'lounge', 'accounting', 'invoicing', 'hr', 'security'] },
    { id: 'clinic', name: 'Clinic / Hospital / Lab', modules: ['core', 'hospital', 'services', 'advinv', 'invoicing', 'accounting', 'hr', 'security'] },
    { id: 'salon', name: 'Salon / Spa / Services', modules: ['core', 'services', 'crm', 'loyalty', 'marketing', 'accounting'] },
    { id: 'factory', name: 'Manufacturer / Bakery', modules: ['core', 'production', 'advinv', 'wholesale', 'accounting', 'invoicing', 'hr'] },
    { id: 'starter', name: 'Starter (POS only)', modules: ['core'] },
    { id: 'all', name: 'Everything', modules: MODULES.map(function (m) { return m.id; }) }
  ];

  var ANNUAL_DISCOUNT = 0.17;   /* 17% off when billed yearly (≈ 2 months free) */
  var SETUP_FEE = 0;            /* one-off onboarding fee — set here if you charge one */
  var VAT = 0.075;

  /* quote(moduleIds, cycle, opts)  opts = { features: config.features, prices: config.featurePrices } — an owner's own switches & prices */
  function quote(ids, cycle, opts) {
    ids = (ids || []).filter(function (i) { return byId[i]; });
    var lines = ids.map(function (i) { return { id: i, name: byId[i].name, monthly: moduleMonthly(byId[i], opts) }; });
    var monthly = lines.reduce(function (s, l) { return s + l.monthly; }, 0), yearly = cycle === 'yearly';
    var perMonth = yearly ? Math.round(monthly * (1 - ANNUAL_DISCOUNT)) : monthly, total = perMonth * (yearly ? 12 : 1);
    return { lines: lines, monthlyList: monthly, perMonth: perMonth, cycle: yearly ? 'yearly' : 'monthly', subtotal: total + SETUP_FEE, vat: Math.round((total + SETUP_FEE) * VAT), total: Math.round((total + SETUP_FEE) * (1 + VAT)), saved: yearly ? monthly * 12 - total : 0, setup: SETUP_FEE };
  }
  /* QuickCart Core is NO LONGER added automatically — an owner only gets what was chosen. Only `requires` dependencies are pulled in. */
  function expand(ids) { var set = {}; (ids || []).forEach(function (i) { if (!byId[i]) return; set[i] = 1; (byId[i].requires || []).forEach(function (r) { set[r] = 1; }); }); return Object.keys(set); }
  function moduleOfPanel(p) { return panelModule[p] || null; }
  function moduleOfRole(r) { return roleModule[r] || null; }
  function featureOfPanel(p) { return panelFeature[p] || null; }          /* 'core.orders' */
  function featureOfRole(r) { return roleFeature[r] || null; }
  function featureOfTab(modId, tabId) { var f = featuresOf(modId).filter(function (x) { return x.tab === tabId; })[0]; return f ? modId + '.' + f.id : null; }

  return { MODULES: MODULES, BUNDLES: BUNDLES, byId: byId, ESSENTIAL_PANELS: ESSENTIAL_PANELS, featuresOf: featuresOf, isPriced: isPriced, featureOn: featureOn, featurePrice: featurePrice, moduleMonthly: moduleMonthly, featureOfPanel: featureOfPanel, featureOfRole: featureOfRole, featureOfTab: featureOfTab, panelModule: panelModule, roleModule: roleModule, ANNUAL_DISCOUNT: ANNUAL_DISCOUNT, SETUP_FEE: SETUP_FEE, VAT: VAT, quote: quote, expand: expand, moduleOfPanel: moduleOfPanel, moduleOfRole: moduleOfRole, GROUPS: ['Core', 'Finance', 'Inventory', 'Operations', 'People', 'Customers', 'Industry', 'Protection', 'Sales Channels'] };
});
