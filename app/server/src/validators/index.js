import { z } from 'zod';

const optionalText = (max = 500) => z.string().max(max).optional().nullable();

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  phone: z.string().max(30).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  sessionId: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

export const profileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  phone: z.string().max(30).optional().nullable(),
  avatar: z.string().max(500).optional().nullable(),
});

export const addressSchema = z.object({
  type: z.enum(['SHIPPING', 'BILLING']).default('SHIPPING'),
  fullName: z.string().min(2).max(100),
  phone: z.string().min(5).max(30),
  line1: z.string().min(2).max(200),
  line2: optionalText(200),
  city: z.string().min(1).max(100),
  state: optionalText(100),
  postalCode: z.string().min(2).max(20),
  country: z.string().min(2).max(60).default('BD'),
  isDefault: z.boolean().default(false),
});

export const addressUpdateSchema = addressSchema.partial().omit({ type: true }).extend({
  type: z.enum(['SHIPPING', 'BILLING']).optional(),
  isDefault: z.boolean().optional(),
  country: z.string().min(2).max(60).optional(),
});

export const cartItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
});

export const cartUpdateSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});

const checkoutAddress = z.object({
  fullName: z.string().min(2).max(100),
  phone: z.string().min(5).max(30),
  line1: z.string().min(2).max(200),
  line2: optionalText(200),
  city: z.string().min(1).max(100),
  state: optionalText(100),
  postalCode: z.string().min(2).max(20),
  country: z.string().min(2).max(60).default('BD'),
});

export const checkoutSchema = z.object({
  email: z.string().email().optional(),
  shippingAddress: checkoutAddress,
  billingAddress: checkoutAddress.optional(),
  sameAsShipping: z.boolean().default(true),
  shippingMethod: z.enum(['standard', 'express']).default('standard'),
  deliveryInstructions: optionalText(500),
  couponCode: z.string().max(40).optional(),
  notes: optionalText(500),
});

export const couponSchema = z.object({
  code: z.string().min(3).max(40).transform((v) => v.toUpperCase()),
  type: z.enum(['PERCENT', 'FIXED']).default('PERCENT'),
  value: z.number().positive(),
  minOrderValue: z.number().min(0).optional().nullable(),
  maxDiscount: z.number().min(0).optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  firstOrderOnly: z.boolean().default(false),
  freeShipping: z.boolean().default(false),
  productId: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  active: z.boolean().default(true),
});

export const couponUpdateSchema = z.object({
  code: z.string().min(3).max(40).transform((v) => v.toUpperCase()).optional(),
  type: z.enum(['PERCENT', 'FIXED']).optional(),
  value: z.number().positive().optional(),
  minOrderValue: z.number().min(0).optional().nullable(),
  maxDiscount: z.number().min(0).optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  firstOrderOnly: z.boolean().optional(),
  freeShipping: z.boolean().optional(),
  productId: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  active: z.boolean().optional(),
});

export const applyCouponSchema = z.object({
  code: z.string().min(1).max(40).transform((v) => v.toUpperCase()),
});

export const categorySchema = z.object({
  name: z.string().min(2).max(100),
  description: optionalText(2000),
  image: z.string().max(500).optional().nullable(),
  seoTitle: optionalText(200),
  seoDescription: optionalText(500),
  parentId: z.string().optional().nullable(),
  active: z.boolean().default(true),
  position: z.number().int().default(0),
});

export const categoryUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: optionalText(2000),
  image: z.string().max(500).optional().nullable(),
  seoTitle: optionalText(200),
  seoDescription: optionalText(500),
  parentId: z.string().optional().nullable(),
  active: z.boolean().optional(),
  position: z.number().int().optional(),
});

export const brandSchema = z.object({
  name: z.string().min(2).max(100),
  description: optionalText(2000),
  logo: z.string().max(500).optional().nullable(),
  active: z.boolean().default(true),
});

export const brandUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: optionalText(2000),
  logo: z.string().max(500).optional().nullable(),
  active: z.boolean().optional(),
});

export const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().min(1).max(80),
  barcode: z.string().max(80).optional().nullable(),
  price: z.number().positive(),
  compareAtPrice: z.number().min(0).optional().nullable(),
  stock: z.number().int().min(0).default(0),
  image: z.string().max(500).optional().nullable(),
  active: z.boolean().default(true),
  attributeValueIds: z.array(z.string()).default([]),
});

export const productSchema = z.object({
  name: z.string().min(2).max(200),
  description: z.string().min(1),
  shortDescription: optionalText(1000),
  categoryId: z.string().optional().nullable(),
  brandId: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  featured: z.boolean().default(false),
  seoTitle: optionalText(200),
  seoDescription: optionalText(500),
  images: z.array(z.string().max(500)).default([]),
  variants: z.array(variantSchema).min(1),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: optionalText(120),
  body: z.string().min(1).max(2000),
});

export const orderStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED']),
  note: optionalText(500),
});

export const stockAdjustSchema = z.object({
  quantity: z.number().int().min(1),
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']).default('ADJUSTMENT'),
  reason: z.string().min(1).max(200),
});

export const attributeSchema = z.object({
  name: z.string().min(1).max(60),
  values: z.array(z.string().min(1).max(80)).default([]),
});

export const attributeValueSchema = z.object({
  value: z.string().min(1).max(80),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().max(120).optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  size: z.string().optional(),
  color: z.string().optional(),
  attribute: z.string().optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc', 'popularity', 'rating']).default('newest'),
  featured: z.enum(['true', 'false']).optional(),
  status: z.string().optional(),
});
