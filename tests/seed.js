// Seed data builder, shared by API tests and browser tests.
module.exports = function seed(ROOT) {
  process.env.QC_ENC_KEY = process.env.QC_ENC_KEY || 'test-enc-key-0123456789abcdef-xyz';
  const { hashPw } = require(ROOT + '/api/_qc.js');
  const future = new Date(Date.now() + 30 * 864e5).toISOString();
  const now = new Date().toISOString();
  return {
    users: {
      user_demo_1: { username: 'demo', email: 'Demo@Shop.com', name: 'Demo Owner', password: hashPw('Passw0rd!'), plan: 'pro', status: 'active', subExpires: future, businessName: 'Demo Shop', createdAt: now },
      'user_other_1': { username: 'other', email: 'other@shop.com', password: hashPw('OtherPass1!'), plan: 'pro', status: 'active', subExpires: future, businessName: 'Other Shop' },
      'staff-sam-1': { isStaff: true, owner: 'demo', username: 'sam', password: hashPw('samsam1'), plan: 'staff', status: 'active', role: 'cashier', modules: ['pos'], email: 'sam@staff.local', fullname: 'Sam Cashier' },
      demo: {
        businessName: 'Demo Shop',
        products: {
          p1: { name: 'Rice 5kg', price: 5000, cost: 3800, quantity: 10, barcode: '111' },
          p2: { name: 'Beans 1kg', price: 1500, cost: 900, quantity: 3 },
        },
        orders: {},
        settings: { store_profile: { name: 'Demo Shop', phone: '08012345678' }, checkout_options: { monnify: true, transfer: true, whatsapp: true } },
      },
    },
  };
};
