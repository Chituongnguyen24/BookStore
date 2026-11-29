import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaView, StyleSheet, View } from 'react-native';
import { Provider } from 'react-redux';
import { BottomTabBar } from './src/components/BottomTabBar';
import { FloatingCartButton } from './src/components/FloatingCartButton';
import { Header } from './src/components/Header';
import { Toast } from './src/components/Toast';
import { UnifiedAuthModal } from './src/components/UnifiedAuthModal';
import { AppProvider, useApp } from './src/context/AppContext';
import { AccountScreen } from './src/screens/customer/AccountScreen';
import { BookDetailModal } from './src/screens/customer/BookDetailModal';
import { CartModal } from './src/screens/customer/CartModal';
import { CheckoutModal } from './src/screens/customer/CheckoutModal';
import { CustomerHomeScreen } from './src/screens/customer/CustomerHomeScreen';
import { OrderHistoryScreen } from './src/screens/customer/OrderHistoryScreen';
import { BookFormModal } from './src/screens/staff/BookFormModal';
import { RestockModal } from './src/screens/staff/RestockModal';
import { StaffBooksScreen } from './src/screens/staff/StaffBooksScreen';
import { StaffDashboardScreen } from './src/screens/staff/StaffDashboardScreen';
import { StaffOrderDetailModal } from './src/screens/staff/StaffOrderDetailModal';
import { StaffOrdersScreen } from './src/screens/staff/StaffOrdersScreen';
import { store, useAppDispatch, useAppSelector } from './src/store';
import { hydrateAuthSession } from './src/store/slices/authSlice';

const MainScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { role, setRole, customerTab, staffTab } = useApp();
  const currentUser = useAppSelector((s) => s.auth.currentUser);
  const hydrated = useAppSelector((s) => s.auth.hydrated);

  useEffect(() => {
    dispatch(hydrateAuthSession());
  }, [dispatch]);

  useEffect(() => {
    if (!hydrated) return;
    if (currentUser?.role === 'staff' && role !== 'staff') {
      setRole('staff');
    } else if (!currentUser && role === 'staff') {
      setRole('customer');
    }
  }, [hydrated, currentUser, role, setRole]);

  const renderContent = () => {
    if (role === 'customer') {
      switch (customerTab) {
        case 'home':
          return <CustomerHomeScreen />;
        case 'orders':
          return <OrderHistoryScreen />;
        case 'account':
          return <AccountScreen />;
        default:
          return <CustomerHomeScreen />;
      }
    } else {
      switch (staffTab) {
        case 'dashboard':
          return <StaffDashboardScreen />;
        case 'books':
          return <StaffBooksScreen />;
        case 'orders':
          return <StaffOrdersScreen />;
        default:
          return <StaffDashboardScreen />;
      }
    }
  };

  return (
    <View style={styles.webWrapper}>
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />

        {/* Global Store Header */}
        <Header />

        {/* Dynamic Screen Content */}
        <View style={styles.body}>{renderContent()}</View>

        {/* Customer Floating Cart FAB */}
        <FloatingCartButton />

        {/* Bottom Navigation */}
        <BottomTabBar />

        {/* Modals */}
        <UnifiedAuthModal />
        <BookDetailModal />
        <CartModal />
        <CheckoutModal />
        <BookFormModal />
        <RestockModal />
        <StaffOrderDetailModal />

        {/* In-app Toast feedback */}
        <Toast />
      </SafeAreaView>
    </View>
  );
};

export default function App() {
  return (
    <Provider store={store}>
      <AppProvider>
        <MainScreen />
      </AppProvider>
    </Provider>
  );
}

const styles = StyleSheet.create({
  webWrapper: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    width: '100%',
    height: '100%',
  },
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
    height: '100%',
  },
  body: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
});
