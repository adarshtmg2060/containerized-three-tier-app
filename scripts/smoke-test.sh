#!/usr/bin/env sh
# End-to-end smoke test against a running stack (used by CI and locally).
#
#   cd app && docker compose up -d --build --wait
#   sh ../scripts/smoke-test.sh
#
# Override targets with WEB_URL / API_URL (e.g. through the Nginx gateway).
set -eu

WEB_URL="${WEB_URL:-http://localhost:3000}"
API_URL="${API_URL:-http://localhost:4000}"
FAILED=0

check() {
  name="$1"; shift
  if "$@" >/dev/null 2>&1; then
    echo "  PASS  $name"
  else
    echo "  FAIL  $name"
    FAILED=1
  fi
}

contains() { curl -fsS "$1" | grep -q "$2"; }

login() {
  curl -fsS -X POST "$API_URL/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$2\"}" | grep -q '"token"'
}

admin_dashboard() {
  token=$(curl -fsS -X POST "$API_URL/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"admin@neostore.test","password":"admin123"}' |
    sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
  curl -fsS "$API_URL/api/admin/dashboard" -H "Authorization: Bearer $token" | grep -q '"success":true'
}

admin_requires_auth() {
  code=$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/api/admin/dashboard")
  [ "$code" = "401" ]
}

echo "Smoke testing  web=$WEB_URL  api=$API_URL"
check "API health endpoint"              contains "$API_URL/health" '"status":"ok"'
check "Catalog returns seeded products"  contains "$API_URL/api/catalog/products?limit=1" '"success":true'
check "Categories endpoint"              contains "$API_URL/api/catalog/categories" '"success":true'
check "Customer can log in (JWT issued)" login customer@neostore.test customer123
check "Admin route rejects anonymous"    admin_requires_auth
check "Admin can load dashboard (RBAC)"  admin_dashboard
check "Storefront renders"               contains "$WEB_URL/" 'NeoStore'
check "Products page renders"            contains "$WEB_URL/products" '<html'

if [ "$FAILED" -ne 0 ]; then
  echo "Smoke test FAILED"
  exit 1
fi
echo "All smoke tests passed"
