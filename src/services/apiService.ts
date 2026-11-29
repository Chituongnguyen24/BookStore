import { create } from 'axios';
import { API_BASE_URL } from '../config/api';
import {
  AiRestockSuggestion,
  AuthUser,
  Book,
  CustomerProfile,
  DashboardStats,
  InventoryLog,
  Order,
  OrderStatus,
  ReportRange,
} from '../types';

export const apiClient = create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const CATEGORIES = [
  'Tất cả',
  'Văn học',
  'Kinh tế',
  'Tâm lý',
  'Công nghệ',
  'Thiếu nhi',
  'Ngoại ngữ',
];

export const BookApiService = {
  // 1. Lấy danh sách sách
  getBooks: async (): Promise<Book[]> => {
    const res = await apiClient.get<Book[]>('/books');
    return res.data;
  },

  // 2. Thêm sách mới
  createBook: async (bookData: Omit<Book, 'id'>): Promise<Book> => {
    const res = await apiClient.post<Book>('/books', bookData);
    return res.data;
  },

  // 3. Sửa thông tin sách
  updateBook: async (id: string, bookData: Partial<Book>): Promise<Book> => {
    const res = await apiClient.put<Book>(`/books/${id}`, bookData);
    return res.data;
  },

  // 4. Nhập kho bổ sung sách + lưu lịch sử nhập kho
  restockBook: async (
    id: string,
    quantity: number,
    note?: string
  ): Promise<{ book: Book; log: InventoryLog }> => {
    const res = await apiClient.post<{ book: Book; log: InventoryLog }>(
      `/books/${id}/restock`,
      { quantity, note }
    );
    return res.data;
  },

  // 5. Lịch sử nhập kho
  getInventoryLogs: async (): Promise<InventoryLog[]> => {
    const res = await apiClient.get<InventoryLog[]>('/inventory-logs');
    return res.data;
  },

  // 6. Xóa sách
  deleteBook: async (id: string): Promise<void> => {
    await apiClient.delete(`/books/${id}`);
  },

  // 7. Lấy danh sách đơn hàng (lọc theo customerId nếu là Customer)
  getOrders: async (customerId?: string): Promise<Order[]> => {
    const res = await apiClient.get<Order[]>('/orders', {
      params: customerId ? { customerId } : undefined,
    });
    return res.data;
  },

  // 8. Chi tiết 1 đơn hàng
  getOrderById: async (orderId: string): Promise<Order> => {
    const res = await apiClient.get<Order>(`/orders/${orderId}`);
    return res.data;
  },

  // 9. Tạo đơn hàng mới (tự trừ kho trong SQLite)
  createOrder: async (orderData: Omit<Order, 'id' | 'createdAt'>): Promise<Order> => {
    const res = await apiClient.post<Order>('/orders', orderData);
    return res.data;
  },

  // 10. Cập nhật trạng thái đơn (nếu Hủy thì tự hoàn kho & lưu lý do)
  updateOrderStatus: async (
    orderId: string,
    status: OrderStatus,
    cancelReason?: string
  ): Promise<Order> => {
    const res = await apiClient.put<Order>(`/orders/${orderId}/status`, {
      status,
      cancelReason,
    });
    return res.data;
  },

  // 11. Thống kê báo cáo Dashboard Nhân viên
  getDashboardStats: async (range: ReportRange = '7d'): Promise<DashboardStats> => {
    const res = await apiClient.get<DashboardStats>('/stats', {
      params: { range },
    });
    return res.data;
  },

  // 12. AI Gemini: Sinh mô tả nội dung sách từ nguồn cung cấp
  generateBookDescription: async (payload: {
    title: string;
    author?: string;
    category?: string;
    source: string;
  }): Promise<string> => {
    const res = await apiClient.post<{ description: string }>(
      '/ai/book-description',
      payload,
      { timeout: 25000 }
    );
    return res.data.description;
  },

  // 13. AI Gemini: Gợi ý số lượng nhập hàng thông minh
  getRestockAiSuggestion: async (
    bookId: string
  ): Promise<AiRestockSuggestion> => {
    const res = await apiClient.post<AiRestockSuggestion>(
      '/ai/restock-suggestion',
      { bookId },
      { timeout: 25000 }
    );
    return res.data;
  },

  // 12. Lấy / lưu thông tin nhận hàng theo customerId
  getCustomerProfile: async (customerId: string): Promise<CustomerProfile | null> => {
    try {
      const res = await apiClient.get<CustomerProfile>(`/customers/${customerId}`);
      return res.data;
    } catch {
      return null;
    }
  },

  saveCustomerProfile: async (profile: CustomerProfile): Promise<CustomerProfile> => {
    const res = await apiClient.put<CustomerProfile>(`/customers/${profile.id}`, {
      name: profile.name,
      phone: profile.phone,
      address: profile.address,
    });
    return res.data;
  },

  // 14. Đăng nhập chung (tự động nhận diện Nhân viên hoặc Khách hàng)
  loginUnified: async (
    identifier: string,
    password: string
  ): Promise<AuthUser> => {
    const res = await apiClient.post<{ user: AuthUser }>('/auth/login', {
      identifier,
      password,
    });
    return res.data.user;
  },

  // 15. Đăng ký tài khoản Khách hàng mới
  registerCustomer: async (payload: {
    name: string;
    phone: string;
    email?: string;
    address?: string;
    password: string;
    deviceCustomerId?: string;
  }): Promise<AuthUser> => {
    const res = await apiClient.post<{ user: AuthUser }>(
      '/auth/register',
      payload
    );
    return res.data.user;
  },

  // 16. Xác thực mã PIN nhân viên (legacy)
  verifyStaffPin: async (pin: string): Promise<boolean> => {
    try {
      const res = await apiClient.post('/auth/staff-pin', { pin });
      return res.data && res.data.success;
    } catch {
      return false;
    }
  },

  // 14. Kiểm tra kết nối Backend SQLite
  checkHealth: async (): Promise<boolean> => {
    try {
      const res = await apiClient.get('/health');
      return res.status === 200;
    } catch {
      return false;
    }
  },
};
