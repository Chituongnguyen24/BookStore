import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  fetchStaffBooks,
  openRestockModal,
  setStaffStockFilter,
} from '../../store/slices/booksSlice';
import {
  changeStaffOrderStatus,
  fetchStaffOrders,
  openStaffOrderDetail,
  setStaffOrderStatusFilter,
} from '../../store/slices/ordersSlice';
import {
  fetchDashboardAiInsight,
  fetchStaffStats,
  openInventoryLogsModal,
  setReportRange,
} from '../../store/slices/statsSlice';
import { ReportRange } from '../../types';
import {
  confirmDialog,
  MAX_CONTENT_WIDTH,
  useResponsive,
} from '../../utils/responsive';
import { formatCompactVnd, formatVnd } from '../../utils/staffFormatters';

const RANGE_OPTIONS: { key: ReportRange; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: '7d', label: '7 ngày' },
  { key: '30d', label: '30 ngày' },
  { key: 'all', label: 'Tất cả' },
];

export const StaffDashboardScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { setStaffTab, refreshData, showToast } = useApp();
  const { isDesktop, horizontalPadding } = useResponsive();

  const range = useAppSelector((s) => s.staffStats.range);
  const stats = useAppSelector((s) => s.staffStats.stats);
  const statsLoading = useAppSelector((s) => s.staffStats.loading);
  const aiInsight = useAppSelector((s) => s.staffStats.aiInsight);
  const aiLoading = useAppSelector((s) => s.staffStats.aiLoading);
  const aiError = useAppSelector((s) => s.staffStats.aiError);
  const books = useAppSelector((s) => s.staffBooks.items);
  const orders = useAppSelector((s) => s.staffOrders.items);

  const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);

  const [chartAnim] = useState(() => new Animated.Value(0));
  const [fadeAnim] = useState(() => new Animated.Value(0));

  const loadAll = useCallback(() => {
    dispatch(fetchStaffStats(range));
    dispatch(fetchStaffBooks());
    dispatch(fetchStaffOrders());
  }, [dispatch, range]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    chartAnim.setValue(0);
    fadeAnim.setValue(0.35);
    Animated.parallel([
      Animated.timing(chartAnim, {
        toValue: 1,
        duration: 650,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [stats, chartAnim, fadeAnim]);

  const pendingOrders = orders.filter((o) => o.status === 'Chờ xác nhận');
  const lowStockBooks = [...books]
    .filter((b) => b.stock <= 5)
    .sort((a, b) => a.stock - b.stock);

  const revenue = stats?.revenue ?? 0;
  const completionRate = stats?.completionRate ?? 100;
  const dailyPoints = stats?.dailyRevenue ?? [];
  const topBooks = stats?.topBooks ?? [];

  const maxDailyRevenue = Math.max(1, ...dailyPoints.map((pt) => pt.revenue));

  const handleRangeChange = (nextRange: ReportRange) => {
    setSelectedBarIdx(null);
    dispatch(setReportRange(nextRange));
  };

  const handleGoPendingOrders = () => {
    dispatch(setStaffOrderStatusFilter('Chờ xác nhận'));
    setStaffTab('orders');
  };

  const handleGoLowStockBooks = () => {
    dispatch(setStaffStockFilter('low_stock'));
    setStaffTab('books');
  };

  const handleQuickApprove = (orderId: string) => {
    confirmDialog(
      'Duyệt đơn',
      `Chuyển ${orderId} sang "Đang giao"?`,
      async () => {
        const res = await dispatch(
          changeStaffOrderStatus({ orderId, status: 'Đang giao' })
        );
        if (changeStaffOrderStatus.fulfilled.match(res)) {
          showToast(`Đã duyệt ${orderId}`);
          dispatch(fetchStaffStats(range));
          refreshData();
        } else {
          showToast((res.payload as string) || 'Lỗi khi duyệt đơn');
        }
      }
    );
  };

  const kpiCards = [
    {
      label: 'Doanh thu',
      value: formatVnd(revenue),
      icon: 'dollar-sign',
      color: '#059669',
      bg: '#ECFDF5',
      onPress: undefined,
    },
    {
      label: 'Chờ xác nhận',
      value: String(pendingOrders.length),
      icon: 'clock',
      color: '#D97706',
      bg: '#FEF3C7',
      onPress: handleGoPendingOrders,
    },
    {
      label: 'Hoàn thành',
      value: `${completionRate}%`,
      icon: 'trending-up',
      color: '#2563EB',
      bg: '#EFF6FF',
      onPress: () => setStaffTab('orders'),
    },
    {
      label: 'Sắp hết hàng',
      value: String(lowStockBooks.length),
      icon: 'alert-triangle',
      color: '#DC2626',
      bg: '#FEF2F2',
      onPress: handleGoLowStockBooks,
    },
  ];

  const activeBarPoint =
    selectedBarIdx !== null && dailyPoints[selectedBarIdx]
      ? dailyPoints[selectedBarIdx]
      : null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: horizontalPadding },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={statsLoading}
          onRefresh={loadAll}
          colors={['#2563EB']}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <Animated.View style={[styles.wrapper, { opacity: fadeAnim }]}>
        {/* Top Title + Date Range Filter */}
        <View style={styles.topHeaderRow}>
          <Text style={styles.pageTitle}>Tổng quan</Text>

          <View style={styles.rangeFilterGroup}>
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.rangeChip, active && styles.rangeChipActive]}
                  onPress={() => handleRangeChange(opt.key)}
                >
                  <Text
                    style={[
                      styles.rangeChipText,
                      active && styles.rangeChipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 1. 4 KPI Cards */}
        <View style={styles.statsGrid}>
          {kpiCards.map((s) => (
            <TouchableOpacity
              key={s.label}
              style={[
                styles.statCard,
                { width: isDesktop ? '23.8%' : '48.5%' },
              ]}
              onPress={s.onPress}
              disabled={!s.onPress}
              activeOpacity={0.75}
            >
              <View style={styles.statTopRow}>
                <View style={[styles.statIcon, { backgroundColor: s.bg }]}>
                  <Feather name={s.icon as any} size={18} color={s.color} />
                </View>
                {s.onPress && (
                  <Feather name="arrow-up-right" size={15} color="#94A3B8" />
                )}
              </View>
              <Text style={styles.statValue} numberOfLines={1}>
                {s.value}
              </Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 1.5. Embedded AI Card (Icon-only trigger, zero filler text) */}
        <View style={styles.aiPanel}>
          <View style={styles.aiHeaderRow}>
            <Text style={styles.aiTitle}>Phân tích AI</Text>

            <TouchableOpacity
              style={[
                styles.aiIconTriggerBtn,
                aiLoading && styles.aiTriggerBtnDisabled,
              ]}
              disabled={aiLoading}
              onPress={() => dispatch(fetchDashboardAiInsight(range))}
            >
              {aiLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="sparkles" size={16} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>

          {aiError ? (
            <View style={styles.aiErrorBox}>
              <Feather name="alert-circle" size={14} color="#DC2626" />
              <Text style={styles.aiErrorText}>{aiError}</Text>
            </View>
          ) : null}

          {aiInsight ? (
            <View style={isDesktop ? styles.aiGridWide : styles.aiGridStack}>
              <View style={styles.aiInsightItem}>
                <Text style={styles.aiInsightLabel}>Doanh thu</Text>
                <Text style={styles.aiInsightBody}>{aiInsight.summary}</Text>
              </View>

              <View style={styles.aiInsightItem}>
                <Text style={styles.aiInsightLabel}>Ưu tiên</Text>
                <Text style={styles.aiInsightBody}>
                  {aiInsight.priorityAction}
                </Text>
              </View>

              <View style={styles.aiInsightItem}>
                <Text style={styles.aiInsightLabel}>Nhập kho</Text>
                <Text style={styles.aiInsightBody}>
                  {aiInsight.restockAdvice}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* 2. Analytics Row: 7-Day Revenue Bar Chart + Top 5 Best Sellers */}
        <View style={isDesktop ? styles.twoCols : styles.oneCol}>
          {/* 7-Day Revenue Bar Chart */}
          <View style={[styles.panel, isDesktop && { flex: 1.3 }]}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Doanh thu 7 ngày</Text>
              {activeBarPoint ? (
                <Text style={styles.activeBarInfo}>
                  {activeBarPoint.label}: {formatVnd(activeBarPoint.revenue)} (
                  {activeBarPoint.ordersCount})
                </Text>
              ) : null}
            </View>

            <View style={styles.chartArea}>
              {dailyPoints.map((pt, idx) => {
                const ratio =
                  pt.revenue > 0
                    ? Math.max(0.08, pt.revenue / maxDailyRevenue)
                    : 0.03;
                const barMaxPx = 132;
                const animatedHeight = chartAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [4, Math.round(ratio * barMaxPx)],
                });
                const isSelected = selectedBarIdx === idx;
                const isToday = idx === dailyPoints.length - 1;

                return (
                  <TouchableOpacity
                    key={pt.date}
                    style={styles.barCol}
                    activeOpacity={0.75}
                    onPress={() =>
                      setSelectedBarIdx(isSelected ? null : idx)
                    }
                  >
                    <Text style={styles.barValueTop} numberOfLines={1}>
                      {pt.revenue > 0 ? formatCompactVnd(pt.revenue) : '-'}
                    </Text>

                    <View style={styles.barTrack}>
                      <Animated.View
                        style={[
                          styles.barFill,
                          {
                            height: animatedHeight,
                            backgroundColor: isSelected
                              ? '#1D4ED8'
                              : pt.revenue > 0
                              ? '#3B82F6'
                              : '#E2E8F0',
                          },
                        ]}
                      />
                    </View>

                    <Text
                      style={[
                        styles.barDateLabel,
                        (isSelected || isToday) && styles.barDateLabelActive,
                      ]}
                    >
                      {pt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Top 5 Best-Selling Books */}
          <View style={[styles.panel, isDesktop && { flex: 1 }]}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Bán chạy</Text>
            </View>

            {topBooks.length === 0 ? (
              <Text style={styles.empty}>Chưa có dữ liệu</Text>
            ) : (
              topBooks.map((b, idx) => (
                <View
                  key={`${b.bookId}-${idx}`}
                  style={[styles.row, idx > 0 && styles.rowBorder]}
                >
                  <View
                    style={[
                      styles.rankCircle,
                      idx === 0 && { backgroundColor: '#FEF3C7' },
                      idx === 1 && { backgroundColor: '#E2E8F0' },
                      idx === 2 && { backgroundColor: '#FFEDD5' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.rankText,
                        idx === 0 && { color: '#B45309' },
                        idx === 2 && { color: '#C2410C' },
                      ]}
                    >
                      #{idx + 1}
                    </Text>
                  </View>

                  {b.coverImage ? (
                    <Image
                      source={{ uri: b.coverImage }}
                      style={styles.topBookThumb}
                      resizeMode="cover"
                    />
                  ) : null}

                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {b.title}
                    </Text>
                    <Text style={styles.rowSub}>
                      {b.soldQty} cuốn · {formatVnd(b.revenue)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>

        {/* 3. Operational Action Panels: Pending Orders & Low Stock Books */}
        <View style={isDesktop ? styles.twoCols : styles.oneCol}>
          {/* Đơn chờ xác nhận */}
          <View style={[styles.panel, isDesktop && { flex: 1 }]}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>
                Đơn chờ ({pendingOrders.length})
              </Text>
              <TouchableOpacity
                style={styles.headerIconLink}
                onPress={handleGoPendingOrders}
              >
                <Feather name="arrow-right" size={17} color="#2563EB" />
              </TouchableOpacity>
            </View>

            {pendingOrders.length === 0 ? (
              <Text style={styles.empty}>Trống</Text>
            ) : (
              pendingOrders.slice(0, 5).map((order, idx) => (
                <TouchableOpacity
                  key={order.id}
                  style={[styles.row, idx > 0 && styles.rowBorder]}
                  onPress={() => dispatch(openStaffOrderDetail(order))}
                  activeOpacity={0.75}
                >
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {order.customerName} ({order.id})
                    </Text>
                    <Text style={styles.rowSub}>
                      {order.items.length} món · {formatVnd(order.totalAmount)}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.btnPrimary}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handleQuickApprove(order.id);
                    }}
                  >
                    <Text style={styles.btnPrimaryText}>Duyệt</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Sách sắp hết hàng + Icon-only Nhập nhanh */}
          <View style={[styles.panel, isDesktop && { flex: 1 }]}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>
                Sắp hết ({lowStockBooks.length})
              </Text>
              <View style={styles.panelHeaderActions}>
                <TouchableOpacity
                  style={styles.headerIconLink}
                  onPress={() => dispatch(openInventoryLogsModal())}
                >
                  <Feather name="clock" size={16} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.headerIconLink}
                  onPress={handleGoLowStockBooks}
                >
                  <Feather name="arrow-right" size={17} color="#2563EB" />
                </TouchableOpacity>
              </View>
            </View>

            {lowStockBooks.length === 0 ? (
              <Text style={styles.empty}>Đủ hàng</Text>
            ) : (
              lowStockBooks.slice(0, 5).map((book, idx) => (
                <View
                  key={book.id}
                  style={[styles.row, idx > 0 && styles.rowBorder]}
                >
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {book.title}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {book.author}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.stockPill,
                      book.stock <= 0 && styles.stockPillOut,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stockPillText,
                        book.stock <= 0 && styles.stockPillTextOut,
                      ]}
                    >
                      {book.stock}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.restockIconBtn}
                    onPress={() => dispatch(openRestockModal(book))}
                  >
                    <Feather name="plus" size={16} color="#059669" />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    paddingTop: 20,
    paddingBottom: 100,
  },
  wrapper: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    gap: 16,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  rangeFilterGroup: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  rangeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  rangeChipActive: {
    backgroundColor: '#FFFFFF',
  },
  rangeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  rangeChipTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  twoCols: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'flex-start',
  },
  oneCol: {
    gap: 16,
  },
  panel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  panelHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconLink: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  activeBarInfo: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 6,
    height: 200,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barValueTop: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  barTrack: {
    width: '100%',
    maxWidth: 34,
    height: 132,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barDateLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
    fontWeight: '500',
  },
  barDateLabelActive: {
    color: '#2563EB',
    fontWeight: '800',
  },
  rankCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  topBookThumb: {
    width: 34,
    height: 46,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
  },
  empty: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  rowMain: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  rowSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  btnPrimary: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stockPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    minWidth: 32,
    alignItems: 'center',
  },
  stockPillOut: {
    backgroundColor: '#FEF2F2',
  },
  stockPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  stockPillTextOut: {
    color: '#DC2626',
  },
  restockIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiPanel: {
    backgroundColor: '#FAF5FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E9D5FF',
    padding: 14,
    gap: 10,
  },
  aiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4C1D95',
  },
  aiIconTriggerBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTriggerBtnDisabled: {
    backgroundColor: '#A78BFA',
  },
  aiErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 10,
    borderRadius: 8,
  },
  aiErrorText: {
    flex: 1,
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
  },
  aiGridWide: {
    flexDirection: 'row',
    gap: 12,
  },
  aiGridStack: {
    gap: 8,
  },
  aiInsightItem: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3E8FF',
    gap: 4,
  },
  aiInsightLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5B21B6',
  },
  aiInsightBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
});
