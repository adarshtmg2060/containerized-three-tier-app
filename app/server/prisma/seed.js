import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { slugify } from '../src/lib/utils.js';

const prisma = new PrismaClient();

const categories = [
  { name: 'Electronics', children: ['Audio', 'Wearables', 'Accessories'] },
  { name: 'Fashion', children: ['Men', 'Women', 'Bags'] },
  { name: 'Home & Living', children: ['Decor', 'Kitchen'] },
  { name: 'Beauty', children: ['Skincare', 'Fragrance'] },
  { name: 'Sports', children: ['Fitness', 'Outdoor'] },
];

const brands = ['Nova', 'Brutal', 'Vertex', 'Lumen'];

const products = [
  { name: 'Nova Beat Pro Headphones', category: 'Audio', brand: 'Nova', price: 2499, compareAt: 3299, stock: 24, featured: true, colors: ['Black', 'White'], sizes: [] },
  { name: 'Brutal Chrono Watch', category: 'Wearables', brand: 'Brutal', price: 3899, compareAt: 4599, stock: 12, featured: true, colors: ['Black', 'Blue'], sizes: [] },
  { name: 'Vertex Mechanical Keyboard', category: 'Accessories', brand: 'Vertex', price: 1899, compareAt: 2199, stock: 30, featured: true, colors: ['Black', 'Red'], sizes: [] },
  { name: 'Lumen Desk Lamp', category: 'Decor', brand: 'Lumen', price: 1299, compareAt: 1599, stock: 18, featured: true, colors: ['Black', 'White'], sizes: [] },
  { name: 'Brutal Heavy Tee', category: 'Men', brand: 'Brutal', price: 699, compareAt: 999, stock: 60, featured: false, colors: ['Black', 'White', 'Red'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Nova Canvas Tote', category: 'Bags', brand: 'Nova', price: 899, compareAt: null, stock: 40, featured: false, colors: ['Black', 'Green'], sizes: [] },
  { name: 'Vertex Smart Bottle', category: 'Fitness', brand: 'Vertex', price: 799, compareAt: 999, stock: 50, featured: false, colors: ['Blue', 'Black'], sizes: [] },
  { name: 'Lumen Glow Serum', category: 'Skincare', brand: 'Lumen', price: 1099, compareAt: 1399, stock: 35, featured: false, colors: [], sizes: [] },
  { name: 'Brutal Trail Backpack', category: 'Outdoor', brand: 'Brutal', price: 2199, compareAt: 2699, stock: 15, featured: true, colors: ['Green', 'Black'], sizes: [] },
  { name: 'Nova Ceramic Mug', category: 'Kitchen', brand: 'Nova', price: 449, compareAt: 599, stock: 80, featured: false, colors: ['White', 'Red'], sizes: [] },
  { name: 'Vertex Wireless Mouse', category: 'Accessories', brand: 'Vertex', price: 999, compareAt: 1199, stock: 45, featured: false, colors: ['Black'], sizes: [] },
  { name: 'Lumen Eau de Parfum', category: 'Fragrance', brand: 'Lumen', price: 1699, compareAt: 1999, stock: 22, featured: false, colors: [], sizes: [] },
];

const coupons = [
  { code: 'WELCOME10', type: 'PERCENT', value: 10, minOrderValue: 0, maxDiscount: 500, active: true, freeShipping: false },
  { code: 'SAVE100', type: 'FIXED', value: 100, minOrderValue: 600, maxDiscount: null, active: true, freeShipping: false },
  { code: 'FREESHIP', type: 'FIXED', value: 0, minOrderValue: 1000, maxDiscount: null, active: true, freeShipping: true },
  { code: 'FLASH20', type: 'PERCENT', value: 20, minOrderValue: 1500, maxDiscount: 800, active: true, freeShipping: false, expiresAt: new Date(Date.now() + 30 * 86400000) },
];

async function main() {
  console.log('Seeding database...');

  const [admin, customer] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@neostore.test' },
      update: { role: 'ADMIN' },
      create: { name: 'Store Admin', email: 'admin@neostore.test', passwordHash: await bcrypt.hash('admin123', 12), role: 'ADMIN' },
    }),
    prisma.user.upsert({
      where: { email: 'customer@neostore.test' },
      update: {},
      create: { name: 'Demo Customer', email: 'customer@neostore.test', passwordHash: await bcrypt.hash('customer123', 12), role: 'USER' },
    }),
  ]);

  const categoryMap = new Map();
  for (const category of categories) {
    const parent = await prisma.category.upsert({
      where: { slug: slugify(category.name) },
      update: { name: category.name },
      create: { name: category.name, slug: slugify(category.name), position: categoryMap.size },
    });
    categoryMap.set(category.name, parent.id);
    for (const child of category.children) {
      const childRecord = await prisma.category.upsert({
        where: { slug: slugify(child) },
        update: { name: child, parentId: parent.id },
        create: { name: child, slug: slugify(child), parentId: parent.id },
      });
      categoryMap.set(child, childRecord.id);
    }
  }

  const brandMap = new Map();
  for (const name of brands) {
    const brand = await prisma.brand.upsert({
      where: { slug: slugify(name) },
      update: { name },
      create: { name, slug: slugify(name) },
    });
    brandMap.set(name, brand.id);
  }

  const attributeMap = new Map();
  for (const [name, values] of [
    ['Color', ['Black', 'White', 'Red', 'Blue', 'Green']],
    ['Size', ['S', 'M', 'L', 'XL']],
  ]) {
    const attribute = await prisma.attribute.upsert({ where: { name }, update: {}, create: { name } });
    for (const value of values) {
      const record = await prisma.attributeValue.upsert({
        where: { attributeId_value: { attributeId: attribute.id, value } },
        update: {},
        create: { attributeId: attribute.id, value },
      });
      attributeMap.set(`${name}:${value}`, record.id);
    }
  }

  for (const [index, item] of products.entries()) {
    const slug = slugify(item.name);
    const product = await prisma.product.upsert({
      where: { slug },
      update: {
        name: item.name,
        description: `${item.name} is built for people who like bold design and reliable performance. Every detail is engineered to stand out while staying practical for everyday use.`,
        shortDescription: 'Bold design. Serious performance. Made to stand out.',
        categoryId: categoryMap.get(item.category),
        brandId: brandMap.get(item.brand),
        featured: item.featured,
        status: 'ACTIVE',
      },
      create: {
        name: item.name,
        slug,
        description: `${item.name} is built for people who like bold design and reliable performance. Every detail is engineered to stand out while staying practical for everyday use.`,
        shortDescription: 'Bold design. Serious performance. Made to stand out.',
        categoryId: categoryMap.get(item.category),
        brandId: brandMap.get(item.brand),
        featured: item.featured,
        status: 'ACTIVE',
        seoTitle: item.name,
        seoDescription: `Shop ${item.name} at NeoStore.`,
      },
    });

    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.createMany({
      data: [1, 2, 3].map((n) => ({
        productId: product.id,
        url: `https://picsum.photos/seed/${slug}-${n}/900/900`,
        alt: `${item.name} view ${n}`,
        position: n,
      })),
    });

    await prisma.variant.deleteMany({ where: { productId: product.id, orderItems: { none: {} }, cartItems: { none: {} } } });
    const colors = item.colors.length ? item.colors : [null];
    const sizes = item.sizes.length ? item.sizes : [null];
    for (const color of colors) {
      for (const size of sizes) {
        const suffix = [color, size].filter(Boolean).map(slugify).join('-');
        const sku = `NS-${slug.slice(0, 12).toUpperCase()}${suffix ? `-${suffix.toUpperCase()}` : ''}`;
        // Variants referenced by orders/carts survive the deleteMany above; keep them as-is
        if (await prisma.variant.findUnique({ where: { sku } })) continue;
        const attributeValueIds = [color ? attributeMap.get(`Color:${color}`) : null, size ? attributeMap.get(`Size:${size}`) : null].filter(Boolean);
        await prisma.variant.create({
          data: {
            productId: product.id,
            sku,
            price: item.price,
            compareAtPrice: item.compareAt,
            stock: item.stock,
            image: `https://picsum.photos/seed/${slug}-${suffix || 'main'}/900/900`,
            attributeValues: {
              create: attributeValueIds.map((id) => ({ attributeValueId: id })),
            },
          },
        });
      }
    }

    if (index === 0) {
      await prisma.review.upsert({
        where: { userId_productId: { userId: customer.id, productId: product.id } },
        update: {},
        create: { userId: customer.id, productId: product.id, rating: 5, title: 'Excellent!', body: 'Sounds incredible and the finish is premium. Worth every rupee.', status: 'APPROVED' },
      });
    }
  }

  for (const coupon of coupons) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: {},
      create: coupon,
    });
  }

  await prisma.address.upsert({
    where: { id: 'seed-address-customer' },
    update: {},
    create: {
      id: 'seed-address-customer',
      userId: customer.id,
      type: 'SHIPPING',
      fullName: 'Demo Customer',
      phone: '01700000000',
      line1: '12 Neobrutal Street',
      city: 'Dhaka',
      postalCode: '1200',
      country: 'BD',
      isDefault: true,
    },
  }).catch(() => {});

  if ((await prisma.order.count()) === 0) {
    const sampleProduct = await prisma.product.findFirst({ where: { slug: slugify(products[0].name) }, include: { variants: true } });
    const address = { fullName: 'Demo Customer', phone: '01700000000', line1: '12 Neobrutal Street', city: 'Dhaka', postalCode: '1200', country: 'BD' };
    for (const [i, status] of ['DELIVERED', 'SHIPPED', 'PENDING'].entries()) {
      await prisma.order.create({
        data: {
          number: `NS-SEED-${1000 + i}`,
          userId: customer.id,
          status,
          subtotal: sampleProduct.variants[0].price,
          discount: 0,
          shipping: 0,
          tax: 0,
          total: sampleProduct.variants[0].price,
          paymentMethod: 'COD',
          shippingAddress: address,
          billingAddress: address,
          items: {
            create: {
              productId: sampleProduct.id,
              variantId: sampleProduct.variants[0].id,
              name: sampleProduct.name,
              sku: sampleProduct.variants[0].sku,
              price: sampleProduct.variants[0].price,
              quantity: 1,
              total: sampleProduct.variants[0].price,
            },
          },
          statusHistory: { create: { status, note: 'Seeded order' } },
        },
      });
    }
  }

  console.log('Seed complete.');
  console.log('Admin: admin@neostore.test / admin123');
  console.log('Customer: customer@neostore.test / customer123');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
