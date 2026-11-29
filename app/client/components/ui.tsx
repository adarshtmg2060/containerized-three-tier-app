import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { money, statusStyle } from '@/lib/format';

type ButtonVariant = 'default' | 'primary' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClass: Record<ButtonVariant, string> = {
  default: 'brutal-btn',
  primary: 'brutal-btn-primary',
  danger: 'brutal-btn-danger',
};

export function Button({ variant = 'default', className = '', ...props }: ButtonProps) {
  return <button className={`${variantClass[variant]} ${className}`} {...props} />;
}

export function LinkButton({
  href,
  children,
  variant = 'default',
  className = '',
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
}) {
  return (
    <Link href={href} className={`${variantClass[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Loading({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center gap-4">
      <div className="h-10 w-10 animate-spin border-4 border-ink border-t-transparent" />
      <p className="font-bold uppercase tracking-wide">{label}</p>
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  href,
  linkText = 'View all',
}: {
  title: string;
  subtitle?: string;
  href?: string;
  linkText?: string;
}) {
  return (
    <div className="brutal-section-title">
      <div>
        <h2 className="text-2xl font-black uppercase md:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm font-semibold text-gray-600">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="whitespace-nowrap border-[3px] border-ink bg-white px-3 py-2 text-sm font-black uppercase shadow-brutal-sm hover:bg-yolk">
          {linkText} →
        </Link>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="brutal-card flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="text-5xl">📦</div>
      <h3 className="text-xl font-black uppercase">{title}</h3>
      {description && <p className="max-w-md text-sm text-gray-600">{description}</p>}
      {action}
    </div>
  );
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={star <= Math.round(rating) ? 'fill-yolk text-ink' : 'text-gray-300'}
          strokeWidth={2}
        />
      ))}
    </div>
  );
}

export function Price({ price, compareAt }: { price: number; compareAt?: number | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-lg font-black">{money(price)}</span>
      {compareAt && compareAt > price && (
        <>
          <span className="text-sm font-bold text-gray-400 line-through">{money(compareAt)}</span>
          <span className="brutal-badge bg-punch text-white">
            -{Math.round(((compareAt - price) / compareAt) * 100)}%
          </span>
        </>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`brutal-badge ${statusStyle(status)}`}>{status.replace('_', ' ')}</span>;
}

export function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <Button disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ← Prev
      </Button>
      {Array.from({ length: totalPages }, (_, index) => index + 1)
        .filter((value) => value === 1 || value === totalPages || Math.abs(value - page) <= 1)
        .map((value) => (
          <Button key={value} variant={value === page ? 'primary' : 'default'} onClick={() => onPage(value)}>
            {value}
          </Button>
        ))}
      <Button disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Next →
      </Button>
    </div>
  );
}
