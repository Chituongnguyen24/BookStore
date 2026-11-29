import { OrderStatus } from '../types';

export const formatVnd = (amount: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(amount || 0)} đ`;

export const formatCompactVnd = (amount: number): string => {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return String(amount || 0);
};

export const formatDateTimeVi = (
  iso?: string,
  includeYear = true
): string => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      ...(includeYear ? { year: 'numeric' } : {}),
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export interface StatusBadgeTheme {
  bg: string;
  text: string;
  border: string;
}

export const getOrderStatusTheme = (status: OrderStatus): StatusBadgeTheme => {
  switch (status) {
    case 'Chờ xác nhận':
      return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
    case 'Đang xử lý':
    case 'Đang giao':
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' };
    case 'Hoàn thành':
      return { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' };
    case 'Đã hủy':
      return { bg: '#FEF2F2', text: '#B91C1C', border: '#FECACA' };
    default:
      return { bg: '#F1F5F9', text: '#475569', border: '#E2E8F0' };
  }
};
