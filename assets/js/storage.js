/* =========================================================================
   Pearl Frost — LocalStorage Persistence & Data Ownership Layer
   =========================================================================
   Data Ownership Model:
   - API (Read-Only): product names, original prices, photos, descriptions, categories.
   - LocalStorage:
     1. pf_api_cache         -> Last successful RouteMisr API response
     2. pf_local_products    -> Admin-created local products
     3. pf_deleted_api_ids   -> Deleted API product IDs
     4. pf_product_overrides -> Admin edits & local price overrides on API products
     5. pf_inventory_map     -> Demo stock quantities for API products
     6. pf_carts             -> Per-customer shopping carts
     7. pf_users / pf_current_user / pf_admin_session / pf_orders
   ========================================================================= */

const STORAGE_KEYS = {
  API_CACHE: 'pf_api_cache',
  LOCAL_PRODUCTS: 'pf_local_products',
  DELETED_API_IDS: 'pf_deleted_api_ids',
  PRODUCT_OVERRIDES: 'pf_product_overrides',
  INVENTORY_MAP: 'pf_inventory_map',
  CARTS: 'pf_carts',
  USERS: 'pf_users',
  CURRENT_USER: 'pf_current_user',
  ORDERS: 'pf_orders',
  ADMIN_SESSION: 'pf_admin_session'
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function initStorage() {
  if (!localStorage.getItem(STORAGE_KEYS.LOCAL_PRODUCTS)) {
    writeStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);
  }
  if (!localStorage.getItem(STORAGE_KEYS.DELETED_API_IDS)) {
    writeStorage(STORAGE_KEYS.DELETED_API_IDS, []);
  }
  if (!localStorage.getItem(STORAGE_KEYS.PRODUCT_OVERRIDES)) {
    writeStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, {});
  }
  if (!localStorage.getItem(STORAGE_KEYS.INVENTORY_MAP)) {
    writeStorage(STORAGE_KEYS.INVENTORY_MAP, {});
  }
  if (!localStorage.getItem(STORAGE_KEYS.CARTS)) {
    writeStorage(STORAGE_KEYS.CARTS, {});
  }
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    writeStorage(STORAGE_KEYS.USERS, [DEMO_CUSTOMER_ACCOUNT]);
  }
  if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
    writeStorage(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  }
}

function resetDemoData() {
  writeStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);
  writeStorage(STORAGE_KEYS.DELETED_API_IDS, []);
  writeStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, {});
  writeStorage(STORAGE_KEYS.INVENTORY_MAP, {});
  writeStorage(STORAGE_KEYS.CARTS, {});
  writeStorage(STORAGE_KEYS.USERS, [DEMO_CUSTOMER_ACCOUNT]);
  writeStorage(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
}

/* ---------- API Cache & Inventory Initialization ---------- */

function getApiCache() {
  return readStorage(STORAGE_KEYS.API_CACHE, null);
}

function saveApiCache(payload) {
  writeStorage(STORAGE_KEYS.API_CACHE, payload);
  initializeInventoryForApiProducts(payload.products || []);
}

function initializeInventoryForApiProducts(apiProducts) {
  const inventory = readStorage(STORAGE_KEYS.INVENTORY_MAP, {});
  let changed = false;

  apiProducts.forEach((p) => {
    if (inventory[p.id] === undefined) {
      // Use API quantity if valid, otherwise assign clearly identified demo stock
      inventory[p.id] = p.apiQuantity !== null ? p.apiQuantity : STORE_CONFIG.defaultDemoStock;
      changed = true;
    }
  });

  if (changed) {
    writeStorage(STORAGE_KEYS.INVENTORY_MAP, inventory);
  }
}

function getCategories() {
  const cache = getApiCache();
  const apiCats = cache && Array.isArray(cache.categories) ? cache.categories : [];
  const localProds = readStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);

  const byName = new Map();
  apiCats.forEach((c) => {
    byName.set(c.name.toLowerCase(), c);
  });

  localProds.forEach((p) => {
    const key = (p.category || '').toLowerCase();
    if (key && !byName.has(key)) {
      byName.set(key, {
        id: `local-cat-${key.replace(/\s+/g, '-')}`,
        name: p.category,
        image: p.image || IMAGE_FALLBACK_DATA_URI
      });
    }
  });

  return Array.from(byName.values());
}

/* ---------- Merged Products (API + Overrides + Local) ---------- */

function getProducts() {
  const cache = getApiCache();
  const apiProducts = cache && Array.isArray(cache.products) ? cache.products : [];
  const deletedIds = new Set(readStorage(STORAGE_KEYS.DELETED_API_IDS, []));
  const overrides = readStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, {});
  const inventory = readStorage(STORAGE_KEYS.INVENTORY_MAP, {});
  const localProducts = readStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);

  // Ensure demo stock exists for every cached API product
  if (apiProducts.length > 0) {
    initializeInventoryForApiProducts(apiProducts);
  }
  const latestInventory = readStorage(STORAGE_KEYS.INVENTORY_MAP, {});

  const mergedApi = apiProducts
    .filter((p) => !deletedIds.has(p.id))
    .map((p) => {
      const ov = overrides[p.id] || {};
      const hasPriceOverride = typeof ov.price === 'number';
      const stockVal = latestInventory[p.id] !== undefined
        ? Number(latestInventory[p.id])
        : (p.apiQuantity !== null ? p.apiQuantity : STORE_CONFIG.defaultDemoStock);

      return {
        id: p.id,
        name: ov.name !== undefined ? ov.name : p.name,
        category: ov.category !== undefined ? ov.category : p.category,
        description: ov.description !== undefined ? ov.description : p.description,
        image: ov.image !== undefined ? ov.image : p.image,
        originalPrice: p.originalPrice,
        price: hasPriceOverride ? ov.price : p.originalPrice,
        hasPriceOverride,
        stock: stockVal,
        stockSource: p.apiQuantity !== null ? 'API initial + local demo' : 'Demo inventory',
        ratingsAverage: p.ratingsAverage,
        featured: ov.featured !== undefined ? ov.featured : Boolean(p.featured),
        source: 'api'
      };
    });

  const mappedLocal = localProducts.map((p) => ({
    ...p,
    originalPrice: Number(p.price),
    hasPriceOverride: false,
    stockSource: 'Local admin inventory',
    source: 'local'
  }));

  return [...mappedLocal, ...mergedApi];
}

function getProductById(productId) {
  return getProducts().find((p) => p.id === productId) || null;
}

/* ---------- Admin Product CRUD ---------- */

function addProduct(productInput) {
  const localProducts = readStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);
  const newProduct = {
    id: `local-${Date.now().toString().slice(-6)}`,
    name: productInput.name.trim(),
    category: productInput.category.trim(),
    price: Number(productInput.price),
    stock: Number(productInput.stock),
    image: (productInput.image || '').trim() || IMAGE_FALLBACK_DATA_URI,
    featured: Boolean(productInput.featured),
    description: productInput.description.trim(),
    ratingsAverage: null,
    source: 'local'
  };

  localProducts.unshift(newProduct);
  writeStorage(STORAGE_KEYS.LOCAL_PRODUCTS, localProducts);
  return newProduct;
}

function updateProduct(productId, updates) {
  const localProducts = readStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);
  const localIdx = localProducts.findIndex((p) => p.id === productId);

  if (localIdx !== -1) {
    localProducts[localIdx] = {
      ...localProducts[localIdx],
      name: updates.name.trim(),
      category: updates.category.trim(),
      price: Number(updates.price),
      stock: Number(updates.stock),
      image: (updates.image || '').trim() || localProducts[localIdx].image,
      featured: Boolean(updates.featured),
      description: updates.description.trim()
    };
    writeStorage(STORAGE_KEYS.LOCAL_PRODUCTS, localProducts);
    return localProducts[localIdx];
  }

  // API-backed product: preserve source & originalPrice, save local overrides & inventory
  const cache = getApiCache();
  const apiProd = cache && Array.isArray(cache.products)
    ? cache.products.find((p) => p.id === productId)
    : null;
  if (!apiProd) return null;

  const inventory = readStorage(STORAGE_KEYS.INVENTORY_MAP, {});
  inventory[productId] = Number(updates.stock);
  writeStorage(STORAGE_KEYS.INVENTORY_MAP, inventory);

  const overrides = readStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, {});
  const nextOverride = { ...(overrides[productId] || {}) };

  nextOverride.name = updates.name.trim();
  nextOverride.category = updates.category.trim();
  nextOverride.description = updates.description.trim();
  nextOverride.image = (updates.image || '').trim() || apiProd.image;
  nextOverride.featured = Boolean(updates.featured);

  const nextPrice = Number(updates.price);
  if (nextPrice !== apiProd.originalPrice) {
    nextOverride.price = nextPrice;
  } else {
    delete nextOverride.price;
  }

  overrides[productId] = nextOverride;
  writeStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, overrides);
  return getProductById(productId);
}

function restoreOriginalApiPrice(productId) {
  const overrides = readStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, {});
  if (overrides[productId]) {
    delete overrides[productId].price;
    writeStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, overrides);
  }
  return getProductById(productId);
}

function deleteProduct(productId) {
  const localProducts = readStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);
  const isLocal = localProducts.some((p) => p.id === productId);

  if (isLocal) {
    writeStorage(
      STORAGE_KEYS.LOCAL_PRODUCTS,
      localProducts.filter((p) => p.id !== productId)
    );
  } else {
    const deletedIds = readStorage(STORAGE_KEYS.DELETED_API_IDS, []);
    if (!deletedIds.includes(productId)) {
      deletedIds.push(productId);
      writeStorage(STORAGE_KEYS.DELETED_API_IDS, deletedIds);
    }
  }

  // Remove deleted product from all customer carts
  const allCarts = readStorage(STORAGE_KEYS.CARTS, {});
  Object.keys(allCarts).forEach((ownerKey) => {
    allCarts[ownerKey] = (allCarts[ownerKey] || []).filter((item) => item.productId !== productId);
  });
  writeStorage(STORAGE_KEYS.CARTS, allCarts);
}

/* ---------- Customer-Scoped Shopping Cart ---------- */

function getCartOwnerKey() {
  const user = getCurrentUser();
  return user && user.id ? user.id : 'guest';
}

function getCart() {
  const allCarts = readStorage(STORAGE_KEYS.CARTS, {});
  const ownerKey = getCartOwnerKey();
  return Array.isArray(allCarts[ownerKey]) ? allCarts[ownerKey] : [];
}

function saveCart(cartItems) {
  const allCarts = readStorage(STORAGE_KEYS.CARTS, {});
  allCarts[getCartOwnerKey()] = cartItems;
  writeStorage(STORAGE_KEYS.CARTS, allCarts);
}

function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.quantity, 0);
}

function getCartDetailed() {
  const products = getProducts();
  const cart = getCart();
  return cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const safeQty = Math.min(item.quantity, Math.max(product.stock, 0));
      return {
        product,
        quantity: safeQty,
        subtotal: safeQty * product.price
      };
    })
    .filter((entry) => entry && entry.quantity > 0);
}

function getCartTotal() {
  return getCartDetailed().reduce((sum, item) => sum + item.subtotal, 0);
}

function addToCart(productId, quantity = 1) {
  const product = getProductById(productId);
  if (!product) return { ok: false, message: 'Product not found.' };
  if (product.stock <= 0) return { ok: false, message: 'This item is currently out of stock.' };

  const cart = getCart();
  const existing = cart.find((item) => item.productId === productId);
  const currentQty = existing ? existing.quantity : 0;
  const nextQty = currentQty + quantity;

  if (nextQty > product.stock) {
    return {
      ok: false,
      message: `Only ${product.stock} available in stock for ${product.name}.`
    };
  }

  if (existing) {
    existing.quantity = nextQty;
  } else {
    cart.push({ productId, quantity });
  }
  saveCart(cart);
  return { ok: true, message: `${product.name} added to your bag.` };
}

function updateCartQuantity(productId, nextQty) {
  const product = getProductById(productId);
  if (!product) return { ok: false, message: 'Product not found.' };

  if (nextQty <= 0) {
    removeFromCart(productId);
    return { ok: true, message: 'Item removed from bag.' };
  }

  if (nextQty > product.stock) {
    return {
      ok: false,
      message: `Maximum available stock is ${product.stock}.`
    };
  }

  const cart = getCart();
  const item = cart.find((entry) => entry.productId === productId);
  if (item) {
    item.quantity = nextQty;
    saveCart(cart);
  }
  return { ok: true };
}

function removeFromCart(productId) {
  saveCart(getCart().filter((item) => item.productId !== productId));
}

function clearCart() {
  saveCart([]);
}

/* ---------- Customer Authentication (Demo Only) ---------- */

function getUsers() {
  return readStorage(STORAGE_KEYS.USERS, [DEMO_CUSTOMER_ACCOUNT]);
}

function getCurrentUser() {
  return readStorage(STORAGE_KEYS.CURRENT_USER, null);
}

function registerUser({ name, email, phone, password }) {
  const users = getUsers();
  const normalizedEmail = email.trim().toLowerCase();

  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { ok: false, message: 'An account with this email already exists.' };
  }

  const newUser = {
    id: `cust-${Date.now().toString().slice(-6)}`,
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    password
  };
  users.push(newUser);
  writeStorage(STORAGE_KEYS.USERS, users);

  const sessionUser = { id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone };
  writeStorage(STORAGE_KEYS.CURRENT_USER, sessionUser);
  return { ok: true, user: sessionUser };
}

function loginUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = getUsers();
  const match = users.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
  );
  if (!match) {
    return { ok: false, message: 'Invalid email or password. Please try again.' };
  }
  const sessionUser = { id: match.id, name: match.name, email: match.email, phone: match.phone };
  writeStorage(STORAGE_KEYS.CURRENT_USER, sessionUser);
  return { ok: true, user: sessionUser };
}

function logoutUser() {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
}

/* ---------- Admin Authentication (Demo Only) ---------- */

function isAdminLoggedIn() {
  return Boolean(readStorage(STORAGE_KEYS.ADMIN_SESSION, null));
}

function loginAdmin(email, password) {
  const normalized = email.trim().toLowerCase();
  if (
    normalized === DEMO_ADMIN_CREDENTIALS.email.toLowerCase() &&
    password === DEMO_ADMIN_CREDENTIALS.password
  ) {
    writeStorage(STORAGE_KEYS.ADMIN_SESSION, {
      email: DEMO_ADMIN_CREDENTIALS.email,
      name: DEMO_ADMIN_CREDENTIALS.name,
      loggedInAt: new Date().toISOString()
    });
    return { ok: true };
  }
  return { ok: false, message: 'Invalid demo admin credentials.' };
}

function logoutAdmin() {
  localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
}

/* ---------- Orders (Checkout Total Bug Fixed + Customer Privacy) ---------- */

function getOrders() {
  return readStorage(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
}

function getOrdersForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  return getOrders().filter((o) => o.customerId === user.id);
}

function getOrderByNumber(orderNumber) {
  return getOrders().find((o) => o.orderNumber === orderNumber) || null;
}

function createOrder(shippingInfo) {
  const user = getCurrentUser();
  if (!user) {
    return { ok: false, message: 'Please sign in before placing an order.' };
  }

  const detailedCart = getCartDetailed();
  if (detailedCart.length === 0) {
    return { ok: false, message: 'Your shopping bag is empty.' };
  }

  // 1. Validate stock and calculate final total BEFORE deducting inventory
  for (const entry of detailedCart) {
    if (entry.quantity > entry.product.stock) {
      return {
        ok: false,
        message: `Insufficient stock for ${entry.product.name}.`
      };
    }
  }

  const finalTotal = detailedCart.reduce((sum, entry) => sum + entry.subtotal, 0);
  const orderItems = detailedCart.map((entry) => ({
    productId: entry.product.id,
    name: entry.product.name,
    price: entry.product.price,
    quantity: entry.quantity,
    subtotal: entry.subtotal,
    image: entry.product.image
  }));

  // 2. Deduct stock from localProducts or pf_inventory_map AFTER computing order totals
  const localProducts = readStorage(STORAGE_KEYS.LOCAL_PRODUCTS, []);
  const inventoryMap = readStorage(STORAGE_KEYS.INVENTORY_MAP, {});
  let localChanged = false;
  let inventoryChanged = false;

  detailedCart.forEach((entry) => {
    if (entry.product.source === 'local') {
      const lp = localProducts.find((p) => p.id === entry.product.id);
      if (lp) {
        lp.stock = Math.max(0, Number(lp.stock) - entry.quantity);
        localChanged = true;
      }
    } else {
      const currentStock = inventoryMap[entry.product.id] !== undefined
        ? Number(inventoryMap[entry.product.id])
        : entry.product.stock;
      inventoryMap[entry.product.id] = Math.max(0, currentStock - entry.quantity);
      inventoryChanged = true;
    }
  });

  if (localChanged) writeStorage(STORAGE_KEYS.LOCAL_PRODUCTS, localProducts);
  if (inventoryChanged) writeStorage(STORAGE_KEYS.INVENTORY_MAP, inventoryMap);

  // 3. Save the order with customerId and pre-deduction total, then clear cart
  const orders = getOrders();
  const orderNumber = `PF-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const newOrder = {
    orderNumber,
    customerId: user.id,
    customerName: shippingInfo.fullName.trim(),
    customerEmail: shippingInfo.email.trim().toLowerCase(),
    phone: shippingInfo.phone.trim(),
    address: shippingInfo.address.trim(),
    city: shippingInfo.city.trim(),
    notes: (shippingInfo.notes || '').trim(),
    paymentMethod: shippingInfo.paymentMethod || 'Simulated Store Checkout',
    status: 'Pending',
    createdAt: new Date().toISOString(),
    items: orderItems,
    total: finalTotal
  };

  orders.unshift(newOrder);
  writeStorage(STORAGE_KEYS.ORDERS, orders);
  clearCart();

  return { ok: true, order: newOrder };
}

function updateOrderStatus(orderNumber, nextStatus) {
  if (!ORDER_STATUSES.includes(nextStatus)) return null;
  const orders = getOrders();
  const order = orders.find((o) => o.orderNumber === orderNumber);
  if (!order) return null;
  order.status = nextStatus;
  writeStorage(STORAGE_KEYS.ORDERS, orders);
  return order;
}

initStorage();
