import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  changeStaffOrderStatus,
  fetchStaffOrders,
  openStaffOrderDetail,
  setStaffOrderSearch,
  setStaffOrderStatusFilter,
} from '../../store/slices/ordersSlice';
import { fetchStaffStats } from '../../store/slices/statsSlice';
import { Order, OrderStatus } from '../../types';
import {
  confirmDialog,
  MAX_CONTENT_WIDTH,
  useResponsive,
} from '../../utils/responsive';
import {
  formatDateTimeVi,
  formatVnd,
  getOrderStatusTheme,
} from '../../utils/staffFormatters';

const STATUS_TABS = [
  'Tất cả',
  'Chờ xác nhận',
  'Đang giao',
  'Hoàn thành',
  'Đã hủy',
];

export const StaffOrdersScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { refreshData, showToast } = useApp();
  const { isDesktop, horizontalPadding, contentWidth } = useResponsive();

  const {
    items: orders,
    loading,
    updatingId,
    statusFilter,
    searchQuery,
  } = useAppSelector((s) => s.staffOrders);
  const currentRange = useAppSelector((s) => s.staffStats.range);

  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    dispatch(fetchStaffOrders());
  }, [dispatch]);

  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const numColumns = isDesktop ? 2 : 1;
  const cardGap = 16;
  const cardWidth =
    numColumns === 2
      ? (contentWidth - horizontalPadding * 2 - cardGap) / 2
      : undefined;

  const filteredOrders = useMemo(() => {
    let list = [...orders];

    if (statusFilter !== 'Tất cả') {
      list = list.filter((o) => o.status === statusFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.phone.toLowerCase().includes(q)
      );
    }

    return list;
  }, [orders, statusFilter, searchQuery]);

  const isOverduePending = (order: Order) => {
    if (order.status !== 'Chờ xác nhận') return false;
    const elapsedMs = nowTs - new Date(order.createdAt).getTime();
    return elapsedMs > 2 * 60 * 60 * 1000;
  };

  const handleUpdateStatus = (order: Order, newStatus: OrderStatus) => {
    if (newStatus === 'Đã hủy') {
      dispatch(openStaffOrderDetail(order));
      return;
    }

    confirmDialog(
      'Cập nhật đơn',
      `Chuyển ${order.id} sang "${newStatus}"?`,
      async () => {
        const res = await dispatch(
          changeStaffOrderStatus({ orderId: order.id, status: newStatus })
        );
        if (changeStaffOrderStatus.fulfilled.match(res)) {
          showToast(`${order.id} → "${newStatus}"`);
          dispatch(fetchStaffStats(currentRange));
          refreshData();
        } else {
          showToast((res.payload as string) || 'Lỗi cập nhật');
        }
      },
      'Xác nhận'
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header, Search Bar & Status Filter Tabs */}
      <View style={styles.topSection}>
        <View
          style={[
            styles.centeredBlock,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Đơn hàng</Text>
          </View>

          <View style={styles.searchBar}>
            <Feather name="search" size={16} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              placeholder="Mã đơn, tên khách, SĐT..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={(t) => dispatch(setStaffOrderSearch(t))}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => dispatch(setStaffOrderSearch(''))}
                hitSlop={6}
              >
                <Ionicons name="close-circle" size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            horizontal
            data={STATUS_TABS}
            keyExtractor={(item) => item}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterList}
            renderItem={({ item }) => {
              const isActive = statusFilter === item;
              const count =
                item === 'Tất cả'
                  ? orders.length
                  : orders.filter((o) => o.status === item).length;

              return (
                <TouchableOpacity
                  style={[
                    styles.filterTab,
                    isActive && styles.filterTabActive,
                  ]}
                  onPress={() => dispatch(setStaffOrderStatusFilter(item))}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      isActive && styles.filterTabTextActive,
                    ]}
                  >
                    {item} ({count})
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : filteredOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Feather name="clipboard" size={44} color="#CBD5E1" />
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          key={`staff-orders-${numColumns}`}
          columnWrapperStyle={
            numColumns > 1
              ? {
                  gap: cardGap,
                  paddingHorizontal: horizontalPadding,
                  maxWidth: MAX_CONTENT_WIDTH,
                  width: '100%',
                  alignSelf: 'center',
                }
              : undefined
          }
          contentContainerStyle={[
            styles.listContent,
            numColumns === 1 && { paddingHorizontal: horizontalPadding },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => dispatch(fetchStaffOrders())}
              colors={['#2563EB']}
            />
          }
          renderItem={({ item }) => {
            const stStyle = getOrderStatusTheme(item.status);
            const overdue = isOverduePending(item);
            const isRowUpdating = updatingId === item.id;

            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => dispatch(openStaffOrderDetail(item))}
                style={[
                  styles.card,
                  cardWidth ? { width: cardWidth } : undefined,
                  overdue && styles.cardOverdue,
                ]}
              >
                <View>
                  <View style={styles.cardHeader}>
                    <View>
                      <View style={styles.idRow}>
                        <Text style={styles.orderId}>{item.id}</Text>
                        {overdue && (
                          <View style={styles.overdueBadge}>
                            <Text style={styles.overdueText}>&gt;2h</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.orderDate}>
                        {formatDateTimeVi(item.createdAt, false)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: stStyle.bg,
                          borderColor: stStyle.border,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.statusPillText, { color: stStyle.text }]}
                      >
                        {item.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.customerBox}>
                    <View style={styles.customerRow}>
                      <Feather name="user" size={13} color="#2563EB" />
                      <Text style={styles.customerName}>
                        {item.customerName}
                      </Text>
                      <Text style={styles.customerPhone}>• {item.phone}</Text>
                    </View>

                    <View style={styles.customerRow}>
                      <Feather name="map-pin" size={13} color="#64748B" />
                      <Text style={styles.customerAddress} numberOfLines={1}>
                        {item.address}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.itemsBox}>
                    {item.items.slice(0, 2).map((prod, idx) => (
                      <View key={idx} style={styles.itemRow}>
                        <Image
                          source={
                            prod.coverImage
                              ? { uri: prod.coverImage }
                              : require('../../../assets/BookCover.jpg')
                          }
                          style={styles.itemThumb}
                          resizeMode="cover"
                        />
                        <View style={styles.itemInfo}>
                          <Text style={styles.itemTitle} numberOfLines={1}>
                            {prod.title}
                          </Text>
                          <Text style={styles.itemQty}>×{prod.quantity}</Text>
                        </View>
                        <Text style={styles.itemPrice}>
                          {formatVnd(prod.price * prod.quantity)}
                        </Text>
                      </View>
                    ))}
                    {item.items.length > 2 && (
                      <Text style={styles.moreItemsHint}>
                        +{item.items.length - 2} sản phẩm
                      </Text>
                    )}
                  </View>
                </View>

                {/* Total and Text-only Action Buttons */}
                <View style={styles.cardFooter}>
                  <View>
                    <Text style={styles.totalLabel}>{item.paymentMethod}</Text>
                    <Text style={styles.totalValue}>
                      {formatVnd(item.totalAmount)}
                    </Text>
                  </View>

                  <View style={styles.actionButtonGroup}>
                    {(item.status === 'Chờ xác nhận' ||
                      item.status === 'Đang xử lý') && (
                      <>
                        <TouchableOpacity
                          style={styles.actionApprove}
                          disabled={isRowUpdating}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleUpdateStatus(item, 'Đang giao');
                          }}
                        >
                          <Text style={styles.actionApproveText}>Giao</Text>
                        </TouchableOpacity>

                        {item.status === 'Chờ xác nhận' && (
                          <TouchableOpacity
                            style={styles.actionReject}
                            disabled={isRowUpdating}
                            onPress={(e) => {
                              e.stopPropagation?.();
                              handleUpdateStatus(item, 'Đã hủy');
                            }}
                          >
                            <Text style={styles.actionRejectText}>Hủy</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}

                    {item.status === 'Đang giao' && (
                      <TouchableOpacity
                        style={styles.actionComplete}
                        disabled={isRowUpdating}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          handleUpdateStatus(item, 'Hoàn thành');
                        }}
                      >
                        <Text style={styles.actionCompleteText}>Hoàn tất</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topSection: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 12,
  },
  centeredBlock: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    gap: 10,
  },
  headerRow: {
    paddingTop: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  filterList: {
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterTabActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  listContent: {
    paddingTop: 16,
    gap: 16,
    paddingBottom: 100,
    maxWidth: MAX_CONTENT_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    justifyContent: 'space-between',
  },
  cardOverdue: {
    borderColor: '#FDBA74',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderId: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  overdueBadge: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  overdueText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#C2410C',
  },
  orderDate: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  customerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    gap: 5,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customerName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  customerPhone: {
    fontSize: 12,
    color: '#64748B',
  },
  customerAddress: {
    fontSize: 12,
    color: '#475569',
    flex: 1,
  },
  itemsBox: {
    marginTop: 10,
    gap: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemThumb: {
    width: 34,
    height: 46,
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  itemQty: {
    fontSize: 11,
    color: '#64748B',
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  moreItemsHint: {
    fontSize: 11,
    color: '#2563EB',
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  totalLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#DC2626',
  },
  actionButtonGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionApprove: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionApproveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  actionReject: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  actionRejectText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  actionComplete: {
    backgroundColor: '#059669',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionCompleteText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
});
