import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  closeRestockModal,
  getRestockAiSuggestion,
  restockStaffBook,
} from '../../store/slices/booksSlice';
import {
  closeInventoryLogsModal,
  fetchInventoryLogs,
  fetchStaffStats,
} from '../../store/slices/statsSlice';
import { Book } from '../../types';
import { useResponsive } from '../../utils/responsive';
import { formatDateTimeVi } from '../../utils/staffFormatters';

const QUICK_QUANTITIES = [5, 10, 20, 50];

const RestockFormCard: React.FC<{ targetBook: Book; isWide: boolean }> = ({
  targetBook,
  isWide,
}) => {
  const dispatch = useAppDispatch();
  const { refreshData, showToast } = useApp();
  const submitting = useAppSelector((s) => s.staffBooks.submitting);
  const aiSuggesting = useAppSelector((s) => s.staffBooks.aiSuggestingRestock);
  const currentRange = useAppSelector((s) => s.staffStats.range);

  const [qtyText, setQtyText] = useState('10');
  const [note, setNote] = useState('');
  const [qtyError, setQtyError] = useState('');
  const [aiReason, setAiReason] = useState('');

  const parsedQty = Number(qtyText);
  const isValidQty = Number.isInteger(parsedQty) && parsedQty > 0;
  const previewStock = targetBook.stock + (isValidQty ? parsedQty : 0);

  const handleAiSuggest = async () => {
    const res = await dispatch(getRestockAiSuggestion(targetBook.id));
    if (getRestockAiSuggestion.fulfilled.match(res)) {
      setQtyText(String(res.payload.suggestedQuantity));
      setAiReason(res.payload.reason);
      setQtyError('');
      showToast(`AI đề xuất: +${res.payload.suggestedQuantity}`);
    } else {
      setQtyError((res.payload as string) || 'Lỗi gợi ý AI');
    }
  };

  const handleConfirmRestock = async () => {
    if (!isValidQty) {
      setQtyError('Số lượng > 0');
      return;
    }

    const res = await dispatch(
      restockStaffBook({
        id: targetBook.id,
        quantity: parsedQty,
        note: note.trim() || undefined,
      })
    );

    if (restockStaffBook.fulfilled.match(res)) {
      showToast(`+${parsedQty} "${targetBook.title.slice(0, 22)}"`);
      dispatch(fetchStaffStats(currentRange));
      refreshData();
    } else {
      setQtyError((res.payload as string) || 'Lỗi nhập kho');
    }
  };

  return (
    <View style={[styles.card, isWide && styles.cardWide]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Nhập kho</Text>
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => dispatch(closeRestockModal())}
        >
          <Ionicons name="close" size={20} color="#475569" />
        </TouchableOpacity>
      </View>

      {/* Book Info Summary */}
      <View style={styles.bookBox}>
        <Image
          source={
            targetBook.coverImage
              ? { uri: targetBook.coverImage }
              : require('../../../assets/BookCover.jpg')
          }
          style={styles.bookThumb}
          resizeMode="cover"
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.bookTitle} numberOfLines={2}>
            {targetBook.title}
          </Text>
          <Text style={styles.bookAuthor}>{targetBook.author}</Text>
          <Text
            style={[
              styles.currentStockValue,
              targetBook.stock <= 5 && { color: '#DC2626' },
            ]}
          >
            Tồn: {targetBook.stock} → {previewStock}
          </Text>
        </View>
      </View>

      {/* Quick Preset Chips */}
      <View style={styles.presetRow}>
        {QUICK_QUANTITIES.map((q) => {
          const active = parsedQty === q;
          return (
            <TouchableOpacity
              key={q}
              style={[styles.presetChip, active && styles.presetChipActive]}
              onPress={() => {
                setQtyText(String(q));
                setQtyError('');
              }}
            >
              <Text
                style={[
                  styles.presetChipText,
                  active && styles.presetChipTextActive,
                ]}
              >
                +{q}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Custom Quantity Stepper & Input + AI Trigger */}
      <View style={styles.qtyInputRow}>
        <TouchableOpacity
          style={styles.stepBtn}
          onPress={() => {
            const next = Math.max(1, (parsedQty || 1) - 1);
            setQtyText(String(next));
            setQtyError('');
          }}
        >
          <Feather name="minus" size={16} color="#0F172A" />
        </TouchableOpacity>

        <TextInput
          style={[styles.qtyInput, qtyError ? styles.inputError : null]}
          value={qtyText}
          onChangeText={(t) => {
            setQtyText(t.replace(/[^0-9]/g, ''));
            setQtyError('');
          }}
          keyboardType="numeric"
          placeholder="SL"
        />

        <TouchableOpacity
          style={styles.stepBtn}
          onPress={() => {
            const next = (parsedQty || 0) + 1;
            setQtyText(String(next));
            setQtyError('');
          }}
        >
          <Feather name="plus" size={16} color="#0F172A" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.aiRestockBtn, aiSuggesting && styles.aiRestockBtnDisabled]}
          disabled={aiSuggesting}
          onPress={handleAiSuggest}
        >
          {aiSuggesting ? (
            <ActivityIndicator size="small" color="#7C3AED" />
          ) : (
            <Ionicons name="sparkles" size={16} color="#7C3AED" />
          )}
        </TouchableOpacity>
      </View>
      {aiReason ? (
        <View style={styles.aiReasonBox}>
          <Text style={styles.aiReasonText}>{aiReason}</Text>
        </View>
      ) : null}
      {qtyError ? <Text style={styles.errorText}>{qtyError}</Text> : null}

      {/* Note */}
      <TextInput
        style={styles.noteInput}
        value={note}
        onChangeText={setNote}
        placeholder="Ghi chú..."
        placeholderTextColor="#94A3B8"
      />

      {/* Submit (Text only) */}
      <View style={styles.footerActions}>
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => dispatch(closeRestockModal())}
        >
          <Text style={styles.cancelBtnText}>Hủy</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.confirmBtn,
            (!isValidQty || submitting) && styles.confirmBtnDisabled,
          ]}
          disabled={!isValidQty || submitting}
          onPress={handleConfirmRestock}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.confirmBtnText}>
              Nhập +{isValidQty ? parsedQty : 0}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {aiSuggesting ? (
        <View style={styles.aiLoadingOverlay}>
          <View style={styles.aiLoadingIconBadge}>
            <Ionicons name="sparkles" size={20} color="#7C3AED" />
          </View>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.aiLoadingText}>Đang gợi ý số lượng AI...</Text>
        </View>
      ) : null}
    </View>
  );
};

export const RestockModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isWide } = useResponsive();

  const targetBook = useAppSelector((s) => s.staffBooks.restockTargetBook);
  const isLogsOpen = useAppSelector((s) => s.staffStats.isLogsModalOpen);
  const inventoryLogs = useAppSelector((s) => s.staffStats.inventoryLogs);
  const logsLoading = useAppSelector((s) => s.staffStats.logsLoading);

  useEffect(() => {
    if (isLogsOpen) {
      dispatch(fetchInventoryLogs());
    }
  }, [isLogsOpen, dispatch]);

  return (
    <>
      <Modal
        visible={!!targetBook}
        animationType="fade"
        transparent
        onRequestClose={() => dispatch(closeRestockModal())}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => dispatch(closeRestockModal())}
          />
          {targetBook && (
            <RestockFormCard
              key={targetBook.id}
              targetBook={targetBook}
              isWide={isWide}
            />
          )}
        </View>
      </Modal>

      <Modal
        visible={isLogsOpen}
        animationType={isWide ? 'fade' : 'slide'}
        transparent={isWide}
        onRequestClose={() => dispatch(closeInventoryLogsModal())}
      >
        <View style={[styles.logsBackdrop, isWide && styles.overlay]}>
          {isWide && (
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => dispatch(closeInventoryLogsModal())}
            />
          )}
          <SafeAreaView
            style={[styles.logsContainer, isWide && styles.logsDialog]}
          >
            <View style={styles.logsHeader}>
              <Text style={styles.headerTitle}>Lịch sử nhập kho</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => dispatch(closeInventoryLogsModal())}
              >
                <Ionicons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>

            {logsLoading ? (
              <View style={styles.emptyBox}>
                <ActivityIndicator size="large" color="#2563EB" />
              </View>
            ) : inventoryLogs.length === 0 ? (
              <View style={styles.emptyBox}>
                <Feather name="archive" size={40} color="#CBD5E1" />
              </View>
            ) : (
              <FlatList
                data={inventoryLogs}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.logsList}
                renderItem={({ item }) => (
                  <View style={styles.logItem}>
                    <View style={styles.logTopRow}>
                      <Text style={styles.logBookTitle} numberOfLines={1}>
                        {item.bookTitle}
                      </Text>
                      <View style={styles.qtyAddedBadge}>
                        <Text style={styles.qtyAddedText}>
                          +{item.quantityAdded}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.logMetaRow}>
                      <Text style={styles.logStockFlow}>
                        {item.previousStock} →{' '}
                        <Text style={styles.logNewStock}>{item.newStock}</Text>
                      </Text>
                      <Text style={styles.logTime}>
                        {formatDateTimeVi(item.createdAt)}
                      </Text>
                    </View>

                    {item.note && item.note !== 'Nhập bổ sung tồn kho' ? (
                      <Text style={styles.logNote}>{item.note}</Text>
                    ) : null}
                  </View>
                )}
              />
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 16,
  },
  aiLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 40,
  },
  aiLoadingIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiLoadingText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardWide: {
    maxWidth: 420,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  bookThumb: {
    width: 50,
    height: 70,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  bookTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 19,
  },
  bookAuthor: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  currentStockValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
    marginTop: 6,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  presetChipTextActive: {
    color: '#2563EB',
  },
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 6,
  },
  aiRestockBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiRestockBtnDisabled: {
    opacity: 0.65,
  },
  aiReasonBox: {
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  aiReasonText: {
    fontSize: 12,
    color: '#6B21A8',
    fontWeight: '600',
  },
  noteInput: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  confirmBtn: {
    flex: 1.5,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: {
    backgroundColor: '#93C5FD',
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  logsBackdrop: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  logsContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F8FAFC',
  },
  logsDialog: {
    maxWidth: 540,
    maxHeight: '85%',
    borderRadius: 20,
    overflow: 'hidden',
  },
  logsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  logsList: {
    padding: 16,
    gap: 10,
  },
  logItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  logTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logBookTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyAddedBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  qtyAddedText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  logMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logStockFlow: {
    fontSize: 12,
    color: '#475569',
  },
  logNewStock: {
    fontWeight: '800',
    color: '#0F172A',
  },
  logTime: {
    fontSize: 11,
    color: '#94A3B8',
  },
  logNote: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
  },
});
