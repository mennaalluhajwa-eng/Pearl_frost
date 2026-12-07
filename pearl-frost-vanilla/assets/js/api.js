/* =========================================================================
   Pearl Frost — RouteMisr Read-Only Product & Category API Client
   Uses native fetch() with AbortController timeout and page deduplication.
   ========================================================================= */

const API_BASE_URL = 'https://ecommerce.routemisr.com/api/v1';
const API_TIMEOUT_MS = 10000;

async function fetchJsonWithTimeout(url, timeoutMs = API_TIMEOUT_MS) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`API returned status ${response.status}`);
    }
    return await response.json();
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('The product catalogue request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timerId);
  }
}

function mapApiProduct(raw) {
  const id = String(raw._id || raw.id || '');
  const image =
    raw.imageCover ||
    (Array.isArray(raw.images) && raw.images.length > 0 ? raw.images[0] : '') ||
    IMAGE_FALLBACK_DATA_URI;

  return {
    id,
    name: raw.title || 'Untitled Piece',
    originalPrice: Number(raw.price) || 0,
    description: raw.description || 'Winter boutique piece from the Pearl Frost collection.',
    image,
    category: raw.category && raw.category.name ? raw.category.name : 'Uncategorized',
    categoryId: raw.category && raw.category._id ? String(raw.category._id) : '',
    ratingsAverage: typeof raw.ratingsAverage === 'number' ? raw.ratingsAverage : null,
    apiQuantity: typeof raw.quantity === 'number' && raw.quantity >= 0 ? raw.quantity : null,
    featured: false,
    source: 'api'
  };
}

function mapApiCategory(raw) {
  return {
    id: String(raw._id || raw.id || ''),
    name: raw.name || 'Collection',
    image: raw.image || IMAGE_FALLBACK_DATA_URI
  };
}

function isWinterFashionCategory(categoryName) {
  if (!categoryName) return false;
  const normalized = categoryName.trim().toLowerCase();
  return WINTER_CATEGORY_NAMES.some((wanted) => wanted.toLowerCase() === normalized);
}

/**
 * Fetches all pages of GET /products using metadata.numberOfPages,
 * deduplicates by product ID, and filters to Women's Fashion & Men's Fashion.
 */
async function fetchAllFashionProductsFromApi() {
  const firstPage = await fetchJsonWithTimeout(`${API_BASE_URL}/products?page=1`);
  const totalPages = (firstPage.metadata && firstPage.metadata.numberOfPages) || 1;
  let rawProducts = Array.isArray(firstPage.data) ? firstPage.data : [];

  if (totalPages > 1) {
    const pageRequests = [];
    for (let page = 2; page <= totalPages; page++) {
      pageRequests.push(fetchJsonWithTimeout(`${API_BASE_URL}/products?page=${page}`));
    }
    const pageResponses = await Promise.all(pageRequests);
    pageResponses.forEach((res) => {
      if (Array.isArray(res.data)) {
        rawProducts = rawProducts.concat(res.data);
      }
    });
  }

  // Deduplicate by _id/id and keep only Women's Fashion & Men's Fashion
  const seenIds = new Set();
  const fashionProducts = [];

  for (const raw of rawProducts) {
    const mapped = mapApiProduct(raw);
    if (!mapped.id || seenIds.has(mapped.id)) continue;
    seenIds.add(mapped.id);

    if (isWinterFashionCategory(mapped.category)) {
      fashionProducts.push(mapped);
    }
  }

  return fashionProducts;
}

async function fetchFashionCategoriesFromApi() {
  const res = await fetchJsonWithTimeout(`${API_BASE_URL}/categories`);
  const rawCats = Array.isArray(res.data) ? res.data : [];
  return rawCats
    .map(mapApiCategory)
    .filter((cat) => isWinterFashionCategory(cat.name));
}

async function fetchCatalogueFromApi() {
  const [products, categories] = await Promise.all([
    fetchAllFashionProductsFromApi(),
    fetchFashionCategoriesFromApi()
  ]);

  return {
    products,
    categories,
    cachedAt: new Date().toISOString()
  };
}
