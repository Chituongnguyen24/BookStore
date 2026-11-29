import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  logoutUnifiedThunk,
  openAuthModal,
} from '../../store/slices/authSlice';
import { confirmDialog } from '../../utils/responsive';

export const AccountScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const {
    setCustomerTab,
    orders,
    customerProfile,
    saveCustomerProfile,
    showToast,
  } = useApp();

  const currentUser = useAppSelector((s) => s.auth.currentUser);

  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [addressError, setAddressError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const openAddressModal = () => {
    setEditName(customerProfile?.name || currentUser?.name || '');
    setEditPhone(customerProfile?.phone || currentUser?.phone || '');
    setEditAddress(customerProfile?.address || currentUser?.address || '');
    setAddressError('');
    setIsAddressModalOpen(true);
  };

  const handleSaveAddress = async () => {
    if (!editName.trim()) {
      setAddressError('Vui lòng nhập họ và tên');
      return;
    }
    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(editPhone.trim())) {
      setAddressError('Số điện thoại không hợp lệ');
      return;
    }
    if (!editAddress.trim()) {
      setAddressError('Vui lòng nhập địa chỉ nhận hàng');
      return;
    }

    setIsSavingProfile(true);
    try {
      await saveCustomerProfile({
        name: editName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim(),
      });
      setIsAddressModalOpen(false);
      showToast('Đã lưu địa chỉ');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogout = () => {
    confirmDialog(
      'Đăng xuất',
      'Xác nhận đăng xuất?',
      async () => {
        await dispatch(logoutUnifiedThunk());
        showToast('Đã đăng xuất');
      },
      'Đăng xuất',
      true
    );
  };

  const displayName =
    currentUser?.name || customerProfile?.name || 'Khách hàng';
  const displayPhone = currentUser?.phone || customerProfile?.phone || '';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centeredWrapper}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarBox}>
            <Ionicons name="person" size={28} color="#2563EB" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{displayName}</Text>
            {displayPhone ? (
              <Text style={styles.userPhone}>{displayPhone}</Text>
            ) : null}
            {currentUser?.email ? (
              <Text style={styles.userEmail}>{currentUser.email}</Text>
            ) : null}
          </View>

          {currentUser ? (
            <TouchableOpacity
              style={styles.iconLogoutBtn}
              onPress={handleLogout}
              hitSlop={8}
            >
              <Feather name="log-out" size={18} color="#DC2626" />
            </TouchableOpacity>
          ) : (
            <View style={styles.authBtnsRow}>
              <TouchableOpacity
                style={styles.authPrimaryBtn}
                onPress={() => dispatch(openAuthModal('login'))}
              >
                <Text style={styles.authPrimaryBtnText}>Đăng nhập</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.authSecondaryBtn}
                onPress={() => dispatch(openAuthModal('register'))}
              >
                <Text style={styles.authSecondaryBtnText}>Đăng ký</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Account Menu */}
        <View style={styles.sectionCard}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setCustomerTab('orders')}
          >
            <View style={[styles.menuIcon, { backgroundColor: '#EFF6FF' }]}>
              <Feather name="shopping-bag" size={17} color="#2563EB" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Đơn mua ({orders.length})</Text>
            </View>
            <Feather name="chevron-right" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={openAddressModal}>
            <View style={[styles.menuIcon, { backgroundColor: '#ECFDF5' }]}>
              <Feather name="map-pin" size={17} color="#059669" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Địa chỉ nhận hàng</Text>
              {customerProfile?.address || currentUser?.address ? (
                <Text style={styles.menuSubtitle} numberOfLines={1}>
                  {customerProfile?.address || currentUser?.address}
                </Text>
              ) : null}
            </View>
            <Feather name="chevron-right" size={18} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Edit Shipping Info Modal */}
      <Modal
        visible={isAddressModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsAddressModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsAddressModalOpen(false)}
          />
          <View style={styles.addressCard}>
            <Text style={styles.addressTitle}>Địa chỉ nhận hàng</Text>

            <View style={styles.addressField}>
              <TextInput
                style={styles.addressInput}
                value={editName}
                onChangeText={(t) => {
                  setEditName(t);
                  setAddressError('');
                }}
                placeholder="Họ và tên *"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.addressField}>
              <TextInput
                style={styles.addressInput}
                value={editPhone}
                onChangeText={(t) => {
                  setEditPhone(t);
                  setAddressError('');
                }}
                placeholder="Số điện thoại *"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.addressField}>
              <TextInput
                style={[styles.addressInput, styles.addressMultiline]}
                value={editAddress}
                onChangeText={(t) => {
                  setEditAddress(t);
                  setAddressError('');
                }}
                placeholder="Địa chỉ nhận hàng *"
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={2}
              />
            </View>

            {addressError ? (
              <Text style={styles.addressErrorText}>{addressError}</Text>
            ) : null}

            <View style={styles.pinActions}>
              <TouchableOpacity
                style={styles.pinCancelBtn}
                onPress={() => setIsAddressModalOpen(false)}
              >
                <Text style={styles.pinCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.pinSubmitBtn}
                onPress={handleSaveAddress}
                disabled={isSavingProfile}
              >
                {isSavingProfile ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.pinSubmitText}>Lưu</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingTop: 24,
    paddingBottom: 100,
  },
  centeredWrapper: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
  },
  avatarBox: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  userPhone: {
    fontSize: 13,
    color: '#64748B',
  },
  userEmail: {
    fontSize: 12,
    color: '#64748B',
  },
  iconLogoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  authPrimaryBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  authPrimaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  authSecondaryBtn: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  authSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 14,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContent: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  menuSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pinActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    width: '100%',
  },
  pinCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
  },
  pinCancelText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  pinSubmitBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 10,
  },
  pinSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  addressCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  addressTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 14,
  },
  addressField: {
    marginBottom: 12,
  },
  addressInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  addressMultiline: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  addressErrorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});
