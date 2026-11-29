import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useAppDispatch, useAppSelector } from '../store';
import {
  logoutUnifiedThunk,
  openAuthModal,
} from '../store/slices/authSlice';
import { CustomerTab, StaffTab } from '../types';
import { confirmDialog, MAX_CONTENT_WIDTH, useResponsive } from '../utils/responsive';

export const Header: React.FC = () => {
  const dispatch = useAppDispatch();
  const {
    role,
    setRole,
    customerTab,
    setCustomerTab,
    staffTab,
    setStaffTab,
    cartCount,
    openCart,
    openBookForm,
    orders,
    showToast,
  } = useApp();

  const currentUser = useAppSelector((s) => s.auth.currentUser);
  const staffOrders = useAppSelector((s) => s.staffOrders.items);
  const { isWide, isDesktop } = useResponsive();

  const effectiveStaffOrders = staffOrders.length > 0 ? staffOrders : orders;
  const pendingOrdersCount = effectiveStaffOrders.filter(
    (o) => o.status === 'Chờ xác nhận'
  ).length;
  const activeOrdersCount = orders.filter(
    (o) =>
      o.status === 'Chờ xác nhận' ||
      o.status === 'Đang xử lý' ||
      o.status === 'Đang giao'
  ).length;

  const handleStaffLogout = () => {
    confirmDialog(
      'Đăng xuất',
      'Xác nhận đăng xuất?',
      async () => {
        await dispatch(logoutUnifiedThunk());
        setRole('customer');
        setCustomerTab('home');
        showToast('Đã đăng xuất');
      },
      'Đăng xuất',
      true
    );
  };

  if (role === 'staff') {
    const staffNavItems: {
      key: StaffTab;
      label: string;
      badge?: number;
    }[] = [
      { key: 'dashboard', label: 'Tổng quan' },
      { key: 'books', label: 'Kho sách' },
      {
        key: 'orders',
        label: 'Đơn hàng',
        badge: pendingOrdersCount,
      },
    ];

    return (
      <View style={[styles.container, styles.staffContainer]}>
        <View
          style={[
            styles.innerContainer,
            { paddingHorizontal: isDesktop ? 24 : 16 },
          ]}
        >
          {/* Left: Brand */}
          <Pressable
            style={styles.brandContainer}
            onPress={() => setStaffTab('dashboard')}
          >
            <View style={styles.staffIconBox}>
              <MaterialCommunityIcons
                name="shield-account"
                size={20}
                color="#FFFFFF"
              />
            </View>
            <Text style={styles.staffTitle}>BookStore</Text>
          </Pressable>

          {/* Center: Desktop Navigation (Text only + badge) */}
          {isWide && (
            <View style={styles.desktopNav}>
              {staffNavItems.map((item) => {
                const isActive = staffTab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    style={[
                      styles.staffNavItem,
                      isActive && styles.staffNavItemActive,
                    ]}
                    onPress={() => setStaffTab(item.key)}
                  >
                    <Text
                      style={[
                        styles.staffNavText,
                        isActive && styles.staffNavTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {item.badge && item.badge > 0 ? (
                      <View style={styles.navBadge}>
                        <Text style={styles.navBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Right Actions (Icon-only buttons) */}
          <View style={styles.actionsContainer}>
            <Pressable
              style={styles.staffIconBtnPrimary}
              onPress={() => openBookForm()}
              hitSlop={8}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </Pressable>

            <Pressable
              style={styles.staffIconBtnDanger}
              onPress={handleStaffLogout}
              hitSlop={8}
            >
              <Feather name="log-out" size={17} color="#FCA5A5" />
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // CUSTOMER HEADER
  const customerNavItems: {
    key: CustomerTab;
    label: string;
    badge?: number;
  }[] = [
    { key: 'home', label: 'Khám phá' },
    {
      key: 'orders',
      label: 'Đơn mua',
      badge: activeOrdersCount,
    },
    { key: 'account', label: 'Tài khoản' },
  ];

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.innerContainer,
          { paddingHorizontal: isDesktop ? 24 : 16 },
        ]}
      >
        {/* Brand Logo and Name */}
        <Pressable
          style={styles.brandContainer}
          onPress={() => setCustomerTab('home')}
        >
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.appName}>BookStore</Text>
        </Pressable>

        {/* Desktop Top Navigation (Text only + badge) */}
        {isWide && (
          <View style={styles.desktopNav}>
            {customerNavItems.map((item) => {
              const isActive = customerTab === item.key;
              return (
                <Pressable
                  key={item.key}
                  style={[
                    styles.customerNavItem,
                    isActive && styles.customerNavItemActive,
                  ]}
                  onPress={() => setCustomerTab(item.key)}
                >
                  <Text
                    style={[
                      styles.customerNavText,
                      isActive && styles.customerNavTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                  {item.badge && item.badge > 0 ? (
                    <View style={styles.navBadge}>
                      <Text style={styles.navBadgeText}>{item.badge}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Right Actions: Icon-only Auth + Icon-only Cart */}
        <View style={styles.actionsContainer}>
          {currentUser ? (
            <Pressable
              style={styles.iconActionBtnActive}
              onPress={() => setCustomerTab('account')}
              hitSlop={8}
            >
              <Feather name="user-check" size={19} color="#2563EB" />
            </Pressable>
          ) : (
            <Pressable
              style={styles.iconActionBtn}
              onPress={() => dispatch(openAuthModal('login'))}
              hitSlop={8}
            >
              <Feather name="log-in" size={19} color="#1E293B" />
            </Pressable>
          )}

          <Pressable
            style={styles.iconActionBtn}
            onPress={openCart}
            hitSlop={8}
          >
            <Feather name="shopping-bag" size={19} color="#1E293B" />
            {cartCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {cartCount > 99 ? '99+' : cartCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingTop: Platform.OS === 'android' ? 36 : 12,
    paddingBottom: 12,
    zIndex: 100,
  },
  staffContainer: {
    backgroundColor: '#0F172A',
    borderBottomColor: '#1E293B',
  },
  innerContainer: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  appName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  desktopNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customerNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  customerNavItemActive: {
    backgroundColor: '#EFF6FF',
  },
  customerNavText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  customerNavTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  staffNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  staffNavItemActive: {
    backgroundColor: '#1E293B',
  },
  staffNavText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  staffNavTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  navBadge: {
    backgroundColor: '#EF4444',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  navBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  iconActionBtnActive: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  staffIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  staffIconBtnPrimary: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffIconBtnDanger: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
