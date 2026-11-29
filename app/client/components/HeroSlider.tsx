'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

const slides = [
  {
    eyebrow: 'New season drop',
    title: 'BOLD GEAR. REAL PRICES.',
    description: 'Everyday essentials with a neobrutalist twist. Built to stand out, priced to make sense.',
    cta: 'Shop all products',
    href: '/products',
    bg: 'bg-yolk',
    emoji: '👟',
  },
  {
    eyebrow: 'Limited offer',
    title: '10% OFF YOUR FIRST ORDER',
    description: 'Use code WELCOME10 at checkout. No gimmicks, just a good first impression.',
    cta: 'Explore deals',
    href: '/products?sort=price-asc',
    bg: 'bg-punch text-white',
    emoji: '⚡',
  },
  {
    eyebrow: 'Free delivery',
    title: 'ORDERS OVER Rs. 1,500 SHIP FREE',
    description: 'Cash on delivery across the country. Your new favourites are only a click away.',
    cta: 'Start shopping',
    href: '/products?sort=newest',
    bg: 'bg-sky',
    emoji: '📦',
  },
];

export default function HeroSlider() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setActive((value) => (value + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, []);

  const slide = slides[active];

  return (
    <section className="border-b-[3px] border-ink">
      <div className={`relative overflow-hidden border-[3px] border-ink shadow-brutal ${slide.bg} transition-colors duration-300`}>
        <div className="grid min-h-[340px] items-center gap-6 p-8 md:grid-cols-[1fr_auto] md:p-12">
          <div>
            <span className="brutal-badge mb-4 bg-white text-ink">{slide.eyebrow}</span>
            <h1 className="max-w-3xl text-4xl font-black leading-[0.95] md:text-6xl lg:text-7xl">{slide.title}</h1>
            <p className="mt-5 max-w-xl text-base font-semibold md:text-lg">{slide.description}</p>
            <Link href={slide.href} className="brutal-btn mt-7 bg-white text-ink">
              {slide.cta} <ArrowRight size={18} />
            </Link>
          </div>
          <div className="hidden select-none text-[140px] font-black md:block" aria-hidden>
            {slide.emoji}
          </div>
        </div>

        <div className="absolute bottom-4 right-4 flex gap-2">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => setActive(index)}
              aria-label={`Go to slide ${index + 1}`}
              className={`h-4 w-4 border-[3px] border-ink ${index === active ? 'w-9 bg-white' : 'bg-transparent'}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
