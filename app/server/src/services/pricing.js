import { prisma } from '../lib/prisma.js';
import { badRequest } from '../lib/errors.js';
import { roundMoney, toNumber } from '../lib/utils.js';

export const TAX_RATE = 0.05;
export const SHIPPING_RATES = { standard: 60, express: 140 };
export const FREE_SHIPPING_THRESHOLD = 1500;

export const evaluateCoupon = async ({ code, items, subtotal, userId }) => {
  if (!code) return null;

  const coupon = await prisma.coupon.findUnique({ where: { code: String(code).toUpperCase() } });
  if (!coupon || !coupon.active) throw badRequest('Invalid coupon code');
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) throw badRequest('This coupon has expired');
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) throw badRequest('This coupon has reached its usage limit');

  if (coupon.minOrderValue !== null && subtotal < toNumber(coupon.minOrderValue)) {
    throw badRequest(`Minimum order value for this coupon is ${toNumber(coupon.minOrderValue)}`);
  }

  if (coupon.firstOrderOnly) {
    const orderCount = userId ? await prisma.order.count({ where: { userId } }) : 0;
    if (orderCount > 0) throw badRequest('This coupon is only valid for first orders');
  }

  let eligibleSubtotal = subtotal;
  if (coupon.productId || coupon.categoryId) {
    eligibleSubtotal = roundMoney(
      items
        .filter((item) => {
          if (coupon.productId && item.variant.productId === coupon.productId) return true;
          if (coupon.categoryId && item.variant.product.categoryId === coupon.categoryId) return true;
          return false;
        })
        .reduce((sum, item) => sum + toNumber(item.variant.price) * item.quantity, 0),
    );
    if (eligibleSubtotal <= 0) throw badRequest('This coupon does not apply to items in your cart');
  }

  let discount = coupon.type === 'PERCENT' ? (eligibleSubtotal * toNumber(coupon.value)) / 100 : toNumber(coupon.value);
  discount = Math.min(discount, eligibleSubtotal);
  if (coupon.maxDiscount !== null) discount = Math.min(discount, toNumber(coupon.maxDiscount));

  return {
    coupon,
    discount: roundMoney(discount),
    freeShipping: coupon.freeShipping,
  };
};

export const calculateTotals = ({ subtotal, discount = 0, shippingMethod = 'standard', freeShipping = false }) => {
  const shipping =
    freeShipping || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_RATES[shippingMethod] ?? SHIPPING_RATES.standard;
  const taxableAmount = Math.max(0, roundMoney(subtotal - discount));
  const tax = roundMoney(taxableAmount * TAX_RATE);
  const total = roundMoney(taxableAmount + shipping + tax);
  return { subtotal: roundMoney(subtotal), discount: roundMoney(discount), shipping, tax, total };
};
