/* =========================================================================
   Pearl Frost — Customer Storefront, Router, Continuous Rain & API State
   ========================================================================= */

let catalogueStatus = 'idle'; // 'idle' | 'loading' | 'live' | 'cached' | 'error'
let catalogueError = '';
let cataloguePromise = null;
let postLoginRedirect = '';

let shopState = {
  search: '',
  category: 'All',
  sort: 'featured'
};

/* ---------- Shared Helpers ---------- */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 EGP';
  return `${num.toLocaleString('en-US')} EGP`;
}

function formatDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function navigateTo(hash) {
  if (window.location.hash === hash) {
    renderCurrentRoute();
  } else {
    window.location.hash = hash;
  }
}

function showToast(message, variant = 'info') {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${variant}`;
  toast.textContent = message;
  region.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s ease-out';
    setTimeout(() => toast.remove(), 260);
  }, 2800);
}

function openModal(innerHtml) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true">
      <div class="modal-dialog">${innerHtml}</div>
    </div>
  `;

  root.querySelectorAll('.js-close-modal').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  const backdrop = root.querySelector('.modal-backdrop');
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
}

function openConfirmModal(title, message, onConfirm) {
  openModal(`
    <div class="modal-header">
      <h2 style="font-size: 1.3rem; margin: 0;">${escapeHtml(title)}</h2>
      <button type="button" class="btn btn-sm btn-pearl-outline js-close-modal">Close</button>
    </div>
    <p style="color: var(--color-text-soft); margin-bottom: 1.4rem;">${escapeHtml(message)}</p>
    <div style="display: flex; justify-content: flex-end; gap: 0.7rem;">
      <button type="button" class="btn btn-pearl-outline js-close-modal">Cancel</button>
      <button type="button" class="btn btn-pearl" id="modal-confirm-btn">Confirm</button>
    </div>
  `);

  document.getElementById('modal-confirm-btn').addEventListener('click', () => {
    closeModal();
    onConfirm();
  });
}

function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

function renderPearlLogo(light = false) {
  const gradId = light ? 'pearlShineLight' : 'pearlShine';
  return `
    <span class="logo ${light ? 'logo-light' : ''}">
      <svg class="logo-mark" viewBox="0 0 64 40" role="img" aria-label="${STORE_CONFIG.name} logo">
        <defs>
          <radialGradient id="${gradId}" cx="35%" cy="30%" r="75%">
            <stop offset="0" style="stop-color: var(--color-surface);" />
            <stop offset="0.55" style="stop-color: var(--color-ice-blue);" />
            <stop offset="1" style="stop-color: var(--color-primary);" />
          </radialGradient>
        </defs>
        <circle cx="18" cy="22" r="13" fill="url(#${gradId})" stroke="var(--color-primary-dark)" stroke-width="1" />
        <circle cx="34" cy="18" r="15" fill="url(#${gradId})" stroke="var(--color-primary-dark)" stroke-width="1" />
        <circle cx="50" cy="22" r="11" fill="url(#${gradId})" stroke="var(--color-primary-dark)" stroke-width="1" />
        <circle cx="29" cy="12" r="3.2" fill="var(--color-surface)" opacity="0.9" />
      </svg>
      <span class="logo-words">
        <span class="logo-name">${STORE_CONFIG.name}</span>
        <span class="logo-sub">Winter Elegance</span>
      </span>
    </span>
  `;
}

function updateCartBadge(animate = false) {
  const badge = document.getElementById('nav-cart-badge');
  if (!badge) return;
  const count = getCartCount();
  badge.textContent = String(count);
  badge.setAttribute('aria-label', `${count} items in cart`);
  if (animate) {
    badge.classList.remove('bump');
    void badge.offsetWidth;
    badge.classList.add('bump');
  }
}

/* ---------- Catalogue Loading, Caching & Fallback ---------- */

async function loadCatalogue({ force = false } = {}) {
  if (cataloguePromise && !force) return cataloguePromise;

  catalogueStatus = 'loading';
  catalogueError = '';

  cataloguePromise = (async () => {
    try {
      const payload = await fetchCatalogueFromApi();
      saveApiCache(payload);
      catalogueStatus = 'live';
      catalogueError = '';
    } catch (err) {
      const cache = getApiCache();
      if (cache && Array.isArray(cache.products) && cache.products.length > 0) {
        catalogueStatus = 'cached';
        catalogueError = err.message || 'Live API is currently unreachable.';
      } else {
        catalogueStatus = 'error';
        catalogueError = err.message || 'Unable to load the Pearl Frost product catalogue.';
      }
    } finally {
      cataloguePromise = null;
    }
  })();

  return cataloguePromise;
}

function renderCacheStatusBanner() {
  if (catalogueStatus !== 'cached') return '';
  const cache = getApiCache();
  const cachedDate = cache && cache.cachedAt ? formatDate(cache.cachedAt) : 'recently';
  return `
    <div class="cache-banner" role="status">
      <span>
        <strong>Cached Catalogue:</strong> Showing saved product data from ${escapeHtml(cachedDate)} (live API unavailable).
      </span>
      <button type="button" id="retry-api-sync-btn" class="btn btn-sm btn-pearl-outline">
        Retry Live Sync
      </button>
    </div>
  `;
}

function renderCatalogueLoader(label = 'Loading the Winter Elegance collection...') {
  return `
    <div class="loader-wrap" role="status" aria-live="polite">
      <div class="pearl-spinner" aria-hidden="true"></div>
      <p style="margin: 0;">${escapeHtml(label)}</p>
    </div>
  `;
}

function renderCatalogueErrorState() {
  return `
    <div class="empty-state" role="alert">
      <span class="empty-icon" style="background: rgba(199, 110, 118, 0.14); color: #8b363f;">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      </span>
      <h2 style="font-size: 1.55rem;">Catalogue temporarily unavailable</h2>
      <p style="color: var(--color-text-soft); max-width: 30rem; margin: 0.4rem auto 1.4rem;">
        ${escapeHtml(catalogueError || 'Could not connect to the RouteMisr product API, and no cached catalogue was found.')}
      </p>
      <button type="button" id="retry-catalogue-btn" class="btn btn-pearl">Retry Connection</button>
    </div>
  `;
}

function attachRetryCatalogueEvents() {
  const retryBtn = document.getElementById('retry-catalogue-btn');
  if (retryBtn) {
    retryBtn.addEventListener('click', async () => {
      renderCurrentRouteWithLoader();
    });
  }
  const syncBtn = document.getElementById('retry-api-sync-btn');
  if (syncBtn) {
    syncBtn.addEventListener('click', async () => {
      await loadCatalogue({ force: true });
      renderCurrentRoute();
    });
  }
}

/* ---------- Continuous Rain on Glass Effect (Homepage Hero Only) ---------- */

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

function mountRainEffect() {
  const container = document.getElementById('hero-rain-layer');
  if (!container) return;

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    container.innerHTML = '';
    return;
  }

  // Prevent duplicate children if called again
  if (container.dataset.mounted === 'true') return;
  container.dataset.mounted = 'true';

  const random = seededRandom(7);
  const streakCount = 26;
  const dropletCount = 7;

  let html = '<div class="rain-mist"></div><div class="rain-sheen"></div>';

  for (let i = 0; i < streakCount; i++) {
    const left = `${(i / streakCount) * 100 + random() * (100 / streakCount)}%`;
    const length = `${70 + random() * 120}px`;
    const duration = `${1.6 + random() * 1.8}s`;
    const delay = `${-random() * 3}s`;
    const opacity = (0.25 + random() * 0.45).toFixed(2);
    html += `<span class="rain-streak" style="left:${left};height:${length};animation-duration:${duration};animation-delay:${delay};--streak-opacity:${opacity};"></span>`;
  }

  for (let i = 0; i < dropletCount; i++) {
    const left = `${6 + random() * 88}%`;
    const size = `${5 + random() * 5}px`;
    const duration = `${4 + random() * 2.5}s`;
    const delay = `${random() * 1.5}s`;
    html += `<span class="rain-droplet" style="left:${left};width:${size};height:${size};animation-duration:${duration};animation-delay:${delay};"></span>`;
  }

  container.innerHTML = html;
}

/* ---------- Scroll Reveal Observer ---------- */

function setupScrollReveals() {
  const items = document.querySelectorAll('.reveal');
  if (!items.length) return;

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  items.forEach((el) => observer.observe(el));
}

/* ---------- Storefront Layout Shell ---------- */

function renderStorefrontShell(activeRoute, mainHtml) {
  const user = getCurrentUser();
  const cartCount = getCartCount();

  return `
    <div class="announcement-bar" role="note">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span>${STORE_CONFIG.edition} &mdash; ${STORE_CONFIG.tagline}</span>
    </div>

    <header class="site-header" id="site-header">
      <div class="container navbar-inner">
        <a href="#/" aria-label="Pearl Frost home">${renderPearlLogo(false)}</a>

        <button type="button" class="nav-toggle" id="nav-toggle-btn" aria-expanded="false" aria-controls="main-nav-menu" aria-label="Toggle navigation">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>

        <nav class="nav-collapse" id="main-nav-menu" aria-label="Primary navigation">
          <ul class="nav-links">
            <li><a href="#/" class="nav-link ${activeRoute === 'home' ? 'active' : ''}">Home</a></li>
            <li><a href="#/shop" class="nav-link ${activeRoute === 'shop' ? 'active' : ''}">Shop</a></li>
            ${user ? `<li><a href="#/orders" class="nav-link ${activeRoute === 'orders' ? 'active' : ''}">My Orders</a></li>` : ''}
            <li><a href="#/admin-login" class="nav-link ${activeRoute === 'admin-login' ? 'active' : ''}">Admin</a></li>
          </ul>

          <ul class="nav-actions">
            <li>
              <a href="#/cart" class="nav-link ${activeRoute === 'cart' ? 'active' : ''}">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M6 7h12l1 13H5L6 7z" />
                  <path d="M9 7V5a3 3 0 0 1 6 0v2" />
                </svg>
                <span>Cart</span>
                <span id="nav-cart-badge" class="cart-badge" aria-label="${cartCount} items in cart">${cartCount}</span>
              </a>
            </li>
            ${user ? `
              <li><span class="nav-user-pill">Hi, ${escapeHtml(user.name.split(' ')[0])}</span></li>
              <li><button type="button" id="logout-btn" class="btn btn-sm btn-pearl-outline">Logout</button></li>
            ` : `
              <li><a href="#/login" class="nav-link ${activeRoute === 'login' ? 'active' : ''}">Login</a></li>
              <li><a href="#/register" class="btn btn-sm btn-pearl">Register</a></li>
            `}
          </ul>
        </nav>
      </div>
    </header>

    ${mainHtml}

    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            ${renderPearlLogo(true)}
            <p style="margin-top: 1rem; max-width: 24rem; font-size: 0.9rem; color: var(--color-frost-gray);">
              ${STORE_CONFIG.tagline}. A single-store online shopping prototype powered by the RouteMisr fashion catalogue and localStorage.
            </p>
          </div>

          <div>
            <h3 class="footer-title">Storefront</h3>
            <ul class="footer-list">
              <li><a href="#/">Home</a></li>
              <li><a href="#/shop">Shop Collection</a></li>
              <li><a href="#/cart">Shopping Cart</a></li>
              <li><a href="#/orders">My Orders</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Customer</h3>
            <ul class="footer-list">
              <li><a href="#/login">Customer Login</a></li>
              <li><a href="#/register">Create Account</a></li>
              <li><a href="#/checkout">Checkout</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Administration</h3>
            <ul class="footer-list">
              <li><a href="#/admin-login">Admin Login</a></li>
              <li><a href="#/admin">Admin Dashboard</a></li>
              <li><button type="button" id="footer-reset-demo" class="footer-link-btn">Reset Demo Data</button></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} Pearl Frost &mdash; University Software Engineering Prototype</span>
          <span>Demo Authentication &amp; Simulated Checkout</span>
        </div>
      </div>
    </footer>
  `;
}

function attachStorefrontShellEvents() {
  const header = document.getElementById('site-header');
  const toggleBtn = document.getElementById('nav-toggle-btn');
  const menu = document.getElementById('main-nav-menu');

  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if (toggleBtn && menu) {
    toggleBtn.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(open));
    });
    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menu.classList.remove('open');
        toggleBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      logoutUser();
      updateCartBadge(false);
      showToast('You have signed out.');
      navigateTo('#/login');
    });
  }

  const resetBtn = document.getElementById('footer-reset-demo');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      openConfirmModal(
        'Reset Local Demo Data?',
        'This clears local products, price overrides, deleted API IDs, carts, and restores demo orders/accounts.',
        () => {
          resetDemoData();
          showToast('Local demo data restored.', 'success');
          navigateTo('#/');
        }
      );
    });
  }

  attachRetryCatalogueEvents();
}

/* ---------- Reusable Product Card ---------- */

function renderProductCard(product, index = 0) {
  const stockBadge = product.stock === 0
    ? '<span class="stock-pill out">Out of Stock</span>'
    : product.stock <= STORE_CONFIG.lowStockThreshold
      ? `<span class="stock-pill low">Only ${product.stock} left</span>`
      : `<span class="stock-pill">${product.stock} in stock</span>`;

  return `
    <article class="product-card" style="animation-delay: ${Math.min(index * 50, 320)}ms;">
      <a href="#/product/${escapeHtml(product.id)}" class="product-card-link">
        <div class="product-image-box">
          <img
            src="${escapeHtml(product.image)}"
            alt="${escapeHtml(product.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
          />
          ${stockBadge}
        </div>
        <div class="product-body">
          <span class="product-category">${escapeHtml(product.category)}</span>
          <h3 class="product-title">${escapeHtml(product.name)}</h3>
          <div class="product-meta">
            <div>
              <span class="product-price">${formatPrice(product.price)}</span>
              ${product.hasPriceOverride ? `<span class="price-original">${formatPrice(product.originalPrice)}</span>` : ''}
            </div>
            ${typeof product.ratingsAverage === 'number' ? `
              <span class="product-rating" title="Customer rating">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="var(--color-champagne)" stroke="var(--color-primary-dark)" stroke-width="1.5" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                ${product.ratingsAverage.toFixed(1)}
              </span>
            ` : ''}
          </div>
        </div>
      </a>
      <div class="product-action">
        <button
          type="button"
          class="btn btn-pearl btn-sm js-add-to-cart"
          data-id="${escapeHtml(product.id)}"
          ${product.stock === 0 ? 'disabled' : ''}
        >
          ${product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
        </button>
      </div>
    </article>
  `;
}

function attachAddToCartButtons() {
  document.querySelectorAll('.js-add-to-cart').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = addToCart(btn.dataset.id, 1);
      if (res.ok) {
        updateCartBadge(true);
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'danger');
      }
    });
  });
}

/* ---------- 1. Homepage ---------- */

function renderHomeScreen() {
  const products = getProducts();
  const categories = getCategories();
  const heroProduct = products.find((p) => p.stock > 0) || products[0];
  const featuredCandidates = products.filter((p) => p.featured);
  const featured = (featuredCandidates.length > 0 ? featuredCandidates : products).slice(0, 4);
  const seasonal = products.slice(0, 3);
  const storyProduct = products[1] || heroProduct;

  let catalogueSectionsHtml = '';
  if (catalogueStatus === 'loading' && products.length === 0) {
    catalogueSectionsHtml = `<section class="section"><div class="container">${renderCatalogueLoader()}</div></section>`;
  } else if (catalogueStatus === 'error' && products.length === 0) {
    catalogueSectionsHtml = `<section class="section"><div class="container">${renderCatalogueErrorState()}</div></section>`;
  } else if (products.length === 0) {
    catalogueSectionsHtml = `
      <section class="section">
        <div class="container">
          <div class="empty-state">
            <h2 style="font-size: 1.5rem;">Winter fashion collection is currently empty</h2>
            <p style="color: var(--color-text-soft); margin-bottom: 1.2rem;">
              No Women's Fashion or Men's Fashion items were returned from the catalogue.
            </p>
            <button type="button" id="retry-catalogue-btn" class="btn btn-pearl-outline">Refresh Catalogue</button>
          </div>
        </div>
      </section>
    `;
  } else {
    catalogueSectionsHtml = `
      <section class="section" id="categories-section">
        <div class="container reveal">
          ${renderCacheStatusBanner()}
          <div class="section-heading">
            <span class="eyebrow">Curated Departments</span>
            <h2>Find your corner of the collection</h2>
            <p>Tailored winter fashion departments from our boutique catalogue.</p>
          </div>

          <div class="category-grid" style="grid-template-columns: repeat(${Math.min(Math.max(categories.length, 1), 4)}, minmax(0, 1fr)); max-width: ${categories.length <= 2 ? '560px' : '100%'}; margin: 0 auto;">
            ${categories.map((cat) => `
              <a href="#/shop" class="category-card js-category-jump" data-category="${escapeHtml(cat.name)}">
                <span class="category-image-wrap">
                  <img
                    src="${escapeHtml(cat.image)}"
                    alt="${escapeHtml(cat.name)}"
                    loading="lazy"
                    onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                  />
                </span>
                <span class="category-name">${escapeHtml(cat.name)}</span>
              </a>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="section section-pearl">
        <div class="container reveal">
          <div class="section-heading">
            <span class="eyebrow">Featured</span>
            <h2>Chosen for the season</h2>
            <p>Real fashion pieces from the catalogue with live local inventory and EGP pricing.</p>
          </div>

          <div class="product-grid">
            ${featured.map((p, idx) => renderProductCard(p, idx)).join('')}
          </div>

          <div style="text-align: center; margin-top: 2.2rem;">
            <a href="#/shop" class="btn btn-pearl-outline">View All Products</a>
          </div>
        </div>
      </section>

      <section class="section section-lavender">
        <div class="container reveal">
          <div class="seasonal-grid">
            <div>
              <span class="eyebrow">The Seasonal Edit</span>
              <h2 style="font-size: clamp(1.9rem, 3.5vw, 2.5rem); margin: 0.6rem 0 1rem;">Winter, in three pieces</h2>
              <p style="color: var(--color-text-soft); margin-bottom: 1.5rem;">
                A focused edit for cold, bright mornings. Select any piece to inspect sizing, stock, and details.
              </p>
              <a href="#/shop" class="btn btn-pearl">Explore the Edit</a>
            </div>

            <div class="seasonal-tiles">
              ${seasonal.map((p) => `
                <a href="#/product/${escapeHtml(p.id)}" class="seasonal-tile">
                  <img
                    src="${escapeHtml(p.image)}"
                    alt="${escapeHtml(p.name)}"
                    loading="lazy"
                    onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                  />
                  <span class="tile-glass">
                    <span>${escapeHtml(p.name)}</span>
                    <strong>${formatPrice(p.price)}</strong>
                  </span>
                </a>
              `).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container reveal">
          <div class="story-grid">
            <div>
              <span class="eyebrow">Our Story</span>
              <h2 style="font-size: clamp(1.9rem, 3.5vw, 2.6rem); margin: 0.6rem 0 1.2rem;">
                Inspired by the light on frozen glass
              </h2>
              <p style="color: var(--color-text-soft); max-width: 34rem;">
                ${STORE_CONFIG.name} began as a calm winter boutique concept: soft pearl whites,
                icy blues, and champagne accents paired with a clear, reliable online shopping workflow.
              </p>
              <p style="color: var(--color-text-soft); max-width: 34rem; margin-bottom: 0;">
                Product photography and descriptions are loaded live from the RouteMisr catalogue,
                while your shopping bag, demo stock, and orders remain cleanly managed in your browser.
              </p>
            </div>

            <div class="story-visual">
              ${storyProduct ? `
                <img
                  src="${escapeHtml(storyProduct.image)}"
                  alt="${escapeHtml(storyProduct.name)}"
                  loading="lazy"
                  onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                />
              ` : ''}
              <span class="pearl-dot" aria-hidden="true"></span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  const mainHtml = `
    <main id="main-content">
      <section class="hero">
        <div id="hero-rain-layer" class="rain-layer" aria-hidden="true"></div>
        <div class="container hero-inner">
          <div class="hero-grid">
            <div class="hero-text">
              <span class="eyebrow">${STORE_CONFIG.edition}</span>
              <h1 class="hero-title">Soft light, quiet <em>luxury</em></h1>
              <p class="hero-lead">
                ${STORE_CONFIG.name} brings a calm, pearl-bright winter wardrobe to your door.
                Explore curated fashion pieces with real photography and instant EGP pricing.
              </p>
              <div class="hero-buttons">
                <a href="#/shop" class="btn btn-pearl">Shop the Collection</a>
                <a href="#categories-section" id="browse-cat-anchor" class="btn btn-pearl-outline">Browse Categories</a>
              </div>
            </div>

            <div class="hero-visual">
              <span class="orb orb-one" aria-hidden="true"></span>
              <span class="orb orb-two" aria-hidden="true"></span>
              <div class="hero-arch">
                <img
                  src="${escapeHtml(heroProduct ? heroProduct.image : IMAGE_FALLBACK_DATA_URI)}"
                  alt="${escapeHtml(heroProduct ? heroProduct.name : 'Pearl Frost Winter Collection')}"
                  onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                />
              </div>
              ${heroProduct ? `
                <a href="#/product/${escapeHtml(heroProduct.id)}" class="hero-chip">
                  <span class="chip-label">Featured piece</span>
                  <span class="chip-name">${escapeHtml(heroProduct.name)}</span>
                  <span class="chip-price">${formatPrice(heroProduct.price)}</span>
                </a>
              ` : ''}
            </div>
          </div>
        </div>
      </section>

      ${catalogueSectionsHtml}

      <section class="section section-pearl">
        <div class="container reveal">
          <div class="newsletter-panel">
            <span class="eyebrow">Winter Collection 2026</span>
            <h2 style="font-size: clamp(1.7rem, 3vw, 2.3rem); margin: 0.4rem 0;">Step into the cold season</h2>
            <p style="max-width: 32rem; margin: 0 auto 1.5rem; color: var(--color-text-soft);">
              Browse the complete Women's and Men's Winter Elegance catalogue, compare prices in EGP, and place your simulated order.
            </p>
            <a href="#/shop" class="btn btn-pearl">Explore the Full Collection</a>
          </div>
        </div>
      </section>
    </main>
  `;

  return renderStorefrontShell('home', mainHtml);
}

function attachHomeEvents() {
  mountRainEffect();
  setupScrollReveals();
  attachAddToCartButtons();

  const browseBtn = document.getElementById('browse-cat-anchor');
  if (browseBtn) {
    browseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById('categories-section');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  }

  document.querySelectorAll('.js-category-jump').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      shopState.category = link.dataset.category;
      navigateTo('#/shop');
    });
  });
}

/* ---------- 2. Shop / Products ---------- */

function renderShopScreen() {
  const allProducts = getProducts();
  const categories = getCategories();
  const categoryNames = Array.from(new Set([
    ...categories.map((c) => c.name),
    ...allProducts.map((p) => p.category)
  ])).filter(Boolean);

  if (catalogueStatus === 'loading' && allProducts.length === 0) {
    return renderStorefrontShell('shop', `
      <main id="main-content" class="page-wrap">
        <div class="container">${renderCatalogueLoader()}</div>
      </main>
    `);
  }

  if (catalogueStatus === 'error' && allProducts.length === 0) {
    return renderStorefrontShell('shop', `
      <main id="main-content" class="page-wrap">
        <div class="container">${renderCatalogueErrorState()}</div>
      </main>
    `);
  }

  const q = shopState.search.trim().toLowerCase();
  let filtered = allProducts.filter((p) => {
    const matchCat = shopState.category === 'All' || p.category === shopState.category;
    const matchSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  if (shopState.sort === 'price-asc') {
    filtered = [...filtered].sort((a, b) => a.price - b.price);
  } else if (shopState.sort === 'price-desc') {
    filtered = [...filtered].sort((a, b) => b.price - a.price);
  } else if (shopState.sort === 'name-asc') {
    filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }

  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="page-header">
          <span class="eyebrow">Winter Collection</span>
          <h1 class="page-title">Shop Pearl Frost</h1>
          <p class="page-lead">Curated Women's and Men's fashion from the boutique catalogue with live demo inventory.</p>
        </div>

        ${renderCacheStatusBanner()}

        <div class="shop-toolbar">
          <div class="filter-pills" role="group" aria-label="Filter products by category">
            ${['All', ...categoryNames].map((cat) => `
              <button type="button" class="pill-btn js-cat-pill ${shopState.category === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">
                ${escapeHtml(cat)}
              </button>
            `).join('')}
          </div>

          <div class="shop-inputs">
            <label for="shop-search" class="sr-only">Search products</label>
            <input type="search" id="shop-search" class="form-control" style="min-width: 210px;"
              placeholder="Search products..." value="${escapeHtml(shopState.search)}" />

            <label for="shop-sort" class="sr-only">Sort products</label>
            <select id="shop-sort" class="form-select" style="min-width: 175px;">
              <option value="featured" ${shopState.sort === 'featured' ? 'selected' : ''}>Sort: Featured</option>
              <option value="price-asc" ${shopState.sort === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
              <option value="price-desc" ${shopState.sort === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
              <option value="name-asc" ${shopState.sort === 'name-asc' ? 'selected' : ''}>Name: A to Z</option>
            </select>
          </div>
        </div>

        ${filtered.length === 0 ? `
          <div class="empty-state">
            <h2 style="font-size: 1.5rem;">No winter fashion pieces found</h2>
            <p style="color: var(--color-text-soft); margin-bottom: 1.2rem;">
              Try clearing your search or selecting another category.
            </p>
            <button type="button" id="clear-shop-filters" class="btn btn-pearl-outline">Reset Filters</button>
          </div>
        ` : `
          <div class="product-grid">
            ${filtered.map((p, idx) => renderProductCard(p, idx)).join('')}
          </div>
        `}
      </div>
    </main>
  `;

  return renderStorefrontShell('shop', mainHtml);
}

function attachShopEvents() {
  attachAddToCartButtons();

  document.querySelectorAll('.js-cat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      shopState.category = btn.dataset.cat;
      renderCurrentRoute();
    });
  });

  const searchInput = document.getElementById('shop-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      shopState.search = e.target.value;
      renderCurrentRoute();
      const el = document.getElementById('shop-search');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }

  const sortSelect = document.getElementById('shop-sort');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      shopState.sort = e.target.value;
      renderCurrentRoute();
    });
  }

  const clearBtn = document.getElementById('clear-shop-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      shopState = { search: '', category: 'All', sort: 'featured' };
      renderCurrentRoute();
    });
  }
}

/* ---------- 3. Product Details ---------- */

function renderProductDetailsScreen(productId) {
  if (catalogueStatus === 'loading' && getProducts().length === 0) {
    return renderStorefrontShell('shop', `
      <main id="main-content" class="page-wrap">
        <div class="container">${renderCatalogueLoader()}</div>
      </main>
    `);
  }

  const product = getProductById(productId);
  if (!product) {
    return renderStorefrontShell('shop', `
      <main id="main-content" class="page-wrap">
        <div class="container">
          <div class="empty-state">
            <h1>Product not found</h1>
            <p style="color: var(--color-text-soft); margin-bottom: 1.2rem;">This piece may have been removed from the catalogue.</p>
            <a href="#/shop" class="btn btn-pearl">Return to Shop</a>
          </div>
        </div>
      </main>
    `);
  }

  const related = getProducts()
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  const stockStatus = product.stock === 0
    ? '<span class="status-badge status-out">Out of Stock</span>'
    : product.stock <= STORE_CONFIG.lowStockThreshold
      ? `<span class="status-badge status-low">Low Stock &mdash; ${product.stock} remaining</span>`
      : `<span class="status-badge status-completed">In Stock &mdash; ${product.stock} available</span>`;

  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Home</a> / <a href="#/shop">Shop</a> / <span>${escapeHtml(product.name)}</span>
        </nav>

        <div class="detail-grid">
          <div class="detail-image-card">
            <img
              src="${escapeHtml(product.image)}"
              alt="${escapeHtml(product.name)}"
              onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
            />
          </div>

          <div>
            <span class="eyebrow">${escapeHtml(product.category)}</span>
            <h1 class="page-title" style="margin-top: 0.4rem;">${escapeHtml(product.name)}</h1>
            <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.8rem;">
              ${stockStatus}
              ${typeof product.ratingsAverage === 'number' ? `<span class="product-rating">Rating: ${product.ratingsAverage.toFixed(1)} / 5</span>` : ''}
            </div>
            <div class="detail-price">
              ${formatPrice(product.price)}
              ${product.hasPriceOverride ? `<span class="price-original">${formatPrice(product.originalPrice)}</span>` : ''}
            </div>
            <p style="color: var(--color-text-soft); margin-bottom: 1.8rem;">${escapeHtml(product.description)}</p>

            ${product.stock > 0 ? `
              <div style="display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem;">
                <div>
                  <span style="display: block; font-size: 0.78rem; color: var(--color-text-soft); margin-bottom: 0.3rem;">Quantity</span>
                  <div class="qty-control">
                    <button type="button" id="detail-qty-minus" aria-label="Decrease quantity">&minus;</button>
                    <span id="detail-qty-value">1</span>
                    <button type="button" id="detail-qty-plus" aria-label="Increase quantity">+</button>
                  </div>
                </div>

                <button type="button" id="detail-add-btn" class="btn btn-pearl" style="flex: 1; min-width: 200px; margin-top: 1.15rem;">
                  Add to Cart
                </button>
              </div>
            ` : `
              <div class="notice notice-danger">This item is currently sold out. Check back soon or browse similar pieces below.</div>
            `}

            <a href="#/shop" class="btn btn-pearl-outline btn-sm">Back to Shop</a>
          </div>
        </div>

        ${related.length > 0 ? `
          <section style="margin-top: 4rem;">
            <h2 style="font-size: 1.65rem; margin-bottom: 1.4rem;">More in ${escapeHtml(product.category)}</h2>
            <div class="product-grid">
              ${related.map((p, idx) => renderProductCard(p, idx)).join('')}
            </div>
          </section>
        ` : ''}
      </div>
    </main>
  `;

  return renderStorefrontShell('shop', mainHtml);
}

function attachProductDetailsEvents(productId) {
  attachAddToCartButtons();
  const product = getProductById(productId);
  if (!product || product.stock <= 0) return;

  let qty = 1;
  const qtyEl = document.getElementById('detail-qty-value');
  const minusBtn = document.getElementById('detail-qty-minus');
  const plusBtn = document.getElementById('detail-qty-plus');
  const addBtn = document.getElementById('detail-add-btn');

  if (minusBtn) {
    minusBtn.addEventListener('click', () => {
      if (qty > 1) {
        qty--;
        qtyEl.textContent = String(qty);
      }
    });
  }

  if (plusBtn) {
    plusBtn.addEventListener('click', () => {
      if (qty < product.stock) {
        qty++;
        qtyEl.textContent = String(qty);
      } else {
        showToast(`Maximum available stock is ${product.stock}.`, 'danger');
      }
    });
  }

  if (addBtn) {
    addBtn.addEventListener('click', () => {
      const res = addToCart(product.id, qty);
      if (res.ok) {
        updateCartBadge(true);
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'danger');
      }
    });
  }
}

/* ---------- 4. Customer Login ---------- */

function renderLoginScreen() {
  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="auth-card">
          <span class="eyebrow">Demo Authentication Only</span>
          <h1 class="page-title" style="font-size: 2rem;">Customer Sign In</h1>
          <p class="page-lead" style="font-size: 0.92rem; margin-bottom: 1.3rem;">
            Sign in with your localStorage demo account to complete checkout and view your private order history.
          </p>

          <div class="notice notice-info" style="font-size: 0.85rem;">
            <strong>Demo Customer (localStorage):</strong><br />
            <code>${DEMO_CUSTOMER_ACCOUNT.email}</code> / <code>${DEMO_CUSTOMER_ACCOUNT.password}</code>
            <div style="margin-top: 0.5rem;">
              <button type="button" id="fill-demo-customer" class="btn btn-sm btn-pearl-outline">Fill Demo Customer</button>
            </div>
          </div>

          <div id="login-error" class="notice notice-danger" style="display: none;" role="alert"></div>

          <form id="customer-login-form" novalidate>
            <div class="form-group">
              <label for="login-email" class="form-label">Email Address</label>
              <input type="email" id="login-email" class="form-control" required placeholder="clara@pearlfrost.demo" />
              <div class="field-error" id="login-email-err"></div>
            </div>

            <div class="form-group">
              <label for="login-password" class="form-label">Password</label>
              <input type="password" id="login-password" class="form-control" required placeholder="Enter your password" />
              <div class="field-error" id="login-password-err"></div>
            </div>

            <button type="submit" class="btn btn-pearl" style="width: 100%; margin-top: 0.4rem;">Sign In</button>
          </form>

          <p style="text-align: center; margin: 1.3rem 0 0; font-size: 0.9rem; color: var(--color-text-soft);">
            New to Pearl Frost? <a href="#/register" style="font-weight: 600;">Create an account</a>
          </p>
        </div>
      </div>
    </main>
  `;

  return renderStorefrontShell('login', mainHtml);
}

function attachLoginEvents() {
  const fillBtn = document.getElementById('fill-demo-customer');
  const form = document.getElementById('customer-login-form');
  if (!form) return;

  if (fillBtn) {
    fillBtn.addEventListener('click', () => {
      document.getElementById('login-email').value = DEMO_CUSTOMER_ACCOUNT.email;
      document.getElementById('login-password').value = DEMO_CUSTOMER_ACCOUNT.password;
      document.getElementById('login-error').style.display = 'none';
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const emailErr = document.getElementById('login-email-err');
    const passErr = document.getElementById('login-password-err');
    const formErr = document.getElementById('login-error');

    emailErr.textContent = '';
    passErr.textContent = '';
    formErr.style.display = 'none';

    let valid = true;
    if (!email || !email.includes('@')) {
      emailErr.textContent = 'Please enter a valid email address.';
      valid = false;
    }
    if (!password) {
      passErr.textContent = 'Please enter your password.';
      valid = false;
    }
    if (!valid) return;

    const res = loginUser(email, password);
    if (!res.ok) {
      formErr.textContent = res.message;
      formErr.style.display = 'block';
      return;
    }

    showToast(`Welcome back, ${res.user.name}!`, 'success');
    const target = postLoginRedirect || '#/shop';
    postLoginRedirect = '';
    navigateTo(target);
  });
}

/* ---------- 5. Customer Register ---------- */

function renderRegisterScreen() {
  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="auth-card">
          <span class="eyebrow">Demo Registration Only</span>
          <h1 class="page-title" style="font-size: 2rem;">Create Account</h1>
          <p class="page-lead" style="font-size: 0.92rem; margin-bottom: 1.3rem;">
            Register a local demo customer profile for checkout and private order history.
          </p>

          <div id="register-feedback" style="display: none;"></div>

          <form id="customer-register-form" novalidate>
            <div class="form-group">
              <label for="reg-name" class="form-label">Full Name</label>
              <input type="text" id="reg-name" class="form-control" required placeholder="e.g., Salma Ahmed" />
              <div class="field-error" id="reg-name-err"></div>
            </div>

            <div class="form-group">
              <label for="reg-email" class="form-label">Email Address</label>
              <input type="email" id="reg-email" class="form-control" required placeholder="salma@example.com" />
              <div class="field-error" id="reg-email-err"></div>
            </div>

            <div class="form-group">
              <label for="reg-phone" class="form-label">Phone Number</label>
              <input type="tel" id="reg-phone" class="form-control" required placeholder="+20 100 000 0000" />
              <div class="field-error" id="reg-phone-err"></div>
            </div>

            <div class="form-group">
              <label for="reg-password" class="form-label">Password (min 6 characters)</label>
              <input type="password" id="reg-password" class="form-control" required placeholder="Create a password" />
              <div class="field-error" id="reg-password-err"></div>
            </div>

            <div class="form-group">
              <label for="reg-confirm" class="form-label">Confirm Password</label>
              <input type="password" id="reg-confirm" class="form-control" required placeholder="Re-enter password" />
              <div class="field-error" id="reg-confirm-err"></div>
            </div>

            <button type="submit" class="btn btn-pearl" style="width: 100%; margin-top: 0.4rem;">Create Account</button>
          </form>

          <p style="text-align: center; margin: 1.3rem 0 0; font-size: 0.9rem; color: var(--color-text-soft);">
            Already have an account? <a href="#/login" style="font-weight: 600;">Sign in</a>
          </p>
        </div>
      </div>
    </main>
  `;

  return renderStorefrontShell('register', mainHtml);
}

function attachRegisterEvents() {
  const form = document.getElementById('customer-register-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const phone = document.getElementById('reg-phone').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;

    ['name', 'email', 'phone', 'password', 'confirm'].forEach((f) => {
      document.getElementById(`reg-${f}-err`).textContent = '';
    });
    const feedback = document.getElementById('register-feedback');
    feedback.style.display = 'none';

    let valid = true;
    if (name.length < 2) {
      document.getElementById('reg-name-err').textContent = 'Please enter your full name.';
      valid = false;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById('reg-email-err').textContent = 'Please enter a valid email address.';
      valid = false;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      document.getElementById('reg-phone-err').textContent = 'Please enter a valid phone number (at least 8 digits).';
      valid = false;
    }
    if (password.length < 6) {
      document.getElementById('reg-password-err').textContent = 'Password must be at least 6 characters.';
      valid = false;
    }
    if (password !== confirm) {
      document.getElementById('reg-confirm-err').textContent = 'Passwords do not match.';
      valid = false;
    }
    if (!valid) return;

    const res = registerUser({ name, email, phone, password });
    if (!res.ok) {
      feedback.className = 'notice notice-danger';
      feedback.textContent = res.message;
      feedback.style.display = 'block';
      return;
    }

    showToast('Account created! Welcome to Pearl Frost.', 'success');
    const target = postLoginRedirect || '#/shop';
    postLoginRedirect = '';
    navigateTo(target);
  });
}

/* ---------- 6. Shopping Cart ---------- */

function renderCartScreen() {
  const items = getCartDetailed();
  const total = getCartTotal();
  const user = getCurrentUser();

  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="page-header">
          <span class="eyebrow">Your Selection</span>
          <h1 class="page-title">Shopping Bag</h1>
        </div>

        ${items.length === 0 ? `
          <div class="empty-state">
            <span class="empty-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M6 7h12l1 13H5L6 7z" />
                <path d="M9 7V5a3 3 0 0 1 6 0v2" />
              </svg>
            </span>
            <h2 style="font-size: 1.6rem;">Your bag is currently empty</h2>
            <p style="color: var(--color-text-soft); max-width: 28rem; margin: 0.4rem auto 1.4rem;">
              Explore our winter fashion collection to begin your order.
            </p>
            <a href="#/shop" class="btn btn-pearl">Continue Shopping</a>
          </div>
        ` : `
          <div class="split-layout">
            <section class="panel-card" aria-label="Cart items">
              ${items.map(({ product, quantity, subtotal }) => `
                <article class="cart-item">
                  <img
                    src="${escapeHtml(product.image)}"
                    alt="${escapeHtml(product.name)}"
                    onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                  />
                  <div>
                    <span class="product-category">${escapeHtml(product.category)}</span>
                    <h2 style="font-size: 1.12rem; margin: 0.2rem 0;">
                      <a href="#/product/${escapeHtml(product.id)}" style="color: var(--color-text);">${escapeHtml(product.name)}</a>
                    </h2>
                    <div style="font-size: 0.88rem; color: var(--color-text-soft);">
                      Unit price: ${formatPrice(product.price)} &bull; ${product.stock} in stock
                    </div>
                  </div>

                  <div class="cart-item-actions" style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.5rem;">
                    <div class="qty-control">
                      <button type="button" class="js-cart-minus" data-id="${escapeHtml(product.id)}" data-qty="${quantity}" aria-label="Decrease quantity">&minus;</button>
                      <span>${quantity}</span>
                      <button type="button" class="js-cart-plus" data-id="${escapeHtml(product.id)}" data-qty="${quantity}" aria-label="Increase quantity">+</button>
                    </div>
                    <strong style="font-size: 1rem;">${formatPrice(subtotal)}</strong>
                    <button type="button" class="btn btn-sm btn-danger-outline js-cart-remove" data-id="${escapeHtml(product.id)}">
                      Remove
                    </button>
                  </div>
                </article>
              `).join('')}
            </section>

            <aside class="panel-card" aria-label="Order summary">
              <h2 style="font-size: 1.35rem; margin-bottom: 1rem;">Order Summary</h2>
              <div class="summary-row">
                <span>Items (${getCartCount()})</span>
                <span>${formatPrice(total)}</span>
              </div>
              <div class="summary-row">
                <span>Winter Boutique Delivery</span>
                <span style="color: var(--color-success); font-weight: 600;">Complimentary</span>
              </div>
              <div class="summary-row summary-total">
                <span>Order Total</span>
                <span>${formatPrice(total)}</span>
              </div>

              ${!user ? `
                <div class="notice notice-info" style="font-size: 0.84rem; margin-top: 1rem;">
                  Customer sign-in is required before proceeding to checkout.
                </div>
              ` : ''}

              <div style="display: flex; flex-direction: column; gap: 0.7rem; margin-top: 1.2rem;">
                <a href="#/checkout" class="btn btn-pearl">${user ? 'Proceed to Checkout' : 'Sign In & Checkout'}</a>
                <a href="#/shop" class="btn btn-pearl-outline">Continue Shopping</a>
              </div>
            </aside>
          </div>
        `}
      </div>
    </main>
  `;

  return renderStorefrontShell('cart', mainHtml);
}

function attachCartEvents() {
  document.querySelectorAll('.js-cart-minus').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.qty) - 1;
      updateCartQuantity(btn.dataset.id, next);
      updateCartBadge(true);
      renderCurrentRoute();
    });
  });

  document.querySelectorAll('.js-cart-plus').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.qty) + 1;
      const res = updateCartQuantity(btn.dataset.id, next);
      if (!res.ok) {
        showToast(res.message, 'danger');
        return;
      }
      updateCartBadge(true);
      renderCurrentRoute();
    });
  });

  document.querySelectorAll('.js-cart-remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeFromCart(btn.dataset.id);
      updateCartBadge(true);
      showToast('Item removed from bag.');
      renderCurrentRoute();
    });
  });
}

/* ---------- 7. Checkout (Login Required + Simulated Payment) ---------- */

function renderCheckoutScreen() {
  const user = getCurrentUser();
  if (!user) {
    postLoginRedirect = '#/checkout';
    showToast('Please sign in to proceed to checkout.', 'info');
    navigateTo('#/login');
    return '';
  }

  const items = getCartDetailed();
  if (items.length === 0) {
    navigateTo('#/cart');
    return '';
  }

  const total = getCartTotal();

  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="page-header">
          <span class="eyebrow">Final Step</span>
          <h1 class="page-title">Simulated Checkout</h1>
          <p class="page-lead">Enter your delivery details below. Payment is simulated for this university prototype.</p>
        </div>

        <div class="split-layout">
          <section class="panel-card">
            <div class="notice notice-info" style="font-size: 0.88rem;">
              <strong>Simulated Payment Notice:</strong> No real credit card, banking, or external payment gateway is connected.
            </div>

            <div id="checkout-error" class="notice notice-danger" style="display: none;" role="alert"></div>

            <form id="checkout-form" novalidate>
              <h2 style="font-size: 1.25rem; margin-bottom: 1rem;">Shipping Information</h2>

              <div class="form-group">
                <label for="chk-name" class="form-label">Full Name</label>
                <input type="text" id="chk-name" class="form-control" required value="${escapeHtml(user.name)}" />
                <div class="field-error" id="chk-name-err"></div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem;">
                <div class="form-group">
                  <label for="chk-email" class="form-label">Email Address</label>
                  <input type="email" id="chk-email" class="form-control" required value="${escapeHtml(user.email)}" />
                  <div class="field-error" id="chk-email-err"></div>
                </div>

                <div class="form-group">
                  <label for="chk-phone" class="form-label">Phone Number</label>
                  <input type="tel" id="chk-phone" class="form-control" required value="${escapeHtml(user.phone)}" />
                  <div class="field-error" id="chk-phone-err"></div>
                </div>
              </div>

              <div class="form-group">
                <label for="chk-address" class="form-label">Street Address</label>
                <input type="text" id="chk-address" class="form-control" required placeholder="14 El-Gaish Street, Apt 4B" />
                <div class="field-error" id="chk-address-err"></div>
              </div>

              <div class="form-group">
                <label for="chk-city" class="form-label">City</label>
                <input type="text" id="chk-city" class="form-control" required placeholder="Tanta" />
                <div class="field-error" id="chk-city-err"></div>
              </div>

              <div class="form-group">
                <label for="chk-notes" class="form-label">Delivery Notes (Optional)</label>
                <textarea id="chk-notes" class="form-control" rows="2" placeholder="Leave at front desk, etc."></textarea>
              </div>

              <h2 style="font-size: 1.25rem; margin: 1.4rem 0 0.8rem;">Simulated Payment Method</h2>
              <div style="display: flex; flex-direction: column; gap: 0.6rem; margin-bottom: 1.4rem;">
                <label style="display: flex; align-items: center; gap: 0.6rem; padding: 0.8rem; border: 1px solid var(--color-border); border-radius: var(--radius-sm); cursor: pointer;">
                  <input type="radio" name="paymentMethod" value="Cash on Delivery (Demo)" checked />
                  <span><strong>Cash on Delivery (Demo)</strong> &mdash; Pay upon arrival</span>
                </label>
                <label style="display: flex; align-items: center; gap: 0.6rem; padding: 0.8rem; border: 1px solid var(--color-border); border-radius: var(--radius-sm); cursor: pointer;">
                  <input type="radio" name="paymentMethod" value="Simulated Instant Confirmation" />
                  <span><strong>Simulated Instant Confirmation</strong> &mdash; No card required</span>
                </label>
              </div>

              <button type="submit" class="btn btn-pearl" style="width: 100%;">Confirm Order</button>
            </form>
          </section>

          <aside class="panel-card">
            <h2 style="font-size: 1.3rem; margin-bottom: 1rem;">Order Summary</h2>
            <div style="display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1rem;">
              ${items.map(({ product, quantity, subtotal }) => `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.7rem;">
                  <div style="display: flex; align-items: center; gap: 0.65rem;">
                    <img
                      src="${escapeHtml(product.image)}"
                      alt="${escapeHtml(product.name)}"
                      style="width: 48px; height: 54px; object-fit: cover; border-radius: 6px;"
                      onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                    />
                    <div>
                      <div style="font-weight: 600; font-size: 0.9rem;">${escapeHtml(product.name)}</div>
                      <div style="font-size: 0.8rem; color: var(--color-text-soft);">Qty: ${quantity}</div>
                    </div>
                  </div>
                  <strong>${formatPrice(subtotal)}</strong>
                </div>
              `).join('')}
            </div>

            <div class="summary-row summary-total">
              <span>Total</span>
              <span>${formatPrice(total)}</span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  `;

  return renderStorefrontShell('checkout', mainHtml);
}

function attachCheckoutEvents() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fullName = document.getElementById('chk-name').value.trim();
    const email = document.getElementById('chk-email').value.trim();
    const phone = document.getElementById('chk-phone').value.trim();
    const address = document.getElementById('chk-address').value.trim();
    const city = document.getElementById('chk-city').value.trim();
    const notes = document.getElementById('chk-notes').value.trim();
    const paymentMethod = form.querySelector('input[name="paymentMethod"]:checked')?.value;

    ['name', 'email', 'phone', 'address', 'city'].forEach((f) => {
      document.getElementById(`chk-${f}-err`).textContent = '';
    });
    const formErr = document.getElementById('checkout-error');
    formErr.style.display = 'none';

    let valid = true;
    if (fullName.length < 2) {
      document.getElementById('chk-name-err').textContent = 'Please enter your full name.';
      valid = false;
    }
    if (!email || !email.includes('@')) {
      document.getElementById('chk-email-err').textContent = 'Please enter a valid email address.';
      valid = false;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      document.getElementById('chk-phone-err').textContent = 'Please enter a valid phone number.';
      valid = false;
    }
    if (address.length < 5) {
      document.getElementById('chk-address-err').textContent = 'Please enter your delivery street address.';
      valid = false;
    }
    if (city.length < 2) {
      document.getElementById('chk-city-err').textContent = 'Please enter your city.';
      valid = false;
    }
    if (!valid) return;

    const result = createOrder({ fullName, email, phone, address, city, notes, paymentMethod });
    if (!result.ok) {
      formErr.textContent = result.message;
      formErr.style.display = 'block';
      return;
    }

    updateCartBadge(true);
    showToast(`Order ${result.order.orderNumber} confirmed!`, 'success');
    navigateTo(`#/order-confirmation/${result.order.orderNumber}`);
  });
}

/* ---------- 8. Order Confirmation & Private My Orders ---------- */

function renderOrderConfirmationScreen(orderNumber) {
  const user = getCurrentUser();
  if (!user) {
    postLoginRedirect = `#/order-confirmation/${orderNumber}`;
    navigateTo('#/login');
    return '';
  }

  const order = getOrderByNumber(orderNumber);
  if (!order || order.customerId !== user.id) {
    return renderStorefrontShell('orders', `
      <main id="main-content" class="page-wrap">
        <div class="container">
          <div class="empty-state">
            <h1>Order not found</h1>
            <p style="color: var(--color-text-soft); margin-bottom: 1.2rem;">This order does not exist under your account.</p>
            <a href="#/shop" class="btn btn-pearl">Continue Shopping</a>
          </div>
        </div>
      </main>
    `);
  }

  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="panel-card" style="max-width: 720px; margin: 0 auto; padding: 2.3rem;">
          <div style="text-align: center; margin-bottom: 1.8rem;">
            <span class="empty-icon" style="background: rgba(84, 143, 117, 0.14); color: var(--color-success);">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </span>
            <span class="eyebrow">Order Confirmed</span>
            <h1 class="page-title" style="font-size: 2.1rem;">Thank you, ${escapeHtml(order.customerName)}</h1>
            <p style="color: var(--color-text-soft); margin: 0;">
              Your simulated order <strong>${escapeHtml(order.orderNumber)}</strong> has been recorded.
            </p>
          </div>

          <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem; padding: 1rem; background: var(--color-pearl); border-radius: var(--radius-sm); margin-bottom: 1.4rem;">
            <div>
              <div style="font-size: 0.76rem; color: var(--color-text-soft); text-transform: uppercase;">Order Number</div>
              <strong>${escapeHtml(order.orderNumber)}</strong>
            </div>
            <div>
              <div style="font-size: 0.76rem; color: var(--color-text-soft); text-transform: uppercase;">Date</div>
              <strong>${formatDate(order.createdAt)}</strong>
            </div>
            <div>
              <div style="font-size: 0.76rem; color: var(--color-text-soft); text-transform: uppercase;">Status</div>
              <span class="status-badge status-${order.status.toLowerCase()}">${escapeHtml(order.status)}</span>
            </div>
          </div>

          <h2 style="font-size: 1.2rem; margin-bottom: 0.8rem;">Purchased Items</h2>
          <div style="display: flex; flex-direction: column; gap: 0.65rem; margin-bottom: 1.2rem;">
            ${order.items.map((item) => `
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0; border-bottom: 1px solid var(--color-border);">
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                  <img
                    src="${escapeHtml(item.image || IMAGE_FALLBACK_DATA_URI)}"
                    alt="${escapeHtml(item.name)}"
                    style="width: 48px; height: 54px; object-fit: cover; border-radius: 6px;"
                    onerror="this.onerror=null;this.src='${IMAGE_FALLBACK_DATA_URI}';"
                  />
                  <div>
                    <div style="font-weight: 600;">${escapeHtml(item.name)}</div>
                    <div style="font-size: 0.82rem; color: var(--color-text-soft);">Qty: ${item.quantity} &times; ${formatPrice(item.price)}</div>
                  </div>
                </div>
                <strong>${formatPrice(item.subtotal !== undefined ? item.subtotal : item.quantity * item.price)}</strong>
              </div>
            `).join('')}
          </div>

          <div class="summary-row summary-total" style="margin-bottom: 1.6rem;">
            <span>Total Amount</span>
            <span>${formatPrice(order.total)}</span>
          </div>

          <div style="display: flex; gap: 0.8rem; justify-content: center; flex-wrap: wrap;">
            <a href="#/shop" class="btn btn-pearl">Continue Shopping</a>
            <a href="#/orders" class="btn btn-pearl-outline">View My Orders</a>
          </div>
        </div>
      </div>
    </main>
  `;

  return renderStorefrontShell('orders', mainHtml);
}

function renderMyOrdersScreen() {
  const user = getCurrentUser();
  if (!user) {
    postLoginRedirect = '#/orders';
    showToast('Please sign in to view your orders.', 'info');
    navigateTo('#/login');
    return '';
  }

  const orders = getOrdersForCurrentUser();

  const mainHtml = `
    <main id="main-content" class="page-wrap">
      <div class="container">
        <div class="page-header">
          <span class="eyebrow">Private Order History</span>
          <h1 class="page-title">My Orders</h1>
          <p class="page-lead">Showing orders placed by ${escapeHtml(user.name)} (${escapeHtml(user.email)}).</p>
        </div>

        ${orders.length === 0 ? `
          <div class="empty-state">
            <h2 style="font-size: 1.5rem;">No orders yet</h2>
            <p style="color: var(--color-text-soft); margin-bottom: 1.2rem;">Once you place an order, it will appear here with its live status.</p>
            <a href="#/shop" class="btn btn-pearl">Explore Collection</a>
          </div>
        ` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                ${orders.map((o) => `
                  <tr>
                    <td><strong>${escapeHtml(o.orderNumber)}</strong></td>
                    <td>${formatDate(o.createdAt)}</td>
                    <td>${o.items.reduce((sum, i) => sum + i.quantity, 0)} piece(s)</td>
                    <td><strong>${formatPrice(o.total)}</strong></td>
                    <td><span class="status-badge status-${o.status.toLowerCase()}">${escapeHtml(o.status)}</span></td>
                    <td><a href="#/order-confirmation/${escapeHtml(o.orderNumber)}" class="btn btn-sm btn-pearl-outline">View</a></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </main>
  `;

  return renderStorefrontShell('orders', mainHtml);
}

/* ---------- Hash-Based Router ---------- */

function renderCurrentRoute() {
  const app = document.getElementById('app');
  if (!app) return;

  const rawHash = window.location.hash || '#/';
  const path = rawHash.replace(/^#/, '') || '/';

  if (path === '/' || path === '/home') {
    app.innerHTML = renderHomeScreen();
    attachStorefrontShellEvents();
    attachHomeEvents();
  } else if (path === '/shop' || path === '/products') {
    app.innerHTML = renderShopScreen();
    attachStorefrontShellEvents();
    attachShopEvents();
  } else if (path.startsWith('/product/')) {
    const id = decodeURIComponent(path.replace('/product/', ''));
    app.innerHTML = renderProductDetailsScreen(id);
    attachStorefrontShellEvents();
    attachProductDetailsEvents(id);
  } else if (path === '/cart') {
    app.innerHTML = renderCartScreen();
    attachStorefrontShellEvents();
    attachCartEvents();
  } else if (path === '/checkout') {
    const html = renderCheckoutScreen();
    if (html) {
      app.innerHTML = html;
      attachStorefrontShellEvents();
      attachCheckoutEvents();
    }
  } else if (path.startsWith('/order-confirmation/')) {
    const orderNumber = decodeURIComponent(path.replace('/order-confirmation/', ''));
    const html = renderOrderConfirmationScreen(orderNumber);
    if (html) {
      app.innerHTML = html;
      attachStorefrontShellEvents();
    }
  } else if (path === '/orders') {
    const html = renderMyOrdersScreen();
    if (html) {
      app.innerHTML = html;
      attachStorefrontShellEvents();
    }
  } else if (path === '/login') {
    app.innerHTML = renderLoginScreen();
    attachStorefrontShellEvents();
    attachLoginEvents();
  } else if (path === '/register') {
    app.innerHTML = renderRegisterScreen();
    attachStorefrontShellEvents();
    attachRegisterEvents();
  } else if (path === '/admin-login') {
    const html = renderAdminLoginScreen();
    if (html) {
      app.innerHTML = html;
      attachAdminLoginEvents();
    }
  } else if (path === '/admin' || path === '/admin/dashboard') {
    const html = renderAdminDashboardScreen();
    if (html) {
      app.innerHTML = html;
      attachAdminDashboardEvents();
    }
  } else if (path === '/admin/products') {
    const html = renderAdminProductsScreen();
    if (html) {
      app.innerHTML = html;
      attachAdminProductsEvents();
    }
  } else if (path === '/admin/orders') {
    const html = renderAdminOrdersScreen();
    if (html) {
      app.innerHTML = html;
      attachAdminOrdersEvents();
    }
  } else {
    app.innerHTML = renderStorefrontShell('home', `
      <main id="main-content" class="page-wrap">
        <div class="container">
          <div class="empty-state">
            <span class="eyebrow">404</span>
            <h1 class="page-title">Page not found</h1>
            <p style="color: var(--color-text-soft); margin-bottom: 1.4rem;">The page you requested does not exist in this prototype.</p>
            <a href="#/" class="btn btn-pearl">Return Home</a>
          </div>
        </div>
      </main>
    `);
    attachStorefrontShellEvents();
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function renderCurrentRouteWithLoader() {
  const promise = loadCatalogue({ force: true });
  renderCurrentRoute();
  await promise;
  renderCurrentRoute();
}

window.addEventListener('hashchange', renderCurrentRoute);
window.addEventListener('DOMContentLoaded', async () => {
  initStorage();
  const fetchTask = loadCatalogue();
  renderCurrentRoute();
  await fetchTask;
  renderCurrentRoute();
});
