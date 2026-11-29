import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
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
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchStaffBooks } from '../../store/slices/booksSlice';
import {
  changeStaffOrderStatus,
  closeStaffOrderDetail,
} from '../../store/slices/ordersSlice';
import { fetchStaffStats } from '../../store/slices/statsSlice';
import { Order, OrderStatus } from '../../types';
import { useResponsive } from '../../utils/responsive';
import {
  formatDateTimeVi,
  formatVnd as formatPrice,
  getOrderStatusTheme,
} from '../../utils/staffFormatters';

const CANCEL_REASONS = [
  'Khách yêu cầu hủy',
  'Không liên hệ được',
  'Sai SĐT / địa chỉ',
  'Hết hàng',
];

const OrderDetailDialogInner: React.FC<{ order: Order; isWide: boolean }> = ({
  order,
  isWide,
}) => {
  const dispatch = useAppDispatch();
  const { refreshData, showToast } = useApp();

  const updatingId = useAppSelector((s) => s.staffOrders.updatingId);
  const currentRange = useAppSelector((s) => s.staffStats.range);

  const [showCancelPicker, setShowCancelPicker] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState('');

  const isUpdating = updatingId === order.id;

  const itemsSubtotal = order.items.reduce(
    (sum, i) => sum + i.price * i.quantity,
    0
  );
  const shippingFee = Math.max(0, order.totalAmount - itemsSubtotal);

  const formatDateTime = (iso?: string) => formatDateTimeVi(iso, true);

  const handleCopyText = async (text: string) => {
    if (Platform.OS === 'web' && navigator?.clipboard) {
      await navigator.clipboard.writeText(text);
      showToast('Đã sao chép');
    } else {
      showToast(text);
    }
  };

  const handleCallCustomer = () => {
    Linking.openURL(`tel:${order.phone}`).catch(() => {
      showToast(order.phone);
    });
  };

  const handleStatusTransition = async (
    nextStatus: OrderStatus,
    reason?: string
  ) => {
    const res = await dispatch(
      changeStaffOrderStatus({
        orderId: order.id,
        status: nextStatus,
        cancelReason: reason,
      })
    );

    if (changeStaffOrderStatus.fulfilled.match(res)) {
      showToast(`${order.id} → "${nextStatus}"`);
      setShowCancelPicker(false);
      dispatch(fetchStaffStats(currentRange));
      if (nextStatus === 'Đã hủy') {
        dispatch(fetchStaffBooks());
      }
      refreshData();
    } else {
      showToast((res.payload as string) || 'Lỗi cập nhật');
    }
  };

  const badge = getOrderStatusTheme(order.status);

  interface TimelineStep {
    label: string;
    done: boolean;
    at?: string;
    isCancelled?: boolean;
    note?: string;
  }

  const timelineSteps: TimelineStep[] =
    order.status === 'Đã hủy'
      ? [
          {
            label: 'Đặt hàng',
            done: true,
            at: order.createdAt,
          },
          {
            label: 'Đã hủy',
            done: true,
            isCancelled: true,
            at: order.updatedAt || order.createdAt,
            note: order.cancelReason,
          },
        ]
      : [
          {
            label: 'Chờ xác nhận',
            done: true,
            at: order.createdAt,
          },
          {
            label: 'Đang giao',
            done: order.status === 'Đang giao' || order.status === 'Hoàn thành',
            at: order.statusHistory?.find((h) => h.status === 'Đang giao')?.at,
          },
          {
            label: 'Hoàn thành',
            done: order.status === 'Hoàn thành',
            at: order.statusHistory?.find((h) => h.status === 'Hoàn thành')?.at,
          },
        ];

  return (
    <SafeAreaView style={[styles.safeArea, isWide && styles.dialogCard]}>
      {/* Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => dispatch(closeStaffOrderDetail())}
        >
          <Ionicons
            name={isWide ? 'close' : 'arrow-back'}
            size={22}
            color="#0F172A"
          />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.headerTitle}>{order.id}</Text>
          <Text style={styles.headerSub}>{formatDateTime(order.createdAt)}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: badge.bg, borderColor: badge.border },
          ]}
        >
          <Text style={[styles.statusBadgeText, { color: badge.text }]}>
            {order.status}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Timeline */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tiến trình</Text>
          <View style={styles.timelineBox}>
            {timelineSteps.map((step, index) => {
              const isLast = index === timelineSteps.length - 1;
              const dotColor = step.isCancelled
                ? '#DC2626'
                : step.done
                ? '#2563EB'
                : '#CBD5E1';

              return (
                <View key={step.label} style={styles.timelineItem}>
                  <View style={styles.timelineLeft}>
                    <View
                      style={[styles.timelineDot, { backgroundColor: dotColor }]}
                    >
                      {step.done && (
                        <Feather
                          name={step.isCancelled ? 'x' : 'check'}
                          size={11}
                          color="#FFFFFF"
                        />
                      )}
                    </View>
                    {!isLast && (
                      <View
                        style={[
                          styles.timelineLine,
                          step.done && { backgroundColor: '#93C5FD' },
                        ]}
                      />
                    )}
                  </View>

                  <View style={styles.timelineContent}>
                    <Text
                      style={[
                        styles.timelineLabel,
                        step.done && styles.timelineLabelActive,
                        step.isCancelled && { color: '#DC2626' },
                      ]}
                    >
                      {step.label}
                    </Text>
                    {step.at ? (
                      <Text style={styles.timelineTime}>
                        {formatDateTime(step.at)}
                      </Text>
                    ) : null}
                    {step.note ? (
                      <Text style={styles.cancelNoteBox}>{step.note}</Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* 2. Customer & Delivery Information (Icon + Value only, Icon-only buttons) */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
              Người nhận
            </Text>
            <View style={styles.quickContactActions}>
              <TouchableOpacity
                style={styles.iconToolBtn}
                onPress={handleCallCustomer}
              >
                <Feather name="phone-call" size={15} color="#059669" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconToolBtn}
                onPress={() =>
                  handleCopyText(
                    `${order.customerName} - ${order.phone} - ${order.address}`
                  )
                }
              >
                <Feather name="copy" size={15} color="#2563EB" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoRow}>
              <Feather name="user" size={15} color="#64748B" />
              <Text style={styles.infoValBold}>{order.customerName}</Text>
            </View>

            <View style={styles.infoRow}>
              <Feather name="phone" size={15} color="#64748B" />
              <Text style={styles.infoValBold}>{order.phone}</Text>
            </View>

            <View style={styles.infoRow}>
              <Feather name="map-pin" size={15} color="#64748B" />
              <Text style={styles.infoVal}>{order.address}</Text>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="card-outline" size={15} color="#64748B" />
              <Text style={styles.infoValBold}>{order.paymentMethod}</Text>
            </View>

            {order.note ? (
              <View style={styles.noteBanner}>
                <Feather name="message-square" size={14} color="#D97706" />
                <Text style={styles.noteBannerText}>{order.note}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* 3. Items & Pricing */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Sản phẩm ({order.items.length})
          </Text>

          <View style={styles.itemsList}>
            {order.items.map((prod, idx) => (
              <View
                key={`${prod.bookId}-${idx}`}
                style={[styles.itemRow, idx > 0 && styles.itemDivider]}
              >
                <Image
                  source={
                    prod.coverImage
                      ? { uri: prod.coverImage }
                      : require('../../../assets/BookCover.jpg')
                  }
                  style={styles.itemThumb}
                  resizeMode="cover"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {prod.title}
                  </Text>
                  <Text style={styles.itemAuthor}>{prod.author}</Text>
                  <Text style={styles.itemUnit}>
                    {formatPrice(prod.price)} × {prod.quantity}
                  </Text>
                </View>
                <Text style={styles.itemTotal}>
                  {formatPrice(prod.price * prod.quantity)}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.costSummary}>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Tạm tính</Text>
              <Text style={styles.costVal}>{formatPrice(itemsSubtotal)}</Text>
            </View>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Phí ship</Text>
              <Text
                style={[
                  styles.costVal,
                  shippingFee === 0 && { color: '#059669' },
                ]}
              >
                {shippingFee === 0 ? '0 đ' : formatPrice(shippingFee)}
              </Text>
            </View>
            <View style={[styles.costRow, styles.grandTotalRow]}>
              <Text style={styles.grandLabel}>Tổng</Text>
              <Text style={styles.grandVal}>
                {formatPrice(order.totalAmount)}
              </Text>
            </View>
          </View>
        </View>

        {/* 4. Cancel Reason Selector */}
        {showCancelPicker &&
          (order.status === 'Chờ xác nhận' ||
            order.status === 'Đang xử lý') && (
            <View style={[styles.section, styles.cancelSection]}>
              <Text style={styles.cancelSectionTitle}>Lý do hủy</Text>

              {CANCEL_REASONS.map((reason) => {
                const active =
                  selectedReason === reason && !customReason.trim();
                return (
                  <TouchableOpacity
                    key={reason}
                    style={[
                      styles.reasonOption,
                      active && styles.reasonOptionActive,
                    ]}
                    onPress={() => {
                      setSelectedReason(reason);
                      setCustomReason('');
                    }}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        active && styles.radioOuterActive,
                      ]}
                    >
                      {active && <View style={styles.radioInner} />}
                    </View>
                    <Text style={styles.reasonText}>{reason}</Text>
                  </TouchableOpacity>
                );
              })}

              <TextInput
                style={styles.customReasonInput}
                value={customReason}
                onChangeText={setCustomReason}
                placeholder="Lý do khác..."
                placeholderTextColor="#94A3B8"
              />

              <View style={styles.cancelConfirmRow}>
                <TouchableOpacity
                  style={styles.backFromCancelBtn}
                  onPress={() => setShowCancelPicker(false)}
                >
                  <Text style={styles.backFromCancelText}>Đóng</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmCancelOrderBtn}
                  disabled={isUpdating}
                  onPress={() =>
                    handleStatusTransition(
                      'Đã hủy',
                      customReason.trim() || selectedReason
                    )
                  }
                >
                  {isUpdating ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.confirmCancelOrderText}>Xác nhận hủy</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
      </ScrollView>

      {/* Bottom Action Bar (Text-only primary buttons) */}
      {(order.status === 'Chờ xác nhận' ||
        order.status === 'Đang xử lý' ||
        order.status === 'Đang giao') &&
        !showCancelPicker && (
          <View style={styles.footerBar}>
            {(order.status === 'Chờ xác nhận' ||
              order.status === 'Đang xử lý') && (
              <>
                <TouchableOpacity
                  style={styles.rejectBtn}
                  disabled={isUpdating}
                  onPress={() => setShowCancelPicker(true)}
                >
                  <Text style={styles.rejectBtnText}>Hủy đơn</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.primaryActionBtn}
                  disabled={isUpdating}
                  onPress={() => handleStatusTransition('Đang giao')}
                >
                  {isUpdating ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryActionText}>Giao hàng</Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            {order.status === 'Đang giao' && (
              <TouchableOpacity
                style={[
                  styles.primaryActionBtn,
                  { backgroundColor: '#059669' },
                ]}
                disabled={isUpdating}
                onPress={() => handleStatusTransition('Hoàn thành')}
              >
                {isUpdating ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryActionText}>Hoàn tất</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
    </SafeAreaView>
  );
};

export const StaffOrderDetailModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isWide } = useResponsive();
  const order = useAppSelector((s) => s.staffOrders.selectedOrder);

  if (!order) return null;

  return (
    <Modal
      visible={!!order}
      animationType={isWide ? 'fade' : 'slide'}
      transparent={isWide}
      onRequestClose={() => dispatch(closeStaffOrderDetail())}
    >
      <View style={[styles.backdrop, isWide && styles.backdropWide]}>
        {isWide && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => dispatch(closeStaffOrderDetail())}
          />
        )}
        <OrderDetailDialogInner key={order.id} order={order} isWide={isWide} />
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
    backgroundColor: '#F8FAFC',
  },
  dialogCard: {
    maxWidth: 660,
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
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  timelineBox: {
    marginTop: 4,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineLeft: {
    alignItems: 'center',
    width: 22,
  },
  timelineDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    minHeight: 24,
    backgroundColor: '#E2E8F0',
    marginVertical: 3,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 14,
  },
  timelineLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  timelineLabelActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  timelineTime: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  cancelNoteBox: {
    marginTop: 6,
    fontSize: 12,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  quickContactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconToolBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoGrid: {
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoValBold: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  infoVal: {
    flex: 1,
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  noteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  noteBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#B45309',
    fontWeight: '600',
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
  },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  itemThumb: {
    width: 46,
    height: 64,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemAuthor: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  itemUnit: {
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  costSummary: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 6,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  costLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  costVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  grandTotalRow: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  grandLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  grandVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#DC2626',
  },
  cancelSection: {
    borderColor: '#FECACA',
    backgroundColor: '#FFFBFB',
  },
  cancelSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B91C1C',
    marginBottom: 10,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reasonOptionActive: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: '#DC2626',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#DC2626',
  },
  reasonText: {
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '600',
  },
  customReasonInput: {
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
  },
  cancelConfirmRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  backFromCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backFromCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  confirmCancelOrderBtn: {
    flex: 1.6,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelOrderText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  rejectBtn: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  primaryActionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
