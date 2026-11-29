import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useAppDispatch, useAppSelector } from '../store';
import {
  AuthModalMode,
  clearAuthError,
  closeAuthModal,
  loginUnifiedThunk,
  registerCustomerThunk,
  setAuthMode,
} from '../store/slices/authSlice';
import { useResponsive } from '../utils/responsive';

const AuthFormBody: React.FC<{ mode: AuthModalMode; isWide: boolean }> = ({
  mode,
  isWide,
}) => {
  const dispatch = useAppDispatch();
  const {
    setRole,
    customerId,
    customerProfile,
    saveCustomerProfile,
    showToast,
  } = useApp();

  const loading = useAppSelector((s) => s.auth.loading);
  const serverError = useAppSelector((s) => s.auth.error);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const [fullName, setFullName] = useState(customerProfile?.name || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState(customerProfile?.address || '');
  const [localError, setLocalError] = useState('');

  const displayError = localError || serverError;

  const handleLoginSubmit = async () => {
    setLocalError('');
    if (!identifier.trim()) {
      setLocalError('Vui lòng nhập số điện thoại hoặc email');
      return;
    }
    if (!password.trim()) {
      setLocalError('Vui lòng nhập mật khẩu');
      return;
    }

    const res = await dispatch(
      loginUnifiedThunk({
        identifier: identifier.trim(),
        password: password.trim(),
      })
    );

    if (loginUnifiedThunk.fulfilled.match(res)) {
      const user = res.payload;
      if (user.role === 'staff') {
        setRole('staff');
        showToast(`Xin chào ${user.name}`);
      } else {
        setRole('customer');
        if (user.name && user.phone) {
          await saveCustomerProfile({
            name: user.name,
            phone: user.phone,
            address: user.address || customerProfile?.address || '',
          });
        }
        showToast(`Xin chào ${user.name}`);
      }
    }
  };

  const handleRegisterSubmit = async () => {
    setLocalError('');
    if (!fullName.trim()) {
      setLocalError('Vui lòng nhập họ và tên');
      return;
    }
    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(phone.trim())) {
      setLocalError('Số điện thoại không hợp lệ');
      return;
    }
    if (password.trim().length < 4) {
      setLocalError('Mật khẩu tối thiểu 4 ký tự');
      return;
    }

    const res = await dispatch(
      registerCustomerThunk({
        name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        password: password.trim(),
        deviceCustomerId: customerId || undefined,
      })
    );

    if (registerCustomerThunk.fulfilled.match(res)) {
      const user = res.payload;
      setRole('customer');
      await saveCustomerProfile({
        name: user.name,
        phone: user.phone,
        address: user.address || '',
      });
      showToast(`Xin chào ${user.name}`);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, isWide && styles.dialogCard]}>
      {/* Top Close Header */}
      <View style={styles.headerBar}>
        <Text style={styles.brandText}>BookStore</Text>
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => dispatch(closeAuthModal())}
        >
          <Ionicons name="close" size={22} color="#0F172A" />
        </TouchableOpacity>
      </View>

      {/* Mode Switch Tabs */}
      <View style={styles.tabContainer}>
        <View style={styles.tabSegment}>
          <TouchableOpacity
            style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
            onPress={() => dispatch(setAuthMode('login'))}
          >
            <Text
              style={[
                styles.tabBtnText,
                mode === 'login' && styles.tabBtnTextActive,
              ]}
            >
              Đăng nhập
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
            onPress={() => dispatch(setAuthMode('register'))}
          >
            <Text
              style={[
                styles.tabBtnText,
                mode === 'register' && styles.tabBtnTextActive,
              ]}
            >
              Đăng ký
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {displayError ? (
          <View style={styles.errorBanner}>
            <Feather name="alert-circle" size={15} color="#DC2626" />
            <Text style={styles.errorBannerText}>{displayError}</Text>
          </View>
        ) : null}

        {mode === 'login' ? (
          <View style={styles.formStack}>
            <View style={styles.inputBox}>
              <Feather name="user" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={identifier}
                onChangeText={(t) => {
                  setIdentifier(t);
                  setLocalError('');
                  if (serverError) dispatch(clearAuthError());
                }}
                placeholder="Số điện thoại hoặc Email"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputBox}>
              <Feather name="lock" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  setLocalError('');
                  if (serverError) dispatch(clearAuthError());
                }}
                placeholder="Mật khẩu"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPwd}
                onSubmitEditing={handleLoginSubmit}
              />
              <TouchableOpacity
                onPress={() => setShowPwd((p) => !p)}
                hitSlop={8}
              >
                <Feather
                  name={showPwd ? 'eye-off' : 'eye'}
                  size={16}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
              disabled={loading}
              onPress={handleLoginSubmit}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Đăng nhập</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.formStack}>
            <View style={styles.inputBox}>
              <Feather name="user" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={fullName}
                onChangeText={(t) => {
                  setFullName(t);
                  setLocalError('');
                }}
                placeholder="Họ và tên *"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.inputBox}>
              <Feather name="phone" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={phone}
                onChangeText={(t) => {
                  setPhone(t.replace(/[^0-9]/g, ''));
                  setLocalError('');
                }}
                placeholder="Số điện thoại *"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.inputBox}>
              <Feather name="mail" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  setLocalError('');
                }}
                placeholder="Email"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View style={styles.inputBox}>
              <Feather name="map-pin" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={address}
                onChangeText={setAddress}
                placeholder="Địa chỉ nhận hàng"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.inputBox}>
              <Feather name="lock" size={16} color="#64748B" />
              <TextInput
                style={styles.textInput}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  setLocalError('');
                }}
                placeholder="Mật khẩu *"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPwd}
                onSubmitEditing={handleRegisterSubmit}
              />
              <TouchableOpacity
                onPress={() => setShowPwd((p) => !p)}
                hitSlop={8}
              >
                <Feather
                  name={showPwd ? 'eye-off' : 'eye'}
                  size={16}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
              disabled={loading}
              onPress={handleRegisterSubmit}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Đăng ký</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export const UnifiedAuthModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isWide } = useResponsive();
  const isOpen = useAppSelector((s) => s.auth.isModalOpen);
  const mode = useAppSelector((s) => s.auth.mode);

  if (!isOpen) return null;

  return (
    <Modal
      visible={isOpen}
      animationType={isWide ? 'fade' : 'slide'}
      transparent={isWide}
      onRequestClose={() => dispatch(closeAuthModal())}
    >
      <View style={[styles.backdrop, isWide && styles.backdropWide]}>
        {isWide && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => dispatch(closeAuthModal())}
          />
        )}
        <AuthFormBody key={mode} mode={mode} isWide={isWide} />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  backdropWide: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  dialogCard: {
    flex: 0,
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 16,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  brandText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
  tabSegment: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabBtnTextActive: {
    color: '#2563EB',
    fontWeight: '800',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 24,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  formStack: {
    gap: 12,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  submitBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    height: 48,
    borderRadius: 12,
    marginTop: 6,
  },
  submitBtnDisabled: {
    backgroundColor: '#93C5FD',
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
