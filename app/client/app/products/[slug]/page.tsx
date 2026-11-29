'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Check, Heart, Minus, Plus, Share2, ShieldCheck, Star, Truck, ZoomIn } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiGet, apiPost } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import type { Product, Review } from '@/lib/types';
import ProductCard from '@/components/ProductCard';
import { pushRecentlyViewed } from '@/components/RecentlyViewed';
import { Loading, Price, Stars, StatusBadge } from '@/components/ui';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [zoom, setZoom] = useState(false);
  const [pincode, setPincode] = useState('');
  const [delivery, setDelivery] = useState<string | null>(null);
  const [tab, setTab] = useState<'description' | 'reviews'>('description');
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' });
  const [reviewBusy, setReviewBusy] = useState(false);

  const { add } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();

  const load = () => {
    apiGet<Product>(`/catalog/products/${slug}`)
      .then((response) => {
        setProduct(response.data);
        const first = response.data.variants[0];
        if (first) {
          setSelected(
            first.attributes.reduce<Record<string, string>>((acc, attribute) => {
              if (attribute.attribute) acc[attribute.attribute] = attribute.value;
              return acc;
            }, {}),
          );
        }
        pushRecentlyViewed(response.data);
      })
      .catch(() => setNotFound(true));
  };

  useEffect(load, [slug]);

  const variants = product?.variants ?? [];
  const matchedVariant = useMemo(() => {
    if (!variants.length) return null;
    const entries = Object.entries(selected);
    return (
      variants.find((variant) =>
        entries.every(([attribute, value]) => variant.attributes.some((item) => item.attribute === attribute && item.value === value)),
      ) ?? null
    );
  }, [variants, selected]);

  const attributeGroups = useMemo(() => {
    const groups = new Map<string, string[]>();
    variants.forEach((variant) => {
      variant.attributes.forEach((attribute) => {
        if (!attribute.attribute) return;
        const values = groups.get(attribute.attribute) ?? [];
        if (!values.includes(attribute.value)) values.push(attribute.value);
        groups.set(attribute.attribute, values);
      });
    });
    return [...groups.entries()];
  }, [variants]);

  if (notFound) {
    return (
      <div className="brutal-card p-10 text-center">
        <h1 className="text-2xl font-black uppercase">Product not found</h1>
        <Link href="/products" className="brutal-btn-primary mt-5">Back to products</Link>
      </div>
    );
  }

  if (!product) return <Loading label="Loading product..." />;

  const images = product.images.length ? product.images : [''];
  const addToCart = async () => {
    if (!matchedVariant) return toast('Select a valid variant', 'error');
    try {
      await add(matchedVariant.id, quantity);
      toast(`${quantity} × ${product.name} added to cart`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not add to cart', 'error');
    }
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: product.name, url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      toast('Link copied to clipboard');
    }
  };

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return toast('Login to write a review', 'info');
    setReviewBusy(true);
    try {
      await apiPost('/account/reviews', { productId: product.id, ...reviewForm }, true);
      toast('Review submitted for moderation');
      setReviewForm({ rating: 5, title: '', body: '' });
      load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not submit review', 'error');
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <div className="space-y-12">
      <nav className="text-sm font-bold text-gray-500">
        <Link href="/" className="hover:text-ink">Home</Link> /{' '}
        <Link href="/products" className="hover:text-ink">Products</Link> / <span className="text-ink">{product.name}</span>
      </nav>

      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <div
            className="relative aspect-square cursor-zoom-in overflow-hidden border-[3px] border-ink bg-white shadow-brutal"
            onClick={() => setZoom(true)}
          >
            {images[activeImage] ? (
              <img src={images[activeImage]} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-6xl">📦</div>
            )}
            <span className="absolute bottom-3 right-3 flex items-center gap-1 border-2 border-ink bg-white px-2 py-1 text-xs font-bold">
              <ZoomIn size={14} /> Zoom
            </span>
          </div>
          <div className="mt-4 flex gap-3 overflow-x-auto">
            {images.map((image, index) => (
              <button
                key={index}
                onClick={() => setActiveImage(index)}
                className={`h-20 w-20 shrink-0 border-[3px] border-ink ${activeImage === index ? 'shadow-brutal-sm' : 'opacity-60'}`}
              >
                {image && <img src={image} alt="" className="h-full w-full object-cover" />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="brutal-badge bg-sky">{product.brand?.name ?? 'NeoStore'}</span>
            <span className="brutal-badge bg-lilac">{product.category?.name ?? 'Uncategorized'}</span>
            {product.featured && <span className="brutal-badge bg-yolk">Featured</span>}
          </div>

          <h1 className="text-3xl font-black leading-tight md:text-4xl">{product.name}</h1>

          <div className="mt-3 flex items-center gap-3">
            <Stars rating={product.rating} size={18} />
            <span className="text-sm font-bold">{product.rating.toFixed(1)} ({product.reviewCount} reviews)</span>
          </div>

          <div className="mt-5 border-y-[3px] border-ink py-4">
            <Price price={matchedVariant?.price ?? product.price} compareAt={matchedVariant?.compareAtPrice ?? product.compareAtPrice} />
            <p className="mt-2 text-xs font-bold uppercase text-gray-500">
              Inclusive of all taxes • SKU: {matchedVariant?.sku ?? '—'}
            </p>
          </div>

          {attributeGroups.map(([name, values]) => (
            <div key={name} className="mt-5">
              <p className="brutal-label">Choose {name}</p>
              <div className="flex flex-wrap gap-2">
                {values.map((value) => {
                  const active = selected[name] === value;
                  const available = variants.some(
                    (variant) =>
                      variant.attributes.some((attribute) => attribute.attribute === name && attribute.value === value) &&
                      Object.entries(selected).every(
                        ([key, selectedValue]) =>
                          key === name ||
                          variant.attributes.some((attribute) => attribute.attribute === key && attribute.value === selectedValue),
                      ),
                  );
                  return (
                    <button
                      key={value}
                      onClick={() => setSelected((current) => ({ ...current, [name]: value }))}
                      className={`border-[3px] border-ink px-3 py-1.5 text-sm font-bold ${active ? 'bg-ink text-white' : available ? 'bg-white hover:bg-yolk' : 'bg-gray-200 text-gray-400 line-through'}`}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="mt-6 flex items-center gap-4">
            <div>
              <p className="brutal-label">Quantity</p>
              <div className="flex items-center border-[3px] border-ink">
                <button onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="px-3 py-2"><Minus size={16} /></button>
                <span className="w-10 text-center font-black">{quantity}</span>
                <button onClick={() => setQuantity((value) => Math.min(99, value + 1))} className="px-3 py-2"><Plus size={16} /></button>
              </div>
            </div>
            <div className="mt-6">
              {matchedVariant && matchedVariant.stock > 0 ? (
                <StatusBadge status="ACTIVE" />
              ) : (
                <StatusBadge status="INACTIVE" />
              )}
              <span className="ml-2 text-sm font-bold">{matchedVariant?.stock ?? 0} in stock</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={addToCart} disabled={!matchedVariant || matchedVariant.stock === 0} className="brutal-btn-primary flex-1 py-3">
              Add to cart — {money((matchedVariant?.price ?? product.price) * quantity)}
            </button>
            <button onClick={share} className="brutal-btn py-3" aria-label="Share product"><Share2 size={18} /></button>
          </div>

          <div className="mt-6 border-[3px] border-ink bg-white p-4 shadow-brutal-sm">
            <p className="brutal-label">Check delivery availability</p>
            <div className="flex gap-2">
              <input
                value={pincode}
                onChange={(event) => setPincode(event.target.value)}
                placeholder="Enter your postal code"
                className="brutal-input"
              />
              <button
                onClick={() => setDelivery(pincode.trim() ? `Delivery available to ${pincode} — usually 3–5 days (COD).` : 'Enter a postal code.')}
                className="brutal-btn"
              >
                Check
              </button>
            </div>
            {delivery && <p className="mt-3 text-sm font-bold"><Truck size={14} className="mr-1 inline" /> {delivery}</p>}
          </div>

          <div className="mt-5 flex flex-wrap gap-4 text-xs font-bold uppercase text-gray-600">
            <span className="flex items-center gap-1"><ShieldCheck size={16} /> Secure checkout</span>
            <span className="flex items-center gap-1"><Check size={16} /> Cash on delivery</span>
            <span className="flex items-center gap-1"><Truck size={16} /> Free over Rs. 1,500</span>
          </div>
        </div>
      </section>

      <section>
        <div className="flex gap-2 border-b-[3px] border-ink">
          <button onClick={() => setTab('description')} className={`border-[3px] border-b-0 border-ink px-4 py-2 font-black uppercase ${tab === 'description' ? 'bg-yolk' : 'bg-white'}`}>
            Description & specs
          </button>
          <button onClick={() => setTab('reviews')} className={`border-[3px] border-b-0 border-ink px-4 py-2 font-black uppercase ${tab === 'reviews' ? 'bg-yolk' : 'bg-white'}`}>
            Reviews ({product.reviewCount})
          </button>
        </div>

        <div className="brutal-card border-t-0 p-6">
          {tab === 'description' ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <p className="whitespace-pre-line leading-relaxed">{product.description}</p>
                <dl className="mt-6 space-y-2 text-sm">
                  <div className="flex justify-between border-b-2 border-dashed border-gray-300 pb-1"><dt className="font-bold">Brand</dt><dd>{product.brand?.name ?? '—'}</dd></div>
                  <div className="flex justify-between border-b-2 border-dashed border-gray-300 pb-1"><dt className="font-bold">Category</dt><dd>{product.category?.name ?? '—'}</dd></div>
                  <div className="flex justify-between border-b-2 border-dashed border-gray-300 pb-1"><dt className="font-bold">SKU</dt><dd>{matchedVariant?.sku ?? '—'}</dd></div>
                  <div className="flex justify-between"><dt className="font-bold">Variants</dt><dd>{variants.length}</dd></div>
                </dl>
              </div>
              <div>
                <h3 className="mb-3 font-black uppercase">Rating breakdown</h3>
                {product.ratingBreakdown?.map((row) => (
                  <div key={row.star} className="mb-2 flex items-center gap-3">
                    <span className="flex items-center gap-1 text-sm font-bold">{row.star} <Star size={12} className="fill-yolk text-ink" /></span>
                    <div className="h-4 flex-1 border-2 border-ink bg-white">
                      <div className="h-full bg-yolk" style={{ width: `${product.reviewCount ? (row.count / product.reviewCount) * 100 : 0}%` }} />
                    </div>
                    <span className="w-6 text-right text-sm font-bold">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2">
              <div className="space-y-4">
                {product.reviews?.length ? (
                  product.reviews.map((review) => <ReviewCard key={review.id} review={review} />)
                ) : (
                  <p className="font-bold text-gray-500">No reviews yet. Be the first!</p>
                )}
              </div>
              <form onSubmit={submitReview} className="brutal-card h-fit bg-yolk p-4">
                <h3 className="mb-3 font-black uppercase">Write a review</h3>
                <label className="brutal-label">Rating</label>
                <select value={reviewForm.rating} onChange={(event) => setReviewForm({ ...reviewForm, rating: Number(event.target.value) })} className="brutal-input mb-3">
                  {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} stars</option>)}
                </select>
                <label className="brutal-label">Title</label>
                <input value={reviewForm.title} onChange={(event) => setReviewForm({ ...reviewForm, title: event.target.value })} className="brutal-input mb-3" />
                <label className="brutal-label">Your review</label>
                <textarea required rows={4} value={reviewForm.body} onChange={(event) => setReviewForm({ ...reviewForm, body: event.target.value })} className="brutal-input mb-3" />
                <button disabled={reviewBusy} className="brutal-btn-primary">{reviewBusy ? 'Submitting...' : 'Submit review'}</button>
              </form>
            </div>
          )}
        </div>
      </section>

      {product.related && product.related.length > 0 && (
        <section>
          <div className="brutal-section-title">
            <h2 className="text-2xl font-black uppercase">Frequently bought together</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {product.related.slice(0, 3).map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
          <div className="brutal-section-title mt-10">
            <h2 className="text-2xl font-black uppercase">Related products</h2>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {product.related.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function ReviewCard({ review }: { review: Review }) {
  return (
    <div className="border-[3px] border-ink bg-white p-4 shadow-brutal-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="font-black">{review.user.name}</p>
        <span className="text-xs font-bold text-gray-500">{formatDate(review.createdAt)}</span>
      </div>
      <div className="mt-1"><Stars rating={review.rating} /></div>
      {review.title && <p className="mt-2 font-black">{review.title}</p>}
      <p className="mt-1 text-sm">{review.body}</p>
    </div>
  );
}
