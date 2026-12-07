/* =========================================================================
   Pearl Frost — Store Configuration, Categories & Demo Accounts
   ========================================================================= */

const STORE_CONFIG = {
  name: 'Pearl Frost',
  edition: 'Winter Elegance Edition',
  tagline: 'Quiet luxury for the cold season',
  currency: 'EGP',
  lowStockThreshold: 5,
  defaultDemoStock: 12
};

// Categories prioritized from the RouteMisr API for the Winter Elegance boutique
const WINTER_CATEGORY_NAMES = ["Women's Fashion", "Men's Fashion"];

const ORDER_STATUSES = ['Pending', 'Processing', 'Completed'];

// Minimal neutral frost-glass placeholder when an external image URL fails to load
const IMAGE_FALLBACK_DATA_URI =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 460">' +
      '<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">' +
        '<stop offset="0%" stop-color="#F7F9FB"/><stop offset="100%" stop-color="#E3EDF2"/>' +
      '</linearGradient></defs>' +
      '<rect width="400" height="460" fill="url(#g)"/>' +
      '<circle cx="200" cy="210" r="36" fill="#FFFFFF" stroke="#8FAAB9" stroke-width="2"/>' +
      '<text x="200" y="278" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="#637F90" letter-spacing="2">PEARL FROST</text>' +
    '</svg>'
  );

const DEMO_CUSTOMER_ACCOUNT = {
  id: 'cust-demo-1',
  name: 'Clara Vance',
  email: 'clara@pearlfrost.demo',
  phone: '+20 100 555 0192',
  password: 'winter123'
};

const DEMO_ADMIN_CREDENTIALS = {
  email: 'admin@pearlfrost.demo',
  password: 'admin123',
  name: 'Store Administrator'
};

// Initial demo orders (each linked to a specific customerId for privacy)
const INITIAL_ORDERS = [
  {
    orderNumber: 'PF-2026-1001',
    customerId: 'cust-demo-1',
    customerName: 'Clara Vance',
    customerEmail: 'clara@pearlfrost.demo',
    phone: '+20 100 555 0192',
    address: '14 El-Gaish Street, Apt 4B',
    city: 'Tanta',
    paymentMethod: 'Cash on Delivery (Demo)',
    status: 'Completed',
    createdAt: '2026-12-02T10:15:00Z',
    items: [
      {
        productId: 'demo-order-item-1',
        name: 'Winter Cashmere Scarf',
        price: 450,
        quantity: 1,
        subtotal: 450,
        image: IMAGE_FALLBACK_DATA_URI
      }
    ],
    total: 450
  },
  {
    orderNumber: 'PF-2026-1002',
    customerId: 'cust-demo-2',
    customerName: 'Nadia Hassan',
    customerEmail: 'nadia@example.com',
    phone: '+20 102 334 8810',
    address: '28 Nile Corniche',
    city: 'Cairo',
    paymentMethod: 'Simulated Instant Confirmation',
    status: 'Processing',
    createdAt: '2026-12-04T14:40:00Z',
    items: [
      {
        productId: 'demo-order-item-2',
        name: 'Tailored Wool Overcoat',
        price: 1850,
        quantity: 1,
        subtotal: 1850,
        image: IMAGE_FALLBACK_DATA_URI
      }
    ],
    total: 1850
  },
  {
    orderNumber: 'PF-2026-1003',
    customerId: 'cust-demo-3',
    customerName: 'Omar El-Sayed',
    customerEmail: 'omar@example.com',
    phone: '+20 111 902 4415',
    address: '9 Stanley Bay Road',
    city: 'Alexandria',
    paymentMethod: 'Cash on Delivery (Demo)',
    status: 'Pending',
    createdAt: '2026-12-06T09:20:00Z',
    items: [
      {
        productId: 'demo-order-item-3',
        name: 'Ribbed Merino Pullover',
        price: 920,
        quantity: 1,
        subtotal: 920,
        image: IMAGE_FALLBACK_DATA_URI
      }
    ],
    total: 920
  }
];
