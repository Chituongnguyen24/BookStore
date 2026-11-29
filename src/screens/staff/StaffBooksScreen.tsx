import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { CATEGORIES } from '../../services/apiService';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  deleteStaffBook,
  fetchStaffBooks,
  openRestockModal,
  setStaffBookCategory,
  setStaffBookSearch,
  setStaffBookSort,
  setStaffStockFilter,
  StaffBookSort,
  StockFilter,
} from '../../store/slices/booksSlice';
import {
  fetchStaffStats,
  openInventoryLogsModal,
} from '../../store/slices/statsSlice';
import { Book } from '../../types';
import {
  confirmDialog,
  MAX_CONTENT_WIDTH,
  useResponsive,
} from '../../utils/responsive';
import { formatVnd } from '../../utils/staffFormatters';

const STOCK_FILTER_TABS: { key: StockFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'in_stock', label: 'Còn hàng' },
  { key: 'low_stock', label: 'Sắp hết' },
  { key: 'out_of_stock', label: 'Hết hàng' },
];

const SORT_TABS: { key: StaffBookSort; label: string }[] = [
  { key: 'stock-asc', label: 'Tồn ít' },
  { key: 'newest', label: 'Mới nhất' },
  { key: 'price-asc', label: 'Giá thấp' },
  { key: 'price-desc', label: 'Giá cao' },
];

export const StaffBooksScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { openBookForm, refreshData, showToast } = useApp();
  const { isDesktop, horizontalPadding, contentWidth } = useResponsive();

  const {
    items: books,
    loading,
    searchQuery,
    categoryFilter,
    stockFilter,
    sortBy,
  } = useAppSelector((s) => s.staffBooks);
  const currentRange = useAppSelector((s) => s.staffStats.range);

  useEffect(() => {
    dispatch(fetchStaffBooks());
  }, [dispatch]);

  const numColumns = isDesktop ? 2 : 1;
  const cardGap = 14;
  const rowWidth =
    numColumns === 2
      ? (contentWidth - horizontalPadding * 2 - cardGap) / 2
      : undefined;

  const stockCounts = useMemo(
    () => ({
      all: books.length,
      in_stock: books.filter((b) => b.stock > 5).length,
      low_stock: books.filter((b) => b.stock > 0 && b.stock <= 5).length,
      out_of_stock: books.filter((b) => b.stock <= 0).length,
    }),
    [books]
  );

  const displayedBooks = useMemo(() => {
    let result = [...books];

    if (categoryFilter !== 'Tất cả') {
      result = result.filter(
        (b) => b.category.toLowerCase() === categoryFilter.toLowerCase()
      );
    }

    if (stockFilter === 'in_stock') {
      result = result.filter((b) => b.stock > 5);
    } else if (stockFilter === 'low_stock') {
      result = result.filter((b) => b.stock > 0 && b.stock <= 5);
    } else if (stockFilter === 'out_of_stock') {
      result = result.filter((b) => b.stock <= 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'stock-asc') {
      result.sort((a, b) => a.stock - b.stock);
    } else if (sortBy === 'price-asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.price - a.price);
    } else {
      result.sort((a, b) => Number(b.id) - Number(a.id));
    }

    return result;
  }, [books, categoryFilter, stockFilter, searchQuery, sortBy]);

  const handleDelete = (book: Book) => {
    confirmDialog(
      'Xóa sách',
      `Xóa "${book.title}"?`,
      async () => {
        const res = await dispatch(deleteStaffBook(book.id));
        if (deleteStaffBook.fulfilled.match(res)) {
          showToast('Đã xóa sách');
          dispatch(fetchStaffStats(currentRange));
          refreshData();
        } else {
          showToast((res.payload as string) || 'Không thể xóa sách');
        }
      },
      'Xóa',
      true
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Bar: Search + Icon-only History + Icon-only Add */}
      <View style={styles.topSection}>
        <View
          style={[
            styles.centeredBlock,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.topActions}>
            <View style={styles.searchBar}>
              <Feather name="search" size={16} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                placeholder="Tìm kiếm sách..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={(t) => dispatch(setStaffBookSearch(t))}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => dispatch(setStaffBookSearch(''))}
                  hitSlop={6}
                >
                  <Ionicons name="close-circle" size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.iconBtnSecondary}
              onPress={() => dispatch(openInventoryLogsModal())}
            >
              <Feather name="clock" size={18} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconBtnPrimary}
              onPress={() => openBookForm()}
            >
              <Feather name="plus" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Stock Status Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stockTabsRow}
          >
            {STOCK_FILTER_TABS.map((tab) => {
              const active = stockFilter === tab.key;
              const cnt = stockCounts[tab.key];
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.stockTab, active && styles.stockTabActive]}
                  onPress={() => dispatch(setStaffStockFilter(tab.key))}
                >
                  <Text
                    style={[
                      styles.stockTabText,
                      active && styles.stockTabTextActive,
                    ]}
                  >
                    {tab.label} ({cnt})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catChipsRow}
          >
            {CATEGORIES.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catChip, active && styles.catChipActive]}
                  onPress={() => dispatch(setStaffBookCategory(cat))}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      active && styles.catChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Sort Row */}
      <View style={styles.subHeaderWrapper}>
        <View
          style={[
            styles.subHeader,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <Text style={styles.listCount}>{displayedBooks.length} sách</Text>

          <View style={styles.sortRow}>
            {SORT_TABS.map((s) => {
              const active = sortBy === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  style={[styles.sortPill, active && styles.sortPillActive]}
                  onPress={() => dispatch(setStaffBookSort(s.key))}
                >
                  <Text
                    style={[
                      styles.sortPillText,
                      active && styles.sortPillTextActive,
                    ]}
                  >
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {/* Inventory List */}
      {loading && books.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : displayedBooks.length === 0 ? (
        <View style={styles.centerBox}>
          <Feather name="book-open" size={44} color="#CBD5E1" />
          <TouchableOpacity
            style={styles.emptyResetBtn}
            onPress={() => {
              dispatch(setStaffBookSearch(''));
              dispatch(setStaffBookCategory('Tất cả'));
              dispatch(setStaffStockFilter('all'));
            }}
          >
            <Text style={styles.emptyResetText}>Xóa bộ lọc</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={displayedBooks}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          key={`staff-books-${numColumns}`}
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
              onRefresh={() => dispatch(fetchStaffBooks())}
              colors={['#2563EB']}
            />
          }
          renderItem={({ item }) => {
            const stockColor =
              item.stock <= 0
                ? '#DC2626'
                : item.stock <= 5
                ? '#D97706'
                : '#059669';
            const stockBg =
              item.stock <= 0
                ? '#FEF2F2'
                : item.stock <= 5
                ? '#FEF3C7'
                : '#ECFDF5';

            return (
              <View
                style={[
                  styles.bookRow,
                  rowWidth ? { width: rowWidth } : undefined,
                  item.stock <= 5 && styles.bookRowLowStock,
                ]}
              >
                <Image
                  source={
                    item.coverImage
                      ? { uri: item.coverImage }
                      : require('../../../assets/BookCover.jpg')
                  }
                  style={styles.thumb}
                  resizeMode="cover"
                />

                <View style={styles.info}>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.author} numberOfLines={1}>
                    {item.author}
                  </Text>

                  <View style={styles.tagRow}>
                    <View style={styles.catBadge}>
                      <Text style={styles.catText}>{item.category}</Text>
                    </View>
                    <View
                      style={[styles.stockBadge, { backgroundColor: stockBg }]}
                    >
                      <Text style={[styles.stockText, { color: stockColor }]}>
                        {item.stock <= 0 ? 'Hết hàng' : `Kho: ${item.stock}`}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.price}>{formatVnd(item.price)}</Text>
                </View>

                {/* Icon-only Actions */}
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.restockBtn}
                    onPress={() => dispatch(openRestockModal(item))}
                    hitSlop={4}
                  >
                    <Feather name="plus" size={16} color="#059669" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => openBookForm(item)}
                    hitSlop={4}
                  >
                    <Feather name="edit-2" size={15} color="#2563EB" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item)}
                    hitSlop={4}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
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
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  centeredBlock: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    gap: 10,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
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
  iconBtnSecondary: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPrimary: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stockTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  stockTabActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  stockTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  stockTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  catChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6',
  },
  catChipText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  catChipTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  subHeaderWrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  subHeader: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  listCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  sortRow: {
    flexDirection: 'row',
    gap: 6,
  },
  sortPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sortPillActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  sortPillText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  sortPillTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  listContent: {
    paddingTop: 14,
    gap: 12,
    paddingBottom: 100,
    maxWidth: MAX_CONTENT_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  bookRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 12,
  },
  bookRowLowStock: {
    borderColor: '#FDE68A',
  },
  thumb: {
    width: 64,
    height: 88,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  info: {
    flex: 1,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 19,
  },
  author: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  catBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  stockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stockText: {
    fontSize: 11,
    fontWeight: '700',
  },
  price: {
    fontSize: 15,
    fontWeight: '800',
    color: '#DC2626',
    marginTop: 6,
  },
  actions: {
    gap: 6,
    alignItems: 'center',
  },
  restockBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyResetBtn: {
    marginTop: 14,
    backgroundColor: '#2563EB',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  emptyResetText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
