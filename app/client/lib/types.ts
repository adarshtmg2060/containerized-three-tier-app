export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: Pagination;
  filters?: {
    attributes?: { id: string; name: string; values: string[] }[];
    priceRange?: { min: number; max: number };
  };
  errors?: unknown;
}

export interface Variant {
  id: string;
  sku: string;
  barcode?: string | null;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  image: string | null;
  active: boolean;
  attributes: { id: string; value: string; attribute?: string }[];
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string | null;
  category: { id: string; name: string; slug: string } | null;
  brand: { id: string; name: string; slug: string } | null;
  image: string | null;
  images: string[];
  price: number;
  compareAtPrice: number | null;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  stock: number;
  featured: boolean;
  status?: string;
  createdAt?: string;
  variants: Variant[];
  reviews?: Review[];
  ratingBreakdown?: { star: number; count: number }[];
  related?: Product[];
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export interface Review {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  createdAt: string;
  user: { id: string; name: string };
}

export interface CartItem {
  id: string;
  quantity: number;
  variant: Variant;
  product: { id: string; name: string; slug: string; image: string | null };
  lineTotal: number;
  inStock: boolean;
}

export interface Cart {
  id: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  discount?: number;
  shipping?: number;
  tax?: number;
  total?: number;
  coupon?: { code: string; discount: number } | null;
}

export interface Address {
  id?: string;
  type?: 'SHIPPING' | 'BILLING';
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state?: string | null;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

export interface Order {
  id: string;
  number: string;
  status: string;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  couponCode: string | null;
  paymentMethod: string;
  shippingAddress: Address;
  billingAddress: Address;
  shippingMethod: string;
  deliveryInstructions?: string | null;
  deliveryPerson?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    name: string;
    sku: string;
    price: number;
    quantity: number;
    total: number;
    productId: string;
    variantId: string;
  }[];
  statusHistory: { status: string; note: string | null; createdAt: string }[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  role: 'USER' | 'ADMIN';
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  image?: string | null;
  description?: string | null;
  parentId?: string | null;
  active?: boolean;
  position?: number;
  productCount?: number;
  children?: Category[];
}

export interface Coupon {
  id: string;
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minOrderValue: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  firstOrderOnly: boolean;
  freeShipping: boolean;
  active: boolean;
}
