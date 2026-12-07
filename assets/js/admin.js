/* =========================================================================
   Pearl Frost — Admin Console Module
   ========================================================================= */

function renderAdminLoginScreen() {
  if (isAdminLoggedIn()) {
    navigateTo('#/admin');
    return '';
  }

  return `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="auth-card">
          <div style="text-align: center; margin-bottom: 1.4rem;">
            ${renderPearlLogo(false)}
            <div style="margin-top: 1rem;">
              <span class="eyebrow">Demo Authentication Only</span>
              <h1 class="page-title" style="font-size: 1.9rem;">Admin Console Sign In</h1>
              <p class="page-lead" style="font-size: 0.92rem; margin: 0 auto;">
                Single-store management portal for inventory, price overrides, and order statuses.
              </p>
            </div>
          </div>

          <div class="notice notice-info" style="font-size: 0.85rem;">
            <strong>Demo Admin Access (localStorage):</strong><br />
            <code>${DEMO_ADMIN_CREDENTIALS.email}</code> / <code>${DEMO_ADMIN_CREDENTIALS.password}</code>
            <div style="margin-top: 0.5rem;">
              <button type="button" class="btn btn-sm btn-pearl-outline" id="fill-demo-admin">Fill Demo Admin</button>
            </div>
          </div>

          <div id="admin-login-error" class="notice notice-danger" style="display: none;" role="alert"></div>

          <form id="admin-login-form" novalidate>
            <div class="form-group">
              <label for="admin-email" class="form-label">Admin Email</label>
              <input type="email" id="admin-email" class="form-control" required placeholder="admin@pearlfrost.demo" />
              <div class="field-error" id="admin-email-err"></div>
            </div>

            <div class="form-group">
              <label for="admin-password" class="form-label">Password</label>
              <input type="password" id="admin-password" class="form-control" required placeholder="Enter demo password" />
              <div class="field-error" id="admin-password-err"></div>
            </div>

            <button type="submit" class="btn btn-pearl" style="width: 100%; margin-top: 0.4rem;">
              Access Admin Dashboard
            </button>
          </form>

          <p style="text-align: center; margin: 1.2rem 0 0; font-size: 0.88rem; color: var(--color-text-soft);">
            <a href="#/">Return to Pearl Frost Storefront</a>
          </p>
        </div>
      </div>
    </main>
  `;
}

function attachAdminLoginEvents() {
  const fillBtn = document.getElementById('fill-demo-admin');
  const form = document.getElementById('admin-login-form');
  if (!form) return;

  if (fillBtn) {
    fillBtn.addEventListener('click', () => {
      document.getElementById('admin-email').value = DEMO_ADMIN_CREDENTIALS.email;
      document.getElementById('admin-password').value = DEMO_ADMIN_CREDENTIALS.password;
      document.getElementById('admin-login-error').style.display = 'none';
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value.trim();
    const password = document.getElementById('admin-password').value;
    const emailErr = document.getElementById('admin-email-err');
    const passErr = document.getElementById('admin-password-err');
    const formErr = document.getElementById('admin-login-error');

    emailErr.textContent = '';
    passErr.textContent = '';
    formErr.style.display = 'none';

    let valid = true;
    if (!email || !email.includes('@')) {
      emailErr.textContent = 'Please enter a valid admin email address.';
      valid = false;
    }
    if (!password) {
      passErr.textContent = 'Please enter the admin password.';
      valid = false;
    }
    if (!valid) return;

    const result = loginAdmin(email, password);
    if (!result.ok) {
      formErr.textContent = result.message;
      formErr.style.display = 'block';
      return;
    }

    showToast('Signed in to Admin Console', 'success');
    navigateTo('#/admin');
  });
}

function renderAdminShell(activeSection, title, bodyHtml) {
  return `
    <div class="admin-shell">
      <aside class="admin-sidebar" aria-label="Admin navigation">
        <div>
          <a href="#/admin" aria-label="Pearl Frost Admin Home">${renderPearlLogo(true)}</a>
          <div style="margin-top: 0.6rem; font-size: 0.74rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-champagne);">
            Admin Console
          </div>
        </div>

        <nav aria-label="Admin sections">
          <ul class="admin-nav">
            <li>
              <a href="#/admin" class="admin-nav-link ${activeSection === 'dashboard' ? 'active' : ''}">
                Dashboard Overview
              </a>
            </li>
            <li>
              <a href="#/admin/products" class="admin-nav-link ${activeSection === 'products' ? 'active' : ''}">
                Product Management
              </a>
            </li>
            <li>
              <a href="#/admin/orders" class="admin-nav-link ${activeSection === 'orders' ? 'active' : ''}">
                Order Management
              </a>
            </li>
          </ul>
        </nav>

        <div style="margin-top: auto; display: flex; flex-direction: column; gap: 0.6rem; border-top: 1px solid rgba(197,210,218,0.2); padding-top: 1rem;">
          <a href="#/" class="admin-nav-link">View Storefront</a>
          <button type="button" id="admin-sync-api" class="admin-nav-link" style="background: none; border: 0; text-align: left; cursor: pointer;">
            Refresh API Catalogue
          </button>
          <button type="button" id="admin-reset-demo" class="admin-nav-link" style="background: none; border: 0; text-align: left; cursor: pointer;">
            Reset Demo Data
          </button>
          <button type="button" id="admin-logout-btn" class="admin-nav-link" style="background: none; border: 0; text-align: left; cursor: pointer; color: #f1b4b9;">
            Logout Admin
          </button>
        </div>
      </aside>

      <div class="admin-main">
        <header class="admin-topbar">
          <div>
            <span class="eyebrow">Single-Store Management</span>
            <h1 style="font-size: 1.5rem; margin: 0.15rem 0 0;">${escapeHtml(title)}</h1>
          </div>
          <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
            <span class="nav-user-pill">Demo Admin: ${escapeHtml(DEMO_ADMIN_CREDENTIALS.name)}</span>
          </div>
        </header>

        <main id="main-content" class="admin-content">
          ${renderCacheStatusBanner()}
          ${bodyHtml}
        </main>
      </div>
    </div>
  `;
}

function attachAdminShellEvents() {
  const logoutBtn = document.getElementById('admin-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      logoutAdmin();
      showToast('Admin signed out.');
      navigateTo('#/admin-login');
    });
  }

  const syncBtn = document.getElementById('admin-sync-api');
  if (syncBtn) {
    syncBtn.addEventListener('click', async () => {
      showToast('Refreshing RouteMisr product catalogue...');
      await loadCatalogue({ force: true });
      renderCurrentRoute();
    });
  }

  const retryBtn = document.getElementById('retry-api-sync-btn');
  if (retryBtn) {
    retryBtn.addEventListener('click', async () => {
      await loadCatalogue({ force: true });
      renderCurrentRoute();
    });
  }

  const resetBtn = document.getElementById('admin-reset-demo');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      openConfirmModal(
        'Reset Local Demo Data?',
        'This clears local products, price overrides, deleted API IDs, carts, and restores demo orders/accounts (API cache is preserved).',
        () => {
          resetDemoData();
          showToast('Local demo data restored.', 'success');
          navigateTo('#/admin-login');
        }
      );
    });
  }
}

/* ---------- 10. Admin Dashboard ---------- */
function renderAdminDashboardScreen() {
  if (!isAdminLoggedIn()) {
    navigateTo('#/admin-login');
    return '';
  }

  const products = getProducts();
  const orders = getOrders();
  const pendingOrders = orders.filter((o) => o.status === 'Pending');
  const completedOrders = orders.filter((o) => o.status === 'Completed');
  const lowStockProducts = products.filter((p) => p.stock <= STORE_CONFIG.lowStockThreshold);

  const recentOrders = orders.slice(0, 5);

  const bodyHtml = `
    <section aria-label="Store metrics" class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Products</div>
        <div class="kpi-value">${products.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Orders</div>
        <div class="kpi-value">${orders.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Pending Orders</div>
        <div class="kpi-value">${pendingOrders.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Completed Orders</div>
        <div class="kpi-value">${completedOrders.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Low-Stock Items</div>
        <div class="kpi-value">${lowStockProducts.length}</div>
      </div>
    </section>

    <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1.8rem;">
      <a href="#/admin/products" class="btn btn-pearl">Manage Products</a>
      <a href="#/admin/orders" class="btn btn-pearl-outline">Manage Orders</a>
    </div>

    <div class="split-layout">
      <section class="panel-card" aria-labelledby="recent-orders-heading">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h2 id="recent-orders-heading" style="font-size: 1.25rem; margin: 0;">Recent Orders</h2>
          <a href="#/admin/orders" style="font-size: 0.88rem; font-weight: 600;">View all</a>
        </div>
        ${recentOrders.length === 0 ? '<p style="color: var(--color-text-soft);">No orders placed yet.</p>' : `
          <div class="table-wrap" style="border: 0;">
            <table class="data-table" style="min-width: 480px;">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${recentOrders.map((order) => `
                  <tr>
                    <td><strong>${escapeHtml(order.orderNumber)}</strong></td>
                    <td>${escapeHtml(order.customerName)}</td>
                    <td>${formatPrice(order.total)}</td>
                    <td><span class="status-badge status-${order.status.toLowerCase()}">${escapeHtml(order.status)}</span></td>
                    <td>
                      <button type="button" class="btn btn-sm btn-pearl-outline js-view-order" data-order="${escapeHtml(order.orderNumber)}">
                        Details
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <section class="panel-card" aria-labelledby="low-stock-heading">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h2 id="low-stock-heading" style="font-size: 1.25rem; margin: 0;">Low-Stock Alerts (&le; ${STORE_CONFIG.lowStockThreshold})</h2>
          <a href="#/admin/products" style="font-size: 0.88rem; font-weight: 600;">Inventory</a>
        </div>
        ${lowStockProducts.length === 0
          ? '<div class="notice notice-success" style="margin: 0;">All products are well stocked.</div>'
          : `<div style="display: flex; flex-direction: column; gap: 0.75rem;">
              ${lowStockProducts.slice(0, 8).map((p) => `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.7rem; background: var(--color-pearl); border-radius: var(--radius-sm);">
                  <div>
                    <div style="font-weight: 600; font-size: 0.92rem;">${escapeHtml(p.name)}</div>
                    <div style="font-size: 0.8rem; color: var(--color-text-soft);">${escapeHtml(p.category)}</div>
                  </div>
                  <span class="status-badge ${p.stock === 0 ? 'status-out' : 'status-low'}">
                    ${p.stock === 0 ? 'Out of Stock' : `${p.stock} left`}
                  </span>
                </div>
              `).join('')}
            </div>`
        }
      </section>
    </div>
  `;

  return renderAdminShell('dashboard', 'Dashboard Overview', bodyHtml);
}

function attachAdminDashboardEvents() {
  attachAdminShellEvents();
  document.querySelectorAll('.js-view-order').forEach((btn) => {
    btn.addEventListener('click', () => {
      const order = getOrderByNumber(btn.dataset.order);
      if (order) openOrderDetailsModal(order);
    });
  });
}

/* ---------- 11. Admin Product Management ---------- */
let adminProductFilter = { search: '', category: 'All' };

function renderAdminProductsScreen() {
  if (!isAdminLoggedIn()) {
    navigateTo('#/admin-login');
    return '';
  }

  const allProducts = getProducts();
  const categories = getCategories();
  const categoryNames = Array.from(new Set([
    ...categories.map((c) => c.name),
    ...allProducts.map((p) => p.category)
  ])).filter(Boolean);

  const filtered = allProducts.filter((p) => {
    const matchCat = adminProductFilter.category === 'All' || p.category === adminProductFilter.category;
    const q = adminProductFilter.search.trim().toLowerCase();
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const bodyHtml = `
    <div class="shop-toolbar">
      <div class="shop-inputs" style="flex: 1;">
        <label for="admin-prod-search" class="sr-only">Search products</label>
        <input type="search" id="admin-prod-search" class="form-control" style="max-width: 260px;"
          placeholder="Search product name..." value="${escapeHtml(adminProductFilter.search)}" />

        <label for="admin-prod-cat" class="sr-only">Filter by category</label>
        <select id="admin-prod-cat" class="form-select" style="max-width: 210px;">
          <option value="All" ${adminProductFilter.category === 'All' ? 'selected' : ''}>All Categories</option>
          ${categoryNames.map((name) => `
            <option value="${escapeHtml(name)}" ${adminProductFilter.category === name ? 'selected' : ''}>
              ${escapeHtml(name)}
            </option>
          `).join('')}
        </select>
      </div>

      <button type="button" id="admin-add-product-btn" class="btn btn-pearl">
        + Add Local Product
      </button>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Image</th>
            <th>Product</th>
            <th>Category</th>
            <th>Price (EGP)</th>
            <th>Stock</th>
            <th>Availability</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length === 0 ? `
            <tr>
              <td colspan="7" style="text-align: center; padding: 2.5rem; color: var(--color-text-soft);">
                No products match your current filter.
              </td>
            </tr>
          ` : filtered.map((p) => {
            const availBadge = p.stock === 0
              ? '<span class="status-badge status-out">Out of Stock</span>'
              : p.stock <= STORE_CONFIG.lowStockThreshold
                ? '<span class="status-badge status-low">Low Stock</span>'
                : '<span class="status-badge status-completed">In Stock</span>';

            const sourceTag = p.source === 'api'
              ? '<span class="status-badge status-processing" style="font-size: 0.7rem;">API</span>'
              : '<span class="status-badge status-pending" style="font-size: 0.7rem;">Local</span>';

            return `
              <tr>
                <td>
                  <img
                    src="${escapeHtml(p.image)}"
                    alt="${escapeHtml(p.name)}"
                    class="table-thumb"
                    onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                  />
                </td>
                <td>
                  <strong>${escapeHtml(p.name)}</strong>
                  <div style="margin-top: 0.2rem; display: flex; align-items: center; gap: 0.4rem;">
                    ${sourceTag}
                    <span style="font-size: 0.75rem; color: var(--color-text-soft);">ID: ${escapeHtml(p.id.slice(-8))}</span>
                  </div>
                </td>
                <td>${escapeHtml(p.category)}</td>
                <td>
                  <strong>${formatPrice(p.price)}</strong>
                  ${p.hasPriceOverride ? `
                    <div style="font-size: 0.76rem; color: var(--color-text-soft);">
                      API: <span style="text-decoration: line-through;">${formatPrice(p.originalPrice)}</span>
                    </div>
                  ` : ''}
                </td>
                <td>
                  <div><strong>${p.stock}</strong></div>
                  <div style="font-size: 0.72rem; color: var(--color-text-soft);">${escapeHtml(p.stockSource)}</div>
                </td>
                <td>${availBadge}</td>
                <td>
                  <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
                    <button type="button" class="btn btn-sm btn-pearl-outline js-edit-product" data-id="${escapeHtml(p.id)}">Edit</button>
                    ${p.source === 'api' && p.hasPriceOverride ? `
                      <button type="button" class="btn btn-sm btn-champagne js-restore-price" data-id="${escapeHtml(p.id)}" title="Restore original API price">
                        Restore Price
                      </button>
                    ` : ''}
                    <button type="button" class="btn btn-sm btn-danger-outline js-delete-product" data-id="${escapeHtml(p.id)}">Delete</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;

  return renderAdminShell('products', 'Product Management', bodyHtml);
}

function attachAdminProductsEvents() {
  attachAdminShellEvents();

  const searchInput = document.getElementById('admin-prod-search');
  const catSelect = document.getElementById('admin-prod-cat');
  const addBtn = document.getElementById('admin-add-product-btn');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      adminProductFilter.search = e.target.value;
      renderCurrentRoute();
      const el = document.getElementById('admin-prod-search');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }

  if (catSelect) {
    catSelect.addEventListener('change', (e) => {
      adminProductFilter.category = e.target.value;
      renderCurrentRoute();
    });
  }

  if (addBtn) {
    addBtn.addEventListener('click', () => openProductModal(null));
  }

  document.querySelectorAll('.js-edit-product').forEach((btn) => {
    btn.addEventListener('click', () => {
      const product = getProductById(btn.dataset.id);
      if (product) openProductModal(product);
    });
  });

  document.querySelectorAll('.js-restore-price').forEach((btn) => {
    btn.addEventListener('click', () => {
      const updated = restoreOriginalApiPrice(btn.dataset.id);
      if (updated) {
        showToast(`Restored API price (${formatPrice(updated.originalPrice)}) for ${updated.name}.`, 'success');
        renderCurrentRoute();
      }
    });
  });

  document.querySelectorAll('.js-delete-product').forEach((btn) => {
    btn.addEventListener('click', () => {
      const product = getProductById(btn.dataset.id);
      if (!product) return;
      openConfirmModal(
        'Delete Product?',
        `Remove "${product.name}" from the Pearl Frost storefront?`,
        () => {
          deleteProduct(product.id);
          showToast('Product removed.', 'success');
          renderCurrentRoute();
        }
      );
    });
  });
}

function openProductModal(existingProduct) {
  const isEdit = Boolean(existingProduct);
  const prod = existingProduct || {
    name: '',
    category: WINTER_CATEGORY_NAMES[0],
    price: '',
    stock: STORE_CONFIG.defaultDemoStock,
    image: '',
    featured: false,
    description: '',
    source: 'local',
    originalPrice: null,
    hasPriceOverride: false
  };

  const categoryOptions = Array.from(new Set([
    ...WINTER_CATEGORY_NAMES,
    ...getCategories().map((c) => c.name),
    prod.category
  ])).filter(Boolean);

  const modalHtml = `
    <div class="modal-header">
      <div>
        <h2 style="font-size: 1.35rem; margin: 0;">${isEdit ? 'Edit Product' : 'Add Local Product'}</h2>
        ${isEdit ? `<span style="font-size: 0.78rem; color: var(--color-text-soft);">Source: ${prod.source === 'api' ? 'RouteMisr API (local overrides)' : 'Local Store Product'}</span>` : ''}
      </div>
      <button type="button" class="btn btn-sm btn-pearl-outline js-close-modal" aria-label="Close modal">Close</button>
    </div>

    <div class="image-preview-box">
      <img
        id="prod-image-preview"
        src="${escapeHtml(prod.image || IMAGE_FALLBACK_DATA_URI)}"
        alt="Product image preview"
        onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
      />
    </div>

    <form id="product-crud-form" novalidate>
      <div class="form-group">
        <label for="prod-name" class="form-label">Product Name</label>
        <input type="text" id="prod-name" class="form-control" required value="${escapeHtml(prod.name)}" placeholder="e.g., Glacier Wool Wrap Coat" />
        <div class="field-error" id="prod-name-err"></div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem;">
        <div class="form-group">
          <label for="prod-category" class="form-label">Category</label>
          <select id="prod-category" class="form-select">
            ${categoryOptions.map((name) => `
              <option value="${escapeHtml(name)}" ${prod.category === name ? 'selected' : ''}>${escapeHtml(name)}</option>
            `).join('')}
          </select>
        </div>

        <div class="form-group">
          <label for="prod-image" class="form-label">Image URL</label>
          <input type="url" id="prod-image" class="form-control" value="${escapeHtml(prod.image)}" placeholder="https://..." />
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem;">
        <div class="form-group">
          <label for="prod-price" class="form-label">
            Price (EGP)
            ${prod.source === 'api' && prod.originalPrice !== null ? `<span style="font-weight: 400; color: var(--color-text-soft);">(API: ${formatPrice(prod.originalPrice)})</span>` : ''}
          </label>
          <input type="number" id="prod-price" class="form-control" min="1" step="0.01" required value="${prod.price}" />
          <div class="field-error" id="prod-price-err"></div>
        </div>

        <div class="form-group">
          <label for="prod-stock" class="form-label">Demo Stock Quantity</label>
          <input type="number" id="prod-stock" class="form-control" min="0" step="1" required value="${prod.stock}" />
          <div class="field-error" id="prod-stock-err"></div>
        </div>
      </div>

      <div class="form-group">
        <label for="prod-desc" class="form-label">Description</label>
        <textarea id="prod-desc" class="form-control" rows="3" required placeholder="Describe fabric, fit, and winter details...">${escapeHtml(prod.description)}</textarea>
        <div class="field-error" id="prod-desc-err"></div>
      </div>

      <div class="form-group" style="display: flex; align-items: center; gap: 0.5rem;">
        <input type="checkbox" id="prod-featured" ${prod.featured ? 'checked' : ''} />
        <label for="prod-featured" style="font-size: 0.9rem; cursor: pointer;">Feature this product on Homepage</label>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.7rem; flex-wrap: wrap; margin-top: 1.2rem;">
        <div>
          ${isEdit && prod.source === 'api' && prod.hasPriceOverride ? `
            <button type="button" class="btn btn-sm btn-champagne" id="modal-restore-price-btn">
              Restore API Price (${formatPrice(prod.originalPrice)})
            </button>
          ` : ''}
        </div>
        <div style="display: flex; gap: 0.7rem;">
          <button type="button" class="btn btn-pearl-outline js-close-modal">Cancel</button>
          <button type="submit" class="btn btn-pearl">${isEdit ? 'Save Changes' : 'Create Product'}</button>
        </div>
      </div>
    </form>
  `;

  openModal(modalHtml);

  const imageInput = document.getElementById('prod-image');
  const previewImg = document.getElementById('prod-image-preview');
  if (imageInput && previewImg) {
    imageInput.addEventListener('input', () => {
      const val = imageInput.value.trim();
      previewImg.src = val || IMAGE_FALLBACK_DATA_URI;
    });
  }

  const restoreBtn = document.getElementById('modal-restore-price-btn');
  if (restoreBtn && existingProduct) {
    restoreBtn.addEventListener('click', () => {
      document.getElementById('prod-price').value = existingProduct.originalPrice;
      restoreOriginalApiPrice(existingProduct.id);
      showToast(`Restored original API price: ${formatPrice(existingProduct.originalPrice)}`, 'success');
      closeModal();
      renderCurrentRoute();
    });
  }

  const form = document.getElementById('product-crud-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('prod-name').value.trim();
    const category = document.getElementById('prod-category').value;
    const image = document.getElementById('prod-image').value.trim();
    const price = Number(document.getElementById('prod-price').value);
    const stock = Number(document.getElementById('prod-stock').value);
    const description = document.getElementById('prod-desc').value.trim();
    const featured = document.getElementById('prod-featured').checked;

    document.getElementById('prod-name-err').textContent = '';
    document.getElementById('prod-price-err').textContent = '';
    document.getElementById('prod-stock-err').textContent = '';
    document.getElementById('prod-desc-err').textContent = '';

    let valid = true;
    if (name.length < 2) {
      document.getElementById('prod-name-err').textContent = 'Enter a product name (at least 2 characters).';
      valid = false;
    }
    if (!Number.isFinite(price) || price <= 0) {
      document.getElementById('prod-price-err').textContent = 'Enter a valid price greater than 0.';
      valid = false;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      document.getElementById('prod-stock-err').textContent = 'Stock must be 0 or a positive whole number.';
      valid = false;
    }
    if (description.length < 10) {
      document.getElementById('prod-desc-err').textContent = 'Please provide a brief description (at least 10 characters).';
      valid = false;
    }
    if (!valid) return;

    if (isEdit) {
      updateProduct(existingProduct.id, { name, category, image, price, stock, description, featured });
      showToast(`Updated "${name}".`, 'success');
    } else {
      addProduct({ name, category, image, price, stock, description, featured });
      showToast(`Added "${name}" to catalogue.`, 'success');
    }

    closeModal();
    renderCurrentRoute();
  });
}

/* ---------- 12. Admin Order Management ---------- */
let adminOrderStatusFilter = 'All';

function renderAdminOrdersScreen() {
  if (!isAdminLoggedIn()) {
    navigateTo('#/admin-login');
    return '';
  }

  const allOrders = getOrders();
  const filtered = adminOrderStatusFilter === 'All'
    ? allOrders
    : allOrders.filter((o) => o.status === adminOrderStatusFilter);

  const bodyHtml = `
    <div class="shop-toolbar">
      <div class="filter-pills" role="group" aria-label="Filter orders by status">
        ${['All', ...ORDER_STATUSES].map((status) => `
          <button type="button" class="pill-btn js-order-filter ${adminOrderStatusFilter === status ? 'active' : ''}" data-status="${status}">
            ${status}
          </button>
        `).join('')}
      </div>
      <span style="font-size: 0.88rem; color: var(--color-text-soft);">
        Showing ${filtered.length} of ${allOrders.length} orders
      </span>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Customer</th>
            <th>Date</th>
            <th>Total</th>
            <th>Status</th>
            <th>Update Status</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length === 0 ? `
            <tr>
              <td colspan="7" style="text-align: center; padding: 2.5rem; color: var(--color-text-soft);">
                No orders found for "${escapeHtml(adminOrderStatusFilter)}".
              </td>
            </tr>
          ` : filtered.map((order) => `
            <tr>
              <td><strong>${escapeHtml(order.orderNumber)}</strong></td>
              <td>
                <div>${escapeHtml(order.customerName)}</div>
                <div style="font-size: 0.78rem; color: var(--color-text-soft);">${escapeHtml(order.customerEmail)}</div>
              </td>
              <td>${formatDate(order.createdAt)}</td>
              <td><strong>${formatPrice(order.total)}</strong></td>
              <td><span class="status-badge status-${order.status.toLowerCase()}">${escapeHtml(order.status)}</span></td>
              <td>
                <label for="status-${escapeHtml(order.orderNumber)}" class="sr-only">Update status for ${escapeHtml(order.orderNumber)}</label>
                <select id="status-${escapeHtml(order.orderNumber)}" class="form-select js-status-select" data-order="${escapeHtml(order.orderNumber)}" style="min-width: 140px; padding: 0.4rem 0.6rem;">
                  ${ORDER_STATUSES.map((st) => `
                    <option value="${st}" ${order.status === st ? 'selected' : ''}>${st}</option>
                  `).join('')}
                </select>
              </td>
              <td>
                <button type="button" class="btn btn-sm btn-pearl-outline js-view-order" data-order="${escapeHtml(order.orderNumber)}">
                  View
                </button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  return renderAdminShell('orders', 'Order Management', bodyHtml);
}

function attachAdminOrdersEvents() {
  attachAdminShellEvents();

  document.querySelectorAll('.js-order-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminOrderStatusFilter = btn.dataset.status;
      renderCurrentRoute();
    });
  });

  document.querySelectorAll('.js-status-select').forEach((select) => {
    select.addEventListener('change', (e) => {
      const orderNumber = select.dataset.order;
      const nextStatus = e.target.value;
      updateOrderStatus(orderNumber, nextStatus);
      showToast(`Order ${orderNumber} updated to ${nextStatus}.`, 'success');
      renderCurrentRoute();
    });
  });

  document.querySelectorAll('.js-view-order').forEach((btn) => {
    btn.addEventListener('click', () => {
      const order = getOrderByNumber(btn.dataset.order);
      if (order) openOrderDetailsModal(order);
    });
  });
}

function openOrderDetailsModal(order) {
  const modalHtml = `
    <div class="modal-header">
      <div>
        <span class="eyebrow">Order Summary</span>
        <h2 style="font-size: 1.35rem; margin: 0.15rem 0 0;">${escapeHtml(order.orderNumber)}</h2>
      </div>
      <button type="button" class="btn btn-sm btn-pearl-outline js-close-modal">Close</button>
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 1rem;">
      <span style="font-size: 0.88rem; color: var(--color-text-soft);">Placed on ${formatDate(order.createdAt)}</span>
      <span class="status-badge status-${order.status.toLowerCase()}">${escapeHtml(order.status)}</span>
    </div>

    <div class="notice notice-info" style="font-size: 0.88rem;">
      <strong>Shipping To:</strong> ${escapeHtml(order.customerName)}<br />
      ${escapeHtml(order.address)}, ${escapeHtml(order.city)}<br />
      Phone: ${escapeHtml(order.phone)} &bull; Email: ${escapeHtml(order.customerEmail)}<br />
      Payment: ${escapeHtml(order.paymentMethod || 'Simulated Store Checkout')}
      ${order.notes ? `<br />Notes: ${escapeHtml(order.notes)}` : ''}
    </div>

    <h3 style="font-size: 1.05rem; margin: 1rem 0 0.6rem;">Items</h3>
    <div style="display: flex; flex-direction: column; gap: 0.65rem; margin-bottom: 1rem;">
      ${order.items.map((item) => `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.8rem; padding: 0.55rem; background: var(--color-pearl); border-radius: var(--radius-sm);">
          <div style="display: flex; align-items: center; gap: 0.7rem;">
            <img
              src="${escapeHtml(item.image || IMAGE_FALLBACK_DATA_URI)}"
              alt="${escapeHtml(item.name)}"
              style="width: 44px; height: 50px; object-fit: cover; border-radius: 6px;"
              onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
            />
            <div>
              <div style="font-weight: 600; font-size: 0.9rem;">${escapeHtml(item.name)}</div>
              <div style="font-size: 0.8rem; color: var(--color-text-soft);">Qty: ${item.quantity} &times; ${formatPrice(item.price)}</div>
            </div>
          </div>
          <strong>${formatPrice(item.subtotal !== undefined ? item.subtotal : item.quantity * item.price)}</strong>
        </div>
      `).join('')}
    </div>

    <div class="summary-row summary-total">
      <span>Order Total</span>
      <span>${formatPrice(order.total)}</span>
    </div>
  `;

  openModal(modalHtml);
}
