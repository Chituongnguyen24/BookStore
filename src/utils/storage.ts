import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartItem, CustomerProfile } from '../types';

const KEYS = {
  CUSTOMER_ID: '@bookstore/customer_id',
  CUSTOMER_PROFILE: '@bookstore/customer_profile',
  CART: '@bookstore/cart',
};

const generateCustomerId = (): string => {
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `CUS-${timePart}-${randPart}`;
};

export const DeviceStorage = {
  /**
   * Lấy customerId đã lưu trên thiết bị, hoặc tự sinh mới nếu chưa có.
   */
  getOrCreateCustomerId: async (): Promise<string> => {
    try {
      const existing = await AsyncStorage.getItem(KEYS.CUSTOMER_ID);
      if (existing && existing.trim()) {
        return existing;
      }
      const created = generateCustomerId();
      await AsyncStorage.setItem(KEYS.CUSTOMER_ID, created);
      return created;
    } catch {
      return generateCustomerId();
    }
  },

  getCustomerProfile: async (): Promise<CustomerProfile | null> => {
    try {
      const raw = await AsyncStorage.getItem(KEYS.CUSTOMER_PROFILE);
      if (!raw) return null;
      return JSON.parse(raw) as CustomerProfile;
    } catch {
      return null;
    }
  },

  saveCustomerProfile: async (profile: CustomerProfile): Promise<void> => {
    try {
      await AsyncStorage.setItem(KEYS.CUSTOMER_PROFILE, JSON.stringify(profile));
    } catch {
      // ignore storage write errors
    }
  },

  getCart: async (): Promise<CartItem[]> => {
    try {
      const raw = await AsyncStorage.getItem(KEYS.CART);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveCart: async (cart: CartItem[]): Promise<void> => {
    try {
      await AsyncStorage.setItem(KEYS.CART, JSON.stringify(cart));
    } catch {
      // ignore storage write errors
    }
  },
};
