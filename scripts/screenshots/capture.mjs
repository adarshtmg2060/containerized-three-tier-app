// Captures the README screenshots from a running stack.
//
//   cd app && docker compose up -d --build
//   cd ../scripts/screenshots && npm install && npm run capture
//
// Uses the locally installed Chrome/Edge (no browser download). Override with
// BROWSER_CHANNEL=chrome|msedge, WEB_URL and API_URL.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const WEB_URL = process.env.WEB_URL ?? 'http://localhost:3000';
const API_URL = process.env.API_URL ?? 'http://localhost:4000/api';
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/screenshots');
const VIEWPORT = { width: 1440, height: 900 };

const login = async (email, password) => {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Login failed for ${email}: ${body.message}`);
  return body.data.token;
};

const firstProduct = async () => {
  const res = await fetch(`${API_URL}/catalog/products?limit=1`);
  return (await res.json()).data[0];
};

const addToCart = async (token, sessionId, variantId) => {
  await fetch(`${API_URL}/cart/items`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'x-session-id': sessionId,
    },
    body: JSON.stringify({ variantId, quantity: 2 }),
  });
};

const shoot = async (page, route, file, { fullPage = false } = {}) => {
  await page.goto(`${WEB_URL}${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800); // let images / sliders settle
  await page.screenshot({ path: path.join(OUT_DIR, file), fullPage });
  console.log(`  ✓ ${file}`);
};

const newSession = async (browser, token) => {
  const sessionId = crypto.randomUUID();
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await context.addInitScript(
    ([t, s]) => {
      if (t) window.localStorage.setItem('neostore_token', t);
      window.localStorage.setItem('neostore_session', s);
    },
    [token, sessionId],
  );
  return { context, sessionId };
};

await mkdir(OUT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });

try {
  console.log('Storefront (guest)');
  const guest = await newSession(browser, null);
  const gp = await guest.context.newPage();
  const product = await firstProduct();
  await shoot(gp, '/', 'storefront-home.png');
  await shoot(gp, '/products', 'storefront-products.png');
  await shoot(gp, `/products/${product.slug}`, 'storefront-product-detail.png');
  await shoot(gp, '/login', 'storefront-login.png');
  await guest.context.close();

  console.log('Customer');
  const customerToken = await login('customer@neostore.test', 'customer123');
  const customer = await newSession(browser, customerToken);
  await addToCart(customerToken, customer.sessionId, product.variants[0].id);
  const cp = await customer.context.newPage();
  await shoot(cp, '/cart', 'customer-cart.png');
  await shoot(cp, '/checkout', 'customer-checkout.png');
  await shoot(cp, '/account/orders', 'customer-orders.png');
  await customer.context.close();

  console.log('Admin');
  const adminToken = await login('admin@neostore.test', 'admin123');
  const admin = await newSession(browser, adminToken);
  const ap = await admin.context.newPage();
  await shoot(ap, '/admin', 'admin-dashboard.png');
  await shoot(ap, '/admin/products', 'admin-products.png');
  await shoot(ap, '/admin/orders', 'admin-orders.png');
  await shoot(ap, '/admin/reports', 'admin-reports.png');
  await admin.context.close();
} finally {
  await browser.close();
}

console.log(`Saved to ${OUT_DIR}`);
