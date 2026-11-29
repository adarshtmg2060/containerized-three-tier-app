export const money = (value: number | string | null | undefined) =>
  `Rs. ${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const formatDate = (value: string | Date) =>
  new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const formatDateTime = (value: string | Date) =>
  new Date(value).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const statusStyles: Record<string, string> = {
  PENDING: 'bg-yolk',
  CONFIRMED: 'bg-sky',
  PROCESSING: 'bg-lilac',
  SHIPPED: 'bg-orange-300',
  DELIVERED: 'bg-mint',
  CANCELLED: 'bg-punch text-white',
  RETURNED: 'bg-gray-300',
  REFUNDED: 'bg-gray-400 text-white',
  ACTIVE: 'bg-mint',
  INACTIVE: 'bg-gray-300',
  APPROVED: 'bg-mint',
  REJECTED: 'bg-punch text-white',
};

export const statusStyle = (status: string) => statusStyles[status] ?? 'bg-white';

export const labelize = (value: string) =>
  value
    .toLowerCase()
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
