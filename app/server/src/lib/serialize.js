import { roundMoney, toNumber } from './utils.js';

export const serializeVariant = (variant) => ({
  id: variant.id,
  sku: variant.sku,
  barcode: variant.barcode,
  price: toNumber(variant.price),
  compareAtPrice: variant.compareAtPrice === null ? null : toNumber(variant.compareAtPrice),
  stock: variant.stock,
  image: variant.image,
  active: variant.active,
  attributes:
    variant.attributeValues?.map((av) => ({
      id: av.attributeValue.id,
      value: av.attributeValue.value,
      attribute: av.attributeValue.attribute?.name,
    })) ?? [],
});

export const serializeAttributeValue = (av) => ({
  id: av.id,
  value: av.value,
  attributeId: av.attributeId,
  attribute: av.attribute?.name,
});

export const serializeProductListItem = (product) => {
  const prices = (product.variants ?? []).filter((v) => v.active).map((v) => toNumber(v.price));
  const compares = (product.variants ?? [])
    .filter((v) => v.active && v.compareAtPrice !== null)
    .map((v) => toNumber(v.compareAtPrice));
  const price = prices.length ? Math.min(...prices) : 0;
  const compareAtPrice = compares.length ? Math.max(...compares) : null;
  const ratings = (product.reviews ?? []).map((r) => r.rating);
  const rating = ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : 0;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    category: product.category ? { id: product.category.id, name: product.category.name, slug: product.category.slug } : null,
    brand: product.brand ? { id: product.brand.id, name: product.brand.name, slug: product.brand.slug } : null,
    image: product.images?.[0]?.url ?? null,
    images: (product.images ?? []).map((i) => i.url).sort((a, b) => a.localeCompare(b)),
    price,
    compareAtPrice,
    discountPercent:
      compareAtPrice && compareAtPrice > price ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100) : 0,
    rating,
    reviewCount: ratings.length,
    stock: (product.variants ?? []).reduce((sum, v) => sum + v.stock, 0),
    featured: product.featured,
    status: product.status,
    createdAt: product.createdAt,
    variants: (product.variants ?? []).map(serializeVariant),
  };
};

export const serializeCart = (cart) => {
  const items = (cart.items ?? []).map((item) => {
    const variant = item.variant;
    const product = variant.product;
    const price = toNumber(variant.price);
    return {
      id: item.id,
      quantity: item.quantity,
      variant: serializeVariant(variant),
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        image: product.images?.[0]?.url ?? variant.image ?? null,
      },
      lineTotal: roundMoney(price * item.quantity),
      inStock: variant.stock >= item.quantity,
    };
  });

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));

  return {
    id: cart.id,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal,
  };
};

export const serializeOrder = (order) => ({
  id: order.id,
  number: order.number,
  status: order.status,
  subtotal: toNumber(order.subtotal),
  discount: toNumber(order.discount),
  shipping: toNumber(order.shipping),
  tax: toNumber(order.tax),
  total: toNumber(order.total),
  couponCode: order.couponCode,
  paymentMethod: order.paymentMethod,
  shippingAddress: order.shippingAddress,
  billingAddress: order.billingAddress,
  shippingMethod: order.shippingMethod,
  deliveryInstructions: order.deliveryInstructions,
  deliveryPerson: order.deliveryPerson,
  notes: order.notes,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  items: (order.items ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    sku: item.sku,
    price: toNumber(item.price),
    quantity: item.quantity,
    total: toNumber(item.total),
    productId: item.productId,
    variantId: item.variantId,
  })),
  statusHistory: (order.statusHistory ?? []).map((h) => ({
    status: h.status,
    note: h.note,
    createdAt: h.createdAt,
  })),
});

export const serializeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  avatar: user.avatar,
  role: user.role,
  active: user.active,
  createdAt: user.createdAt,
});
