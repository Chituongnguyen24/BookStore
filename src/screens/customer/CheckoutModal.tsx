import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { Order, PaymentMethod } from '../../types';
import { useResponsive } from '../../utils/responsive';

type CheckoutStep = 'form' | 'payment_sim' | 'result';

export const CheckoutModal: React.FC = () => {
  const {
    cart,
    cartTotal,
    isCheckoutOpen,
    closeCheckout,
    createOrder,
    setCustomerTab,
    customerProfile,
    saveCustomerProfile,
    isLoading,
  } = useApp();

  const { isWide } = useResponsive();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [saveInfo, setSaveInfo] = useState(true);
  const [step, setStep] = useState<CheckoutStep>('form');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (isCheckoutOpen) {
      setStep('form');
      setCompletedOrder(null);
      setNote('');
      if (customerProfile) {
        setCustomerName(customerProfile.name || '');
        setPhone(customerProfile.phone || '');
        setAddress(customerProfile.address || '');
      }
    }
  }, [isCheckoutOpen, customerProfile]);

  const showAlert = (title: string, msg: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  };

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat('vi-VN').format(val) + ' đ';
  };

  const shippingFee = cartTotal > 0 ? (cartTotal >= 200000 ? 0 : 20000) : 0;
  const grandTotal = cartTotal + shippingFee;

  const validateForm = (): boolean => {
    if (!customerName.trim()) {
      showAlert('Thiếu thông tin', 'Vui lòng nhập họ và tên người nhận.');
      return false;
    }
    if (!phone.trim()) {
      showAlert('Thiếu thông tin', 'Vui lòng nhập số điện thoại liên hệ.');
      return false;
    }
    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(phone.trim())) {
      showAlert(
        'Số điện thoại không hợp lệ',
        'Vui lòng nhập số điện thoại di động hợp lệ (10 chữ số, bắt đầu bằng 03, 05, 07, 08, 09).'
      );
      return false;
    }
    if (!address.trim()) {
      showAlert('Thiếu thông tin', 'Vui lòng nhập địa chỉ nhận hàng.');
      return false;
    }
    if (cart.length === 0) {
      showAlert('Giỏ hàng trống', 'Vui lòng chọn ít nhất 1 cuốn sách.');
      return false;
    }
    return true;
  };

  const submitOrder = async () => {
    const orderItems = cart.map((item) => ({
      bookId: item.book.id,
      title: item.book.title,
      author: item.book.author,
      price: item.book.price,
      quantity: item.quantity,
      coverImage: item.book.coverImage,
    }));

    if (saveInfo) {
      await saveCustomerProfile({
        name: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });
    }

    const created = await createOrder({
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim() || undefined,
      paymentMethod,
      items: orderItems,
      totalAmount: grandTotal,
      status: 'Chờ xác nhận',
    });

    setCompletedOrder(created);
    setStep('result');
  };

  const handlePlaceOrder = async () => {
    if (!validateForm()) return;

    if (paymentMethod === 'COD') {
      await submitOrder();
    } else {
      setStep('payment_sim');
    }
  };

  const handleFinish = (targetTab: 'orders' | 'home') => {
    setCompletedOrder(null);
    setStep('form');
    closeCheckout();
    setCustomerTab(targetTab);
  };

  const handleClose = () => {
    if (step === 'result') {
      handleFinish('orders');
      return;
    }
    closeCheckout();
  };

  return (
    <Modal
      visible={isCheckoutOpen}
      animationType={isWide ? 'fade' : 'slide'}
      transparent={isWide}
      onRequestClose={handleClose}
    >
      <View style={[styles.backdrop, isWide && styles.backdropWide]}>
        {isWide && (
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        )}

        <SafeAreaView style={[styles.safeArea, isWide && styles.dialogCard]}>
          {/* Header Bar */}
          <View style={styles.headerBar}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={
                step === 'payment_sim' ? () => setStep('form') : handleClose
              }
              hitSlop={8}
            >
              <Ionicons
                name={isWide && step !== 'payment_sim' ? 'close' : 'arrow-back'}
                size={22}
                color="#0F172A"
              />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {step === 'result'
                ? 'Kết quả đặt hàng'
                : step === 'payment_sim'
                ? paymentMethod === 'Ví MoMo'
                  ? 'Thanh toán Ví MoMo'
                  : 'Chuyển khoản ngân hàng'
                : 'Xác nhận đặt hàng'}
            </Text>
            <View style={{ width: 40 }} />
          </View>

          {step === 'result' && completedOrder ? (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.resultScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.resultCard}>
                <View style={styles.resultIconWrap}>
                  <Feather name="check-circle" size={44} color="#059669" />
                </View>
                <Text style={styles.resultTitle}>Đặt hàng thành công!</Text>
                <Text style={styles.resultSubtitle}>
                  Cảm ơn bạn đã mua sách tại BookStore. Đơn hàng của bạn đang chờ xác nhận.
                </Text>

                <View style={styles.resultInfoBox}>
                  <View style={styles.resultInfoRow}>
                    <Text style={styles.resultInfoLabel}>Mã đơn hàng</Text>
                    <Text style={styles.resultOrderId}>{completedOrder.id}</Text>
                  </View>
                  <View style={styles.resultInfoRow}>
                    <Text style={styles.resultInfoLabel}>Trạng thái</Text>
                    <Text style={styles.resultStatusText}>{completedOrder.status}</Text>
                  </View>
                  <View style={styles.resultInfoRow}>
                    <Text style={styles.resultInfoLabel}>Thanh toán</Text>
                    <Text style={styles.resultInfoValue}>
                      {completedOrder.paymentMethod === 'COD'
                        ? 'COD (Thanh toán khi nhận hàng)'
                        : `${completedOrder.paymentMethod} (Đã thanh toán mô phỏng)`}
                    </Text>
                  </View>
                  <View style={styles.resultInfoRow}>
                    <Text style={styles.resultInfoLabel}>Người nhận</Text>
                    <Text style={styles.resultInfoValue}>
                      {completedOrder.customerName} - {completedOrder.phone}
                    </Text>
                  </View>
                  <View style={styles.resultInfoRow}>
                    <Text style={styles.resultInfoLabel}>Địa chỉ</Text>
                    <Text style={[styles.resultInfoValue, { flex: 1, textAlign: 'right' }]}>
                      {completedOrder.address}
                    </Text>
                  </View>
                  <View style={[styles.resultInfoRow, styles.resultTotalRow]}>
                    <Text style={styles.grandTotalLabel}>Tổng thanh toán</Text>
                    <Text style={styles.grandTotalValue}>
                      {formatPrice(completedOrder.totalAmount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.resultActions}>
                  <TouchableOpacity
                    style={styles.resultPrimaryBtn}
                    onPress={() => handleFinish('orders')}
                  >
                    <Feather name="package" size={18} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Theo dõi đơn hàng</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.resultSecondaryBtn}
                    onPress={() => handleFinish('home')}
                  >
                    <Text style={styles.resultSecondaryBtnText}>Tiếp tục mua sách</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          ) : step === 'payment_sim' ? (
            <>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.simScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <View
                  style={[
                    styles.simCard,
                    paymentMethod === 'Ví MoMo' && styles.simCardMomo,
                  ]}
                >
                  <View
                    style={[
                      styles.simBadge,
                      paymentMethod === 'Ví MoMo' && styles.simBadgeMomo,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={paymentMethod === 'Ví MoMo' ? 'wallet' : 'bank'}
                      size={18}
                      color={paymentMethod === 'Ví MoMo' ? '#A50064' : '#2563EB'}
                    />
                    <Text
                      style={[
                        styles.simBadgeText,
                        paymentMethod === 'Ví MoMo' && { color: '#A50064' },
                      ]}
                    >
                      CỔNG THANH TOÁN MÔ PHỎNG
                    </Text>
                  </View>

                  <Text style={styles.simAmountLabel}>Số tiền cần thanh toán</Text>
                  <Text style={styles.simAmountValue}>{formatPrice(grandTotal)}</Text>

                  {/* Simulated QR Box */}
                  <View style={styles.simQrBox}>
                    <MaterialCommunityIcons
                      name="qrcode"
                      size={112}
                      color={paymentMethod === 'Ví MoMo' ? '#A50064' : '#0F172A'}
                    />
                    <Text style={styles.simQrCaption}>
                      {paymentMethod === 'Ví MoMo'
                        ? 'Quét mã bằng ứng dụng MoMo (Mô phỏng)'
                        : 'Quét mã VietQR bằng app Ngân hàng (Mô phỏng)'}
                    </Text>
                  </View>

                  {paymentMethod === 'Chuyển khoản' ? (
                    <View style={styles.simDetailsBox}>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Ngân hàng</Text>
                        <Text style={styles.simDetailValue}>Vietcombank - CN Hà Nội</Text>
                      </View>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Số tài khoản</Text>
                        <Text style={styles.simDetailValue}>1029 8888 6666</Text>
                      </View>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Chủ tài khoản</Text>
                        <Text style={styles.simDetailValue}>BOOKSTORE ONLINE</Text>
                      </View>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Nội dung CK</Text>
                        <Text style={styles.simDetailHighlight}>
                          BOOKSTORE {phone.trim()}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.simDetailsBox}>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Ví nhận</Text>
                        <Text style={styles.simDetailValue}>MoMo - BOOKSTORE</Text>
                      </View>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Số điện thoại</Text>
                        <Text style={styles.simDetailValue}>0901 234 567</Text>
                      </View>
                      <View style={styles.simDetailRow}>
                        <Text style={styles.simDetailLabel}>Lời nhắn</Text>
                        <Text style={styles.simDetailHighlight}>
                          MOMO {phone.trim()}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              </ScrollView>

              <View style={styles.footerBar}>
                <TouchableOpacity
                  style={[
                    styles.submitBtn,
                    paymentMethod === 'Ví MoMo' && styles.submitBtnMomo,
                    isLoading && styles.submitBtnDisabled,
                  ]}
                  disabled={isLoading}
                  onPress={submitOrder}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Feather name="check-circle" size={18} color="#FFFFFF" />
                      <Text style={styles.submitBtnText}>
                        Xác nhận đã thanh toán (Mô phỏng)
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={isWide ? styles.wideColumns : styles.mobileStack}>
                  {/* Left Column: Customer Info + Payment */}
                  <View style={isWide ? styles.leftCol : styles.mobileStack}>
                    {/* Section 1: Customer & Delivery Info */}
                    <View style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Feather name="map-pin" size={18} color="#2563EB" />
                        <Text style={styles.sectionTitle}>Thông tin nhận hàng</Text>
                      </View>

                      <View style={styles.formGroup}>
                        <Text style={styles.label}>Họ và tên người nhận *</Text>
                        <TextInput
                          style={styles.input}
                          value={customerName}
                          onChangeText={setCustomerName}
                          placeholder="Ví dụ: Nguyễn Văn A"
                        />
                      </View>

                      <View style={styles.formGroup}>
                        <Text style={styles.label}>Số điện thoại *</Text>
                        <TextInput
                          style={styles.input}
                          value={phone}
                          onChangeText={setPhone}
                          placeholder="Ví dụ: 0912345678"
                          keyboardType="phone-pad"
                        />
                      </View>

                      <View style={styles.formGroup}>
                        <Text style={styles.label}>Địa chỉ nhận hàng *</Text>
                        <TextInput
                          style={[styles.input, styles.multilineInput]}
                          value={address}
                          onChangeText={setAddress}
                          placeholder="Số nhà, tên đường, quận/huyện..."
                          multiline
                          numberOfLines={2}
                        />
                      </View>

                      <View style={styles.formGroup}>
                        <Text style={styles.label}>Ghi chú giao hàng</Text>
                        <TextInput
                          style={styles.input}
                          value={note}
                          onChangeText={setNote}
                          placeholder="Ghi chú đơn hàng..."
                        />
                      </View>

                      <TouchableOpacity
                        style={styles.saveInfoRow}
                        onPress={() => setSaveInfo((v) => !v)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={saveInfo ? 'checkbox' : 'square-outline'}
                          size={20}
                          color={saveInfo ? '#2563EB' : '#94A3B8'}
                        />
                        <Text style={styles.saveInfoText}>
                          Lưu thông tin nhận hàng cho lần mua sau
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Section 2: Payment Method */}
                    <View style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Feather name="credit-card" size={18} color="#2563EB" />
                        <Text style={styles.sectionTitle}>
                          Phương thức thanh toán
                        </Text>
                      </View>

                      {[
                        {
                          id: 'COD' as PaymentMethod,
                          title: 'Tiền mặt khi nhận hàng (COD)',
                          icon: 'cash',
                        },
                        {
                          id: 'Chuyển khoản' as PaymentMethod,
                          title: 'Chuyển khoản ngân hàng (Mô phỏng)',
                          icon: 'bank',
                        },
                        {
                          id: 'Ví MoMo' as PaymentMethod,
                          title: 'Ví điện tử MoMo (Mô phỏng)',
                          icon: 'wallet',
                        },
                      ].map((pm) => {
                        const isSelected = paymentMethod === pm.id;
                        return (
                          <TouchableOpacity
                            key={pm.id}
                            style={[
                              styles.paymentOption,
                              isSelected && styles.paymentOptionActive,
                            ]}
                            onPress={() => setPaymentMethod(pm.id)}
                            activeOpacity={0.7}
                          >
                            <MaterialCommunityIcons
                              name={pm.icon as any}
                              size={22}
                              color={isSelected ? '#2563EB' : '#64748B'}
                            />
                            <Text
                              style={[
                                styles.paymentTitle,
                                isSelected && styles.paymentTitleActive,
                              ]}
                            >
                              {pm.title}
                            </Text>
                            <View
                              style={[
                                styles.radioCircle,
                                isSelected && styles.radioCircleActive,
                              ]}
                            >
                              {isSelected && <View style={styles.radioInner} />}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  {/* Right Column: Order Items & Cost Summary */}
                  <View style={isWide ? styles.rightCol : styles.mobileStack}>
                    {/* Section 3: Ordered Items Review */}
                    <View style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Feather name="package" size={18} color="#2563EB" />
                        <Text style={styles.sectionTitle}>
                          Sản phẩm ({cart.length})
                        </Text>
                      </View>

                      {cart.map((item) => (
                        <View key={item.book.id} style={styles.itemRow}>
                          <Image
                            source={
                              item.book.coverImage
                                ? { uri: item.book.coverImage }
                                : require('../../../assets/BookCover.jpg')
                            }
                            style={styles.itemThumb}
                            resizeMode="cover"
                          />
                          <View style={styles.itemDetails}>
                            <Text style={styles.itemTitle} numberOfLines={1}>
                              {item.book.title}
                            </Text>
                            <Text style={styles.itemSub}>
                              {formatPrice(item.book.price)} x {item.quantity}
                            </Text>
                          </View>
                          <Text style={styles.itemPrice}>
                            {formatPrice(item.book.price * item.quantity)}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* Section 4: Cost Breakdown */}
                    <View style={styles.summaryBox}>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Tiền sách:</Text>
                        <Text style={styles.summaryValue}>
                          {formatPrice(cartTotal)}
                        </Text>
                      </View>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Phí giao hàng:</Text>
                        <Text
                          style={[
                            styles.summaryValue,
                            shippingFee === 0 && styles.freeShipping,
                          ]}
                        >
                          {shippingFee === 0 ? 'Miễn phí' : formatPrice(shippingFee)}
                        </Text>
                      </View>
                      <View style={[styles.summaryRow, styles.grandTotalRow]}>
                        <Text style={styles.grandTotalLabel}>Tổng thanh toán:</Text>
                        <Text style={styles.grandTotalValue}>
                          {formatPrice(grandTotal)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </ScrollView>

              {/* Footer Place Order Button */}
              <View style={styles.footerBar}>
                <TouchableOpacity
                  style={[styles.submitBtn, isLoading && styles.submitBtnDisabled]}
                  disabled={isLoading}
                  onPress={handlePlaceOrder}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.submitBtnText}>
                        {paymentMethod === 'COD'
                          ? `Đặt hàng ngay (${formatPrice(grandTotal)})`
                          : `Tiếp tục thanh toán (${formatPrice(grandTotal)})`}
                      </Text>
                      <Feather
                        name={paymentMethod === 'COD' ? 'check' : 'arrow-right'}
                        size={20}
                        color="#FFFFFF"
                      />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </SafeAreaView>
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
    backgroundColor: '#FFFFFF',
    width: '100%',
  },
  dialogCard: {
    maxWidth: 880,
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
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 28,
  },
  mobileStack: {
    gap: 16,
  },
  wideColumns: {
    flexDirection: 'row',
    gap: 20,
    alignItems: 'flex-start',
  },
  leftCol: {
    flex: 1.2,
    gap: 16,
  },
  rightCol: {
    flex: 1,
    gap: 16,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  formGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  multilineInput: {
    height: 64,
    textAlignVertical: 'top',
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
    gap: 12,
  },
  paymentOptionActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6',
  },
  paymentTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  paymentTitleActive: {
    color: '#2563EB',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: '#2563EB',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2563EB',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
    gap: 12,
  },
  itemThumb: {
    width: 44,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  itemDetails: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  itemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  freeShipping: {
    color: '#10B981',
    fontWeight: '700',
  },
  grandTotalRow: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 0,
  },
  grandTotalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  grandTotalValue: {
    fontSize: 19,
    fontWeight: '900',
    color: '#DC2626',
  },
  footerBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    height: 48,
    borderRadius: 12,
    gap: 8,
  },
  submitBtnDisabled: {
    backgroundColor: '#93C5FD',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  submitBtnMomo: {
    backgroundColor: '#A50064',
  },
  saveInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  saveInfoText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  simScrollContent: {
    padding: 20,
    backgroundColor: '#F8FAFC',
  },
  simCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
  },
  simCardMomo: {
    borderColor: '#FBCFE8',
  },
  simBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  simBadgeMomo: {
    backgroundColor: '#FDF2F8',
  },
  simBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2563EB',
  },
  simAmountLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  simAmountValue: {
    fontSize: 26,
    fontWeight: '900',
    color: '#DC2626',
    marginTop: 4,
    marginBottom: 16,
  },
  simQrBox: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    width: '100%',
    marginBottom: 16,
  },
  simQrCaption: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
    textAlign: 'center',
  },
  simDetailsBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  simDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  simDetailLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  simDetailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  simDetailHighlight: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2563EB',
  },
  resultScrollContent: {
    padding: 20,
    backgroundColor: '#F8FAFC',
  },
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  resultIconWrap: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  resultSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  resultInfoBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 16,
    gap: 10,
    marginBottom: 20,
  },
  resultInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  resultInfoLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  resultInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  resultOrderId: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2563EB',
  },
  resultStatusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
  },
  resultTotalRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  resultActions: {
    width: '100%',
    gap: 10,
  },
  resultPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    height: 48,
    borderRadius: 12,
    gap: 8,
  },
  resultSecondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  resultSecondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
});
