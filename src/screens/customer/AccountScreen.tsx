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
import { STAFF_ACCESS_PIN } from '../../config/api';
import { useApp } from '../../context/AppContext';
import { BookApiService } from '../../services/apiService';

export const AccountScreen: React.FC = () => {
  const {
    setRole,
    setCustomerTab,
    orders,
    customerId,
    customerProfile,
    saveCustomerProfile,
    isOnline,
    showToast,
  } = useApp();

  // Shipping info edit modal state
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [addressError, setAddressError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const openAddressModal = () => {
    setEditName(customerProfile?.name || '');
    setEditPhone(customerProfile?.phone || '');
    setEditAddress(customerProfile?.address || '');
    setAddressError('');
    setIsAddressModalOpen(true);
  };

  const handleSaveAddress = async () => {
    if (!editName.trim()) {
      setAddressError('Vui lòng nhập họ và tên người nhận');
      return;
    }
    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(editPhone.trim())) {
      setAddressError('Số điện thoại không hợp lệ (10 chữ số, đầu 03/05/07/08/09)');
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
      showToast('Đã lưu thông tin nhận hàng');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // System Settings / Internal Auth Modal state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  const handleStaffLogin = async () => {
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setPinError('Vui lòng nhập mã PIN');
      return;
    }

    setIsVerifyingPin(true);
    try {
      const isValid = isOnline
        ? await BookApiService.verifyStaffPin(trimmed)
        : trimmed === STAFF_ACCESS_PIN;

      if (isValid) {
        setIsSettingsOpen(false);
        setPinInput('');
        setPinError('');
        setRole('staff');
        showToast('Đã chuyển sang chế độ nhân viên');
      } else {
        setPinError('Mã PIN không chính xác');
      }
    } finally {
      setIsVerifyingPin(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.centeredWrapper}>
        {/* Profile Card with subtle Settings Gear Icon on top-right */}
        <View style={styles.profileCard}>
          <View style={styles.avatarBox}>
            <Ionicons name="person" size={30} color="#2563EB" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.userName}>
              {customerProfile?.name || 'Khách mua sách'}
            </Text>
            <Text style={styles.userPhone}>
              {customerProfile?.phone || 'Chưa lưu số điện thoại'}
            </Text>
            <View style={styles.memberBadge}>
              <Feather name="smartphone" size={11} color="#059669" />
              <Text style={styles.memberBadgeText} numberOfLines={1}>
                ID thiết bị: {customerId || 'Đang khởi tạo...'}
              </Text>
            </View>
          </View>

          {/* Subtle Gear Icon (⚙️) */}
          <TouchableOpacity
            style={styles.gearBtn}
            onPress={() => setIsSettingsOpen(true)}
            hitSlop={10}
          >
            <Feather name="settings" size={18} color="#94A3B8" />
          </TouchableOpacity>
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
              <Text style={styles.menuSubtitle}>
                Xem lịch sử và trạng thái giao hàng
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={openAddressModal}>
            <View style={[styles.menuIcon, { backgroundColor: '#ECFDF5' }]}>
              <Feather name="map-pin" size={17} color="#059669" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Thông tin nhận hàng</Text>
              <Text style={styles.menuSubtitle}>
                {customerProfile?.address || 'Nhấn để lưu tên, SĐT và địa chỉ'}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <View style={[styles.menuIcon, { backgroundColor: '#FEF3C7' }]}>
              <Feather name="truck" size={17} color="#D97706" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Chính sách vận chuyển</Text>
              <Text style={styles.menuSubtitle}>
                Miễn phí giao hàng cho đơn từ 200.000đ
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#94A3B8" />
          </View>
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
            <Text style={styles.addressTitle}>Thông tin nhận hàng</Text>
            <Text style={styles.addressSubtitle}>
              Thông tin này sẽ tự động điền khi bạn đặt hàng
            </Text>

            <View style={styles.addressField}>
              <Text style={styles.addressLabel}>Họ và tên *</Text>
              <TextInput
                style={styles.addressInput}
                value={editName}
                onChangeText={(t) => {
                  setEditName(t);
                  setAddressError('');
                }}
                placeholder="Ví dụ: Nguyễn Văn A"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.addressField}>
              <Text style={styles.addressLabel}>Số điện thoại *</Text>
              <TextInput
                style={styles.addressInput}
                value={editPhone}
                onChangeText={(t) => {
                  setEditPhone(t);
                  setAddressError('');
                }}
                placeholder="Ví dụ: 0912345678"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.addressField}>
              <Text style={styles.addressLabel}>Địa chỉ nhận hàng *</Text>
              <TextInput
                style={[styles.addressInput, styles.addressMultiline]}
                value={editAddress}
                onChangeText={(t) => {
                  setEditAddress(t);
                  setAddressError('');
                }}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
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
                  <Text style={styles.pinSubmitText}>Lưu thông tin</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* System Settings -> Internal Authentication Modal */}
      <Modal
        visible={isSettingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsSettingsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsSettingsOpen(false)}
          />
          <View style={styles.pinCard}>
            <View style={styles.pinHeader}>
              <View style={styles.pinIconWrap}>
                <Feather name="sliders" size={24} color="#2563EB" />
              </View>
              <Text style={styles.pinTitle}>Cài đặt hệ thống</Text>
              <Text style={styles.pinSubtitle}>
                Xác thực nội bộ (Dành cho quản trị viên)
              </Text>
            </View>

            <TextInput
              style={styles.pinInput}
              value={pinInput}
              onChangeText={(t) => {
                setPinInput(t);
                setPinError('');
              }}
              placeholder="Nhập mã PIN"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              secureTextEntry
              autoFocus
              onSubmitEditing={handleStaffLogin}
            />

            {pinError ? (
              <Text style={styles.pinErrorText}>{pinError}</Text>
            ) : null}

            <View style={styles.pinActions}>
              <TouchableOpacity
                style={styles.pinCancelBtn}
                onPress={() => {
                  setIsSettingsOpen(false);
                  setPinInput('');
                  setPinError('');
                }}
              >
                <Text style={styles.pinCancelText}>Đóng</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.pinSubmitBtn}
                onPress={handleStaffLogin}
                disabled={isVerifyingPin}
              >
                {isVerifyingPin ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.pinSubmitText}>Xác nhận</Text>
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
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  avatarBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  userPhone: {
    fontSize: 13,
    color: '#64748B',
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  memberBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  gearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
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
    marginVertical: 6,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pinCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 16,
  },
  pinHeader: {
    alignItems: 'center',
    marginBottom: 18,
  },
  pinIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  pinTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  pinSubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  pinInput: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: 4,
  },
  pinErrorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  pinActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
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
    maxWidth: 420,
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
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  addressSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 16,
  },
  addressField: {
    marginBottom: 12,
  },
  addressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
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
    marginTop: 4,
  },
});
