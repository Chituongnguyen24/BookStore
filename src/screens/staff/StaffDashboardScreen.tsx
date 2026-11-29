import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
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

const BLUE_BAR_PALETTE = [
  '#BFDBFE',
  '#93C5FD',
  '#60A5FA',
  '#3B82F6',
  '#1D4ED8',
];

export const StaffDashboardScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { setStaffTab, refreshData, showToast } = useApp();
  const { isDesktop, horizontalPadding } = useResponsive();

  const range = useAppSelector((s) => s.staffStats.range);
  const stats = useAppSelector((s) => s.staffStats.stats);
  const statsLoading = useAppSelector((s) => s.staffStats.loading);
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
    fadeAnim.setValue(0.4);
    Animated.parallel([
      Animated.timing(chartAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 380,
        useNativeDriver: true,
      }),
    ]).start();
  }, [stats, chartAnim, fadeAnim]);

  const pendingOrders = orders.filter((o) => o.status === 'Chờ xác nhận');
  const lowStockBooks = [...books]
    .filter((b) => b.stock <= 5)
    .sort((a, b) => a.stock - b.stock);

  const revenue = stats?.revenue ?? 0;
  const avgOrderValue = stats?.avgOrderValue ?? 0;
  const completionRate = stats?.completionRate ?? 100;
  const cancelRate = stats?.cancelRate ?? 0;
  const completedCount = stats?.completedCount ?? 0;
  const cancelledCount = stats?.cancelledCount ?? 0;
  const shippingCount = stats?.shippingCount ?? 0;
  const outOfStockCount = stats?.outOfStockCount ?? 0;
  const totalBooksCount = stats?.totalBooksCount ?? books.length;
  const totalStockUnits = stats?.totalStockUnits ?? 0;
  const dailyPoints = useMemo(() => stats?.dailyRevenue ?? [], [stats]);
  const topBooks = useMemo(() => stats?.topBooks ?? [], [stats]);

  const totalSoldUnits = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'Hoàn thành')
        .reduce(
          (sum, o) =>
            sum + o.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0),
          0
        ),
    [orders]
  );

  const cumulativePoints = useMemo(() => {
    return dailyPoints.reduce<
      ((typeof dailyPoints)[number] & { cumulative: number })[]
    >((acc, pt) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
      acc.push({ ...pt, cumulative: prev + pt.revenue });
      return acc;
    }, []);
  }, [dailyPoints]);

  const categoryRevenueList = useMemo(() => {
    const bookCatMap = new Map<string, string>();
    books.forEach((b) => bookCatMap.set(b.id, b.category));

    const catMap = new Map<string, number>();
    orders
      .filter((o) => o.status === 'Hoàn thành')
      .forEach((ord) => {
        ord.items.forEach((it) => {
          const cat = bookCatMap.get(it.bookId) || 'Khác';
          catMap.set(cat, (catMap.get(cat) || 0) + it.price * it.quantity);
        });
      });

    return Array.from(catMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [books, orders]);

  const maxDailyRevenue = Math.max(1, ...dailyPoints.map((pt) => pt.revenue));
  const maxCumulativeRevenue = Math.max(
    1,
    ...cumulativePoints.map((pt) => pt.cumulative)
  );
  const maxCategoryRevenue = Math.max(
    1,
    ...categoryRevenueList.map((c) => c.amount)
  );
  const maxTopBookRev = Math.max(1, ...topBooks.map((b) => b.revenue));

  const totalOrderSegments = Math.max(
    1,
    completedCount + shippingCount + pendingOrders.length + cancelledCount
  );
  const completedPct = Math.round((completedCount / totalOrderSegments) * 100);
  const activePct = Math.round(
    ((shippingCount + pendingOrders.length) / totalOrderSegments) * 100
  );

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

  const activeBarPoint =
    selectedBarIdx !== null && dailyPoints[selectedBarIdx]
      ? dailyPoints[selectedBarIdx]
      : null;

  const kpiCards = [
    {
      label: 'DOANH THU',
      value: formatVnd(revenue),
      leftIcon: 'cash-outline' as const,
      leftText: formatCompactVnd(avgOrderValue),
      leftColor: '#2563EB',
      rightIcon: 'checkmark-circle-outline' as const,
      rightText: `${completedCount} đơn`,
      rightColor: '#1D4ED8',
      onPress: undefined,
    },
    {
      label: 'SỐ LƯỢNG BÁN',
      value: `${totalSoldUnits} cuốn`,
      leftIcon: 'trending-up-outline' as const,
      leftText: `${completionRate}%`,
      leftColor: '#2563EB',
      rightIcon: 'calendar-outline' as const,
      rightText: `${orders.length} đơn`,
      rightColor: '#475569',
      onPress: () => setStaffTab('orders'),
    },
    {
      label: 'CHỜ XÁC NHẬN',
      value: String(pendingOrders.length),
      leftIcon: 'time-outline' as const,
      leftText: `${shippingCount} giao`,
      leftColor: '#D97706',
      rightIcon: 'rocket-outline' as const,
      rightText: 'Xử lý',
      rightColor: '#1D4ED8',
      onPress: handleGoPendingOrders,
    },
    {
      label: 'SẮP HẾT HÀNG',
      value: String(lowStockBooks.length),
      leftIcon: 'alert-circle-outline' as const,
      leftText: `${outOfStockCount} hết`,
      leftColor: '#DC2626',
      rightIcon: 'cube-outline' as const,
      rightText: `${totalStockUnits} tồn`,
      rightColor: '#2563EB',
      onPress: handleGoLowStockBooks,
    },
  ];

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
        <View style={isDesktop ? styles.biMasterRow : styles.biMasterCol}>
          {/* LEFT MAIN BI COLUMN (~70%) */}
          <View style={isDesktop ? styles.biLeftCol : styles.fullWidth}>
            {/* Top Bar: Title + Range Dropdown-style Pills */}
            <View style={styles.topHeaderRow}>
              <Text style={styles.pageTitle}>CHỈ TIÊU KINH DOANH</Text>

              <View style={styles.rangeFilterGroup}>
                {RANGE_OPTIONS.map((opt) => {
                  const active = range === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[
                        styles.rangeChip,
                        active && styles.rangeChipActive,
                      ]}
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

            {/* Row 1: 4 Compact KPI Cards */}
            <View style={styles.kpiRow}>
              {kpiCards.map((kpi) => (
                <TouchableOpacity
                  key={kpi.label}
                  style={[
                    styles.kpiCard,
                    { width: isDesktop ? '24%' : '48.5%' },
                  ]}
                  onPress={kpi.onPress}
                  disabled={!kpi.onPress}
                  activeOpacity={0.75}
                >
                  <Text style={styles.kpiLabel} numberOfLines={1}>
                    {kpi.label}
                  </Text>
                  <Text style={styles.kpiValue} numberOfLines={1}>
                    {kpi.value}
                  </Text>
                  <View style={styles.kpiFooter}>
                    <View style={styles.kpiBadge}>
                      <Ionicons
                        name={kpi.leftIcon}
                        size={13}
                        color={kpi.leftColor}
                      />
                      <Text
                        style={[styles.kpiBadgeText, { color: kpi.leftColor }]}
                      >
                        {kpi.leftText}
                      </Text>
                    </View>
                    <View style={styles.kpiBadge}>
                      <Ionicons
                        name={kpi.rightIcon}
                        size={13}
                        color={kpi.rightColor}
                      />
                      <Text
                        style={[styles.kpiBadgeText, { color: kpi.rightColor }]}
                      >
                        {kpi.rightText}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {/* Row 2: 7-Day Revenue Chart (Left) + Order Structure Donut (Right) */}
            <View style={isDesktop ? styles.biRow : styles.biCol}>
              <View style={[styles.biCard, isDesktop && { flex: 1.35 }]}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>DOANH THU 7 NGÀY</Text>
                  {activeBarPoint ? (
                    <Text style={styles.activeBarBadge}>
                      {activeBarPoint.label}: {formatVnd(activeBarPoint.revenue)}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.chartWithAxis}>
                  <View style={styles.yAxis}>
                    <Text style={styles.axisLabel}>
                      {formatCompactVnd(maxDailyRevenue)}
                    </Text>
                    <Text style={styles.axisLabel}>
                      {formatCompactVnd(Math.round(maxDailyRevenue / 2))}
                    </Text>
                    <Text style={styles.axisLabel}>0</Text>
                  </View>

                  <View style={styles.chartArea}>
                    {dailyPoints.map((pt, idx) => {
                      const ratio =
                        pt.revenue > 0
                          ? Math.max(0.08, pt.revenue / maxDailyRevenue)
                          : 0.03;
                      const barMaxPx = 112;
                      const animatedHeight = chartAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [4, Math.round(ratio * barMaxPx)],
                      });
                      const isSelected = selectedBarIdx === idx;
                      return (
                        <TouchableOpacity
                          key={pt.date}
                          style={styles.barCol}
                          activeOpacity={0.75}
                          onPress={() =>
                            setSelectedBarIdx(isSelected ? null : idx)
                          }
                        >
                          <View style={styles.barTrack}>
                            <Animated.View
                              style={[
                                styles.barFillTeal,
                                {
                                  height: animatedHeight,
                                  backgroundColor: isSelected
                                    ? '#1E40AF'
                                    : pt.revenue > 0
                                    ? '#2563EB'
                                    : '#E2E8F0',
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.barDateLabel}>{pt.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Donut / Breakdown Card */}
              <View style={[styles.biCard, isDesktop && { flex: 1 }]}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>CƠ CẤU ĐƠN HÀNG</Text>
                </View>

                <View style={styles.donutBody}>
                  <View style={styles.donutLegend}>
                    <View style={styles.legendBlock}>
                      <Text style={styles.legendLabel}>Hoàn thành</Text>
                      <Text style={styles.legendValTeal}>
                        {completedCount} ({completedPct}%)
                      </Text>
                    </View>
                    <View style={styles.legendBlock}>
                      <Text style={styles.legendLabel}>Đang xử lý</Text>
                      <Text style={styles.legendValMint}>
                        {shippingCount + pendingOrders.length} ({activePct}%)
                      </Text>
                    </View>
                  </View>

                  {/* Crisp Pure-RN Ring */}
                  <View style={styles.ringOuter}>
                    <View
                      style={[
                        styles.ringArc,
                        {
                          borderTopColor: '#1D4ED8',
                          borderRightColor:
                            completedPct >= 25 ? '#1D4ED8' : '#93C5FD',
                          borderBottomColor:
                            completedPct >= 50 ? '#2563EB' : '#93C5FD',
                          borderLeftColor:
                            completedPct >= 75 ? '#3B82F6' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text style={styles.ringCenterVal}>{completedPct}%</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            {/* Row 3: 3 BI Modules (Inventory/Churn + Cumulative Revenue + Category Horizontal Bars) */}
            <View style={isDesktop ? styles.biRow : styles.biCol}>
              {/* Module 1: Inventory & Cancel Rate */}
              <View style={[styles.biCard, isDesktop && { flex: 0.85 }]}>
                <Text style={styles.cardTitle}>KHO SÁCH</Text>
                <View style={styles.metricLine}>
                  <Text style={styles.metricLineLabel}>Đầu sách</Text>
                  <Text style={styles.metricLineVal}>{totalBooksCount}</Text>
                </View>
                <View style={styles.metricLine}>
                  <Text style={styles.metricLineLabel}>Tổng tồn</Text>
                  <Text style={styles.metricLineVal}>{totalStockUnits}</Text>
                </View>

                <View style={styles.cardDivider} />

                <Text style={styles.cardTitle}>ĐƠN HỦY</Text>
                <View style={styles.metricLine}>
                  <Text style={styles.metricLineLabel}>Số lượng</Text>
                  <Text style={styles.metricLineVal}>{cancelledCount}</Text>
                </View>
                <View style={styles.metricLine}>
                  <Text style={styles.metricLineLabel}>Tỉ lệ</Text>
                  <Text style={styles.metricLineVal}>{cancelRate}%</Text>
                </View>
              </View>

              {/* Module 2: Cumulative Revenue */}
              <View style={[styles.biCard, isDesktop && { flex: 1.05 }]}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>DOANH THU CỘNG DỒN</Text>
                </View>
                <View style={styles.chartAreaCompact}>
                  {cumulativePoints.map((pt) => {
                    const ratio = Math.max(
                      0.06,
                      pt.cumulative / maxCumulativeRevenue
                    );
                    const animatedHeight = chartAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [4, Math.round(ratio * 100)],
                    });
                    return (
                      <View key={`cum-${pt.date}`} style={styles.barCol}>
                        <View style={styles.barTrackCompact}>
                          <Animated.View
                            style={[
                              styles.barFillTeal,
                              {
                                height: animatedHeight,
                                backgroundColor: '#1D4ED8',
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.barDateLabel}>{pt.label}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* Module 3: Revenue by Category Horizontal Bars */}
              <View style={[styles.biCard, isDesktop && { flex: 1.15 }]}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>DOANH THU THEO THỂ LOẠI</Text>
                </View>
                <View style={styles.hBarList}>
                  {categoryRevenueList.length === 0 ? (
                    <Text style={styles.empty}>Chưa có dữ liệu</Text>
                  ) : (
                    categoryRevenueList.map((item, idx) => {
                      const pct = Math.max(
                        12,
                        Math.round((item.amount / maxCategoryRevenue) * 100)
                      );
                      return (
                        <View key={item.category} style={styles.hBarRow}>
                          <View style={styles.hBarLabelRow}>
                            <Text style={styles.hBarCat} numberOfLines={1}>
                              {item.category}
                            </Text>
                            <Text style={styles.hBarVal}>
                              {formatCompactVnd(item.amount)}
                            </Text>
                          </View>
                          <View style={styles.hBarTrack}>
                            <View
                              style={[
                                styles.hBarFill,
                                {
                                  width: `${pct}%`,
                                  backgroundColor:
                                    BLUE_BAR_PALETTE[
                                      idx % BLUE_BAR_PALETTE.length
                                    ],
                                },
                              ]}
                            />
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              </View>
            </View>
          </View>

          {/* RIGHT SIDEBAR COLUMN (~30% - Teal Best Sellers + Quick Actions) */}
          <View style={isDesktop ? styles.biRightCol : styles.fullWidth}>
            <View style={styles.sidebarHeader}>
              <Text style={styles.sidebarTitle}>SÁCH BÁN CHẠY</Text>
              <TouchableOpacity
                style={styles.historyIconBtn}
                onPress={() => dispatch(openInventoryLogsModal())}
              >
                <Feather name="clock" size={16} color="#1D4ED8" />
              </TouchableOpacity>
            </View>

            {topBooks.length === 0 ? (
              <View style={styles.biCard}>
                <Text style={styles.empty}>Chưa có dữ liệu</Text>
              </View>
            ) : (
              topBooks.slice(0, 4).map((b, idx) => {
                const bookObj = books.find((bk) => bk.id === b.bookId);
                const stockLeft = bookObj ? bookObj.stock : 0;
                const progressPct = Math.max(
                  15,
                  Math.round((b.revenue / maxTopBookRev) * 100)
                );
                const bgShade =
                  idx === 0
                    ? '#1D4ED8'
                    : idx === 1
                    ? '#2563EB'
                    : idx === 2
                    ? '#1E40AF'
                    : '#3B82F6';

                return (
                  <View
                    key={`${b.bookId}-${idx}`}
                    style={[styles.tealRepCard, { backgroundColor: bgShade }]}
                  >
                    <View style={styles.tealCardTop}>
                      <Text style={styles.tealCardTitle} numberOfLines={1}>
                        {b.title}
                      </Text>
                      <View style={styles.tealBadge}>
                        <Text style={styles.tealBadgeText}>#{idx + 1}</Text>
                      </View>
                    </View>

                    <View style={styles.tealCardBody}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tealCardBigVal}>
                          {formatVnd(b.revenue)}
                        </Text>
                        <View style={styles.tealProgressTrack}>
                          <View
                            style={[
                              styles.tealProgressFill,
                              { width: `${progressPct}%` },
                            ]}
                          />
                        </View>
                      </View>

                      <View style={styles.tealCardStats}>
                        <Text style={styles.tealStatLine}>
                          Bán: <Text style={styles.tealStatBold}>{b.soldQty}</Text>
                        </Text>
                        <Text style={styles.tealStatLine}>
                          Tồn: <Text style={styles.tealStatBold}>{stockLeft}</Text>
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}

            {/* Quick Operational Panel */}
            <View style={styles.biCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>
                  VẬN HÀNH ({pendingOrders.length + lowStockBooks.length})
                </Text>
                <TouchableOpacity onPress={handleGoPendingOrders}>
                  <Feather name="arrow-right" size={16} color="#1D4ED8" />
                </TouchableOpacity>
              </View>

              {pendingOrders.slice(0, 2).map((order) => (
                <TouchableOpacity
                  key={order.id}
                  style={styles.opRow}
                  onPress={() => dispatch(openStaffOrderDetail(order))}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.opTitle} numberOfLines={1}>
                      {order.customerName}
                    </Text>
                    <Text style={styles.opSub}>
                      {order.id} · {formatVnd(order.totalAmount)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handleQuickApprove(order.id);
                    }}
                  >
                    <Text style={styles.approveBtnText}>Duyệt</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}

              {lowStockBooks.slice(0, 2).map((book) => (
                <View key={book.id} style={styles.opRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.opTitle} numberOfLines={1}>
                      {book.title}
                    </Text>
                    <Text style={styles.opSub}>Tồn: {book.stock}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.restockBtn}
                    onPress={() => dispatch(openRestockModal(book))}
                  >
                    <Feather name="plus" size={15} color="#1D4ED8" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E9EDF2',
  },
  content: {
    paddingTop: 18,
    paddingBottom: 90,
  },
  wrapper: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  biMasterRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  biMasterCol: {
    gap: 14,
  },
  biLeftCol: {
    flex: 2.35,
    gap: 12,
  },
  biRightCol: {
    flex: 1,
    minWidth: 280,
    gap: 10,
  },
  fullWidth: {
    width: '100%',
    gap: 12,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  pageTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  rangeFilterGroup: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 3,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 2,
  },
  rangeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  rangeChipActive: {
    backgroundColor: '#2563EB',
  },
  rangeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  rangeChipTextActive: {
    color: '#FFFFFF',
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  kpiCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    letterSpacing: 0.3,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1D4ED8',
    marginTop: 4,
    marginBottom: 8,
  },
  kpiFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  kpiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kpiBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  biRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  biCol: {
    gap: 12,
  },
  biCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  activeBarBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  chartWithAxis: {
    flexDirection: 'row',
    gap: 8,
    height: 148,
    alignItems: 'flex-end',
  },
  yAxis: {
    height: 114,
    justifyContent: 'space-between',
    paddingBottom: 18,
  },
  axisLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  chartArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 144,
    gap: 6,
  },
  chartAreaCompact: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 132,
    gap: 4,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barTrack: {
    width: '100%',
    maxWidth: 28,
    height: 112,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barTrackCompact: {
    width: '100%',
    maxWidth: 22,
    height: 100,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFillTeal: {
    width: '100%',
    borderRadius: 3,
  },
  barDateLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 6,
    fontWeight: '600',
  },
  donutBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  donutLegend: {
    gap: 12,
    flex: 1,
  },
  legendBlock: {
    gap: 2,
  },
  legendLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  legendValTeal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  legendValMint: {
    fontSize: 15,
    fontWeight: '800',
    color: '#3B82F6',
  },
  ringOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringArc: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenterVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1D4ED8',
  },
  metricLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  metricLineLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  metricLineVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2563EB',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 12,
  },
  hBarList: {
    gap: 8,
  },
  hBarRow: {
    gap: 3,
  },
  hBarLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hBarCat: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    flex: 1,
  },
  hBarVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  hBarTrack: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  hBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sidebarTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  historyIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tealRepCard: {
    borderRadius: 6,
    padding: 13,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tealCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tealCardTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tealBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tealBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tealCardBody: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  tealCardBigVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  tealProgressTrack: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  tealProgressFill: {
    height: '100%',
    backgroundColor: '#93C5FD',
  },
  tealCardStats: {
    alignItems: 'flex-end',
    gap: 3,
  },
  tealStatLine: {
    fontSize: 11,
    color: '#DBEAFE',
  },
  tealStatBold: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
  opRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  opTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  opSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  approveBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  restockBtn: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: 16,
  },
});
