# Pearl Frost — Winter Elegance Edition (Vanilla JS + RouteMisr API)

A single-store Online Shopping System prototype (University Software Engineering Project No. 9) built with pure **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+)**, **Native Fetch API**, and **`localStorage`**.

## 1. How to Run with VS Code Live Server

1. Open the `pearl-frost-vanilla` folder in **Visual Studio Code**.
2. Install the **Live Server** extension (by Ritwick Dey).
3. Right-click `index.html` and select **Open with Live Server**.
4. Open the browser URL (e.g., `http://127.0.0.1:5500/`).

> **Why Live Server?** An HTTP origin (`http://...`) is recommended so browser `fetch()` requests to `https://ecommerce.routemisr.com/api/v1` and `localStorage` work cleanly.

## 2. RouteMisr API Integration

`assets/js/api.js` connects to `https://ecommerce.routemisr.com/api/v1` using native `fetch()` with an `AbortController` 10-second timeout:
- `GET /products` — Paginates across all pages (`metadata.numberOfPages`), deduplicates by `_id`/`id`, maps `title`, `price`, `description`, `imageCover` (fallback `images[0]`), `category.name`, and `ratingsAverage`.
- `GET /categories` — Loads boutique categories.
- **Winter Fashion Selection:** Strictly prioritizes `Women's Fashion` and `Men's Fashion` so unrelated electronics or groceries never appear in the boutique.
- **Caching & Offline Fallback:** Successful API responses are saved in `pf_api_cache`. If the network is unavailable, the store falls back to `pf_api_cache` with a subtle cached-catalogue banner and **Retry Live Sync** button. If no cache exists, a graceful **Catalogue Unavailable** screen with **Retry Connection** is shown.

## 3. Data Ownership Model (`localStorage`)

The RouteMisr API is **read-only**. All store operations and admin changes live in `localStorage` (`assets/js/storage.js`):

| Storage Key | Purpose |
| :--- | :--- |
| `pf_api_cache` | Last successful RouteMisr API products & categories |
| `pf_inventory_map` | Demo stock quantities for API products (never overwritten on API refresh) |
| `pf_product_overrides` | Admin edits & local price overrides (can restore original API price) |
| `pf_local_products` | Products created locally by the Admin |
| `pf_deleted_api_ids` | API product IDs hidden/deleted by the Admin |
| `pf_carts` | Per-customer shopping carts keyed by customer ID (`guest` when signed out) |
| `pf_users` / `pf_current_user` | Demo customer accounts and active customer session |
| `pf_orders` | Customer orders linked by `customerId` (`Pending`, `Processing`, `Completed`) |
| `pf_admin_session` | Demo administrator session |

## 4. Demo Access Credentials

- **Demo Customer:** `clara@pearlfrost.demo` / `winter123` (or register on `#/register`)
- **Demo Admin:** `admin@pearlfrost.demo` / `admin123` (via **Admin** in the navbar or `#/admin-login`)

> Authentication is **demo-only `localStorage` authentication** for university presentation purposes. Checkout and **My Orders** require customer sign-in, and each customer only sees their own orders.
