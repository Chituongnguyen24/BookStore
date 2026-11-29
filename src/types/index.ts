export type UserRole = 'customer' | 'staff';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  role: UserRole;
  staffRole?: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  category: string;
  price: number;
  originalPrice?: number;
  stock: number;
  rating?: number;
  reviewsCount?: number;
  coverImage?: string;
  description?: string;
}

export interface CartItem {
  book: Book;
  quantity: number;
}

export type OrderStatus =
  | 'Chờ xác nhận'
  | 'Đang xử lý'
  | 'Đang giao'
  | 'Hoàn thành'
  | 'Đã hủy';

export type PaymentMethod = 'COD' | 'Chuyển khoản' | 'Ví MoMo';

export interface OrderItem {
  bookId: string;
  title: string;
  author: string;
  price: number;
  quantity: number;
  coverImage?: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  address: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note?: string;
}

export interface Order {
  id: string;
  customerId?: string;
  customerName: string;
  phone: string;
  address: string;
  note?: string;
  paymentMethod: PaymentMethod;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  cancelReason?: string;
  updatedAt?: string;
  statusHistory?: OrderStatusEvent[];
  createdAt: string;
}

export interface InventoryLog {
  id: string;
  bookId: string;
  bookTitle: string;
  quantityAdded: number;
  previousStock: number;
  newStock: number;
  note?: string;
  createdAt: string;
}

export type ReportRange = 'today' | '7d' | '30d' | 'all';

export interface DailyRevenuePoint {
  date: string;
  label: string;
  revenue: number;
  ordersCount: number;
}

export interface TopBookStat {
  bookId: string;
  title: string;
  author: string;
  coverImage?: string;
  soldQty: number;
  revenue: number;
}

export interface DashboardStats {
  range: ReportRange;
  revenue: number;
  avgOrderValue: number;
  periodOrdersCount: number;
  completedCount: number;
  cancelledCount: number;
  completionRate: number;
  cancelRate: number;
  pendingCount: number;
  shippingCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalBooksCount: number;
  totalStockUnits: number;
  dailyRevenue: DailyRevenuePoint[];
  topBooks: TopBookStat[];
}

export interface AiDashboardInsight {
  summary: string;
  priorityAction: string;
  restockAdvice: string;
  generatedAt: string;
}

export type CustomerTab = 'home' | 'orders' | 'account';
export type StaffTab = 'dashboard' | 'books' | 'orders';
