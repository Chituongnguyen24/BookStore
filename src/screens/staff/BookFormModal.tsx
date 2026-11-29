import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { useApp } from '../../context/AppContext';
import { CATEGORIES } from '../../services/apiService';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  createStaffBook,
  generateBookDescriptionAI,
  updateStaffBook,
} from '../../store/slices/booksSlice';
import { fetchStaffStats } from '../../store/slices/statsSlice';
import { Book } from '../../types';
import { useResponsive } from '../../utils/responsive';

const BookFormDialogInner: React.FC<{
  editingBook: Book | null;
  isWide: boolean;
}> = ({ editingBook, isWide }) => {
  const dispatch = useAppDispatch();
  const { closeBookForm, refreshData, showToast } = useApp();

  const submitting = useAppSelector((s) => s.staffBooks.submitting);
  const aiGenerating = useAppSelector((s) => s.staffBooks.aiGeneratingDesc);
  const currentRange = useAppSelector((s) => s.staffStats.range);

  const [title, setTitle] = useState(editingBook ? editingBook.title : '');
  const [author, setAuthor] = useState(editingBook ? editingBook.author : '');
  const [category, setCategory] = useState(
    editingBook ? editingBook.category : 'Văn học'
  );
  const [price, setPrice] = useState(
    editingBook ? editingBook.price.toString() : '85000'
  );
  const [originalPrice, setOriginalPrice] = useState(
    editingBook
      ? editingBook.originalPrice
        ? editingBook.originalPrice.toString()
        : ''
      : '105000'
  );
  const [stock, setStock] = useState(
    editingBook ? editingBook.stock.toString() : '25'
  );
  const [coverImage, setCoverImage] = useState(
    editingBook
      ? editingBook.coverImage || ''
      : 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=60'
  );
  const [sourceText, setSourceText] = useState('');
  const [description, setDescription] = useState(
    editingBook ? editingBook.description || '' : ''
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const availableCategories = CATEGORIES.filter((c) => c !== 'Tất cả');

  const numPrice = Number(price);
  const numOrigPrice = originalPrice.trim() ? Number(originalPrice) : 0;
  const discountPreview =
    numOrigPrice > numPrice && numPrice > 0
      ? Math.round(((numOrigPrice - numPrice) / numOrigPrice) * 100)
      : 0;

  const validateForm = () => {
    const nextErrors: Record<string, string> = {};
    if (!title.trim()) {
      nextErrors.title = 'Nhập tên sách';
    }
    if (!author.trim()) {
      nextErrors.author = 'Nhập tác giả';
    }
    if (!price.trim() || isNaN(numPrice) || numPrice <= 0) {
      nextErrors.price = 'Giá > 0';
    }
    if (
      originalPrice.trim() &&
      (isNaN(numOrigPrice) || numOrigPrice < numPrice)
    ) {
      nextErrors.originalPrice = 'Giá gốc ≥ giá bán';
    }
    const numStock = Number(stock);
    if (stock.trim() === '' || !Number.isInteger(numStock) || numStock < 0) {
      nextErrors.stock = 'Tồn kho ≥ 0';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleGenerateAiDescription = async () => {
    if (!title.trim()) {
      setErrors((e) => ({
        ...e,
        title: 'Nhập tên sách trước',
      }));
      return;
    }
    if (!sourceText.trim()) {
      setErrors((e) => ({
        ...e,
        source: 'Nhập URL hoặc nội dung nguồn',
      }));
      return;
    }

    const res = await dispatch(
      generateBookDescriptionAI({
        title: title.trim(),
        author: author.trim() || undefined,
        category,
        source: sourceText.trim(),
      })
    );

    if (generateBookDescriptionAI.fulfilled.match(res)) {
      setDescription(res.payload);
      showToast('Đã tạo mô tả');
    } else {
      setErrors((e) => ({
        ...e,
        description: (res.payload as string) || 'Lỗi AI',
      }));
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    const payload = {
      title: title.trim(),
      author: author.trim(),
      category,
      price: Number(price),
      originalPrice: originalPrice.trim() ? Number(originalPrice) : undefined,
      stock: Number(stock),
      coverImage: coverImage.trim() || undefined,
      description: description.trim() || undefined,
    };

    if (editingBook) {
      const res = await dispatch(
        updateStaffBook({ id: editingBook.id, data: payload })
      );
      if (updateStaffBook.fulfilled.match(res)) {
        showToast('Đã lưu');
        dispatch(fetchStaffStats(currentRange));
        refreshData();
        closeBookForm();
      } else {
        setErrors({ submit: (res.payload as string) || 'Lỗi cập nhật' });
      }
    } else {
      const res = await dispatch(createStaffBook(payload));
      if (createStaffBook.fulfilled.match(res)) {
        showToast('Đã thêm sách');
        dispatch(fetchStaffStats(currentRange));
        refreshData();
        closeBookForm();
      } else {
        setErrors({ submit: (res.payload as string) || 'Lỗi thêm sách' });
      }
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, isWide && styles.dialogCard]}>
      {/* Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={closeBookForm}
          hitSlop={8}
        >
          <Ionicons name="close" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {editingBook ? 'Sửa sách' : 'Thêm sách'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {errors.submit ? (
          <View style={styles.submitErrorBanner}>
            <Feather name="alert-circle" size={16} color="#DC2626" />
            <Text style={styles.submitErrorText}>{errors.submit}</Text>
          </View>
        ) : null}

        {/* Cover Preview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ảnh bìa</Text>
          <View style={styles.imagePreviewRow}>
            <View style={styles.previewBox}>
              <Image
                source={
                  coverImage.trim()
                    ? { uri: coverImage.trim() }
                    : require('../../../assets/BookCover.jpg')
                }
                style={styles.previewImage}
                resizeMode="cover"
              />
              {discountPreview > 0 && (
                <View style={styles.discountTag}>
                  <Text style={styles.discountTagText}>
                    -{discountPreview}%
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.imageInputBox}>
              <TextInput
                style={styles.input}
                value={coverImage}
                onChangeText={setCoverImage}
                placeholder="URL ảnh (https://...)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
              />
            </View>
          </View>
        </View>

        {/* Book Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thông tin</Text>

          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>Tên sách *</Text>
            <TextInput
              style={[styles.input, errors.title ? styles.inputInvalid : null]}
              value={title}
              onChangeText={(v) => {
                setTitle(v);
                if (errors.title) setErrors((e) => ({ ...e, title: '' }));
              }}
              placeholder="Tên sách"
              placeholderTextColor="#94A3B8"
            />
            {errors.title ? (
              <Text style={styles.fieldError}>{errors.title}</Text>
            ) : null}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>Tác giả *</Text>
            <TextInput
              style={[styles.input, errors.author ? styles.inputInvalid : null]}
              value={author}
              onChangeText={(v) => {
                setAuthor(v);
                if (errors.author) setErrors((e) => ({ ...e, author: '' }));
              }}
              placeholder="Tác giả"
              placeholderTextColor="#94A3B8"
            />
            {errors.author ? (
              <Text style={styles.fieldError}>{errors.author}</Text>
            ) : null}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>Thể loại *</Text>
            <View style={styles.categoryChips}>
              {availableCategories.map((cat) => {
                const isSel = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catChip, isSel && styles.catChipActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        isSel && styles.catChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Pricing & Stock */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Giá & Tồn kho</Text>

          <View style={styles.twoColRow}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Giá bán *</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.price ? styles.inputInvalid : null,
                ]}
                value={price}
                onChangeText={(v) => {
                  setPrice(v.replace(/[^0-9]/g, ''));
                  if (errors.price) setErrors((e) => ({ ...e, price: '' }));
                }}
                placeholder="85000"
                keyboardType="numeric"
                placeholderTextColor="#94A3B8"
              />
              {errors.price ? (
                <Text style={styles.fieldError}>{errors.price}</Text>
              ) : null}
            </View>

            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Giá gốc</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.originalPrice ? styles.inputInvalid : null,
                ]}
                value={originalPrice}
                onChangeText={(v) => {
                  setOriginalPrice(v.replace(/[^0-9]/g, ''));
                  if (errors.originalPrice)
                    setErrors((e) => ({ ...e, originalPrice: '' }));
                }}
                placeholder="105000"
                keyboardType="numeric"
                placeholderTextColor="#94A3B8"
              />
              {errors.originalPrice ? (
                <Text style={styles.fieldError}>{errors.originalPrice}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>Tồn kho *</Text>
            <TextInput
              style={[styles.input, errors.stock ? styles.inputInvalid : null]}
              value={stock}
              onChangeText={(v) => {
                setStock(v.replace(/[^0-9]/g, ''));
                if (errors.stock) setErrors((e) => ({ ...e, stock: '' }));
              }}
              placeholder="25"
              keyboardType="numeric"
              placeholderTextColor="#94A3B8"
            />
            {errors.stock ? (
              <Text style={styles.fieldError}>{errors.stock}</Text>
            ) : null}
          </View>
        </View>

        {/* Description + Source + Icon-only AI Writer */}
        <View style={styles.section}>
          <View style={styles.descHeaderRow}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Mô tả</Text>
            <TouchableOpacity
              style={[
                styles.aiIconBtn,
                aiGenerating && styles.aiWriteBtnDisabled,
              ]}
              disabled={aiGenerating}
              onPress={handleGenerateAiDescription}
            >
              {aiGenerating ? (
                <ActivityIndicator size="small" color="#7C3AED" />
              ) : (
                <Ionicons name="sparkles" size={16} color="#7C3AED" />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>Nguồn AI (URL hoặc đoạn trích) *</Text>
            <TextInput
              style={[styles.input, errors.source ? styles.inputInvalid : null]}
              value={sourceText}
              onChangeText={(v) => {
                setSourceText(v);
                if (errors.source) setErrors((e) => ({ ...e, source: '' }));
              }}
              placeholder="Dán link (https://...) hoặc nội dung tóm tắt..."
              placeholderTextColor="#94A3B8"
              editable={!aiGenerating}
              autoCapitalize="none"
            />
            {errors.source ? (
              <Text style={styles.fieldError}>{errors.source}</Text>
            ) : null}
          </View>

          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              if (errors.description)
                setErrors((e) => ({ ...e, description: '' }));
            }}
            placeholder="Nội dung sách..."
            placeholderTextColor="#94A3B8"
            editable={!aiGenerating}
            multiline
            numberOfLines={4}
          />
          {errors.description ? (
            <Text style={styles.fieldError}>{errors.description}</Text>
          ) : null}
        </View>
      </ScrollView>

      {/* Footer Submit Button (Text only) */}
      <View style={styles.footerBar}>
        <TouchableOpacity
          style={[
            styles.saveBtn,
            (submitting || aiGenerating) && styles.saveBtnDisabled,
          ]}
          disabled={submitting || aiGenerating}
          onPress={handleSubmit}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>
              {editingBook ? 'Lưu' : 'Thêm sách'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Full-modal AI Loading Screen Overlay */}
      {aiGenerating ? (
        <View style={styles.aiLoadingOverlay}>
          <View style={styles.aiLoadingCard}>
            <View style={styles.aiLoadingIconBadge}>
              <Ionicons name="sparkles" size={22} color="#7C3AED" />
            </View>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.aiLoadingText}>Đang tạo mô tả AI...</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
};

export const BookFormModal: React.FC = () => {
  const { isBookFormOpen, editingBook, closeBookForm } = useApp();
  const { isWide } = useResponsive();

  if (!isBookFormOpen) return null;

  return (
    <Modal
      visible={isBookFormOpen}
      animationType={isWide ? 'fade' : 'slide'}
      transparent={isWide}
      onRequestClose={closeBookForm}
    >
      <View style={[styles.backdrop, isWide && styles.backdropWide]}>
        {isWide && (
          <Pressable style={StyleSheet.absoluteFill} onPress={closeBookForm} />
        )}
        <BookFormDialogInner
          key={editingBook ? editingBook.id : 'create-new'}
          editingBook={editingBook}
          isWide={isWide}
        />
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
    maxWidth: 620,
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
    fontWeight: '800',
    color: '#0F172A',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 24,
    gap: 16,
  },
  submitErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    borderRadius: 10,
  },
  submitErrorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  descHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  aiIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiWriteBtnDisabled: {
    opacity: 0.65,
  },
  imagePreviewRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  previewBox: {
    position: 'relative',
  },
  previewImage: {
    width: 68,
    height: 94,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  discountTag: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#DC2626',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  discountTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  imageInputBox: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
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
    fontSize: 13,
    color: '#0F172A',
  },
  inputInvalid: {
    borderColor: '#EF4444',
    backgroundColor: '#FFFBFB',
  },
  fieldError: {
    fontSize: 11,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 4,
  },
  textArea: {
    height: 92,
    textAlignVertical: 'top',
  },
  formGroup: {
    marginBottom: 12,
  },
  categoryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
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
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
  },
  footerBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  saveBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    height: 48,
    borderRadius: 12,
  },
  saveBtnDisabled: {
    backgroundColor: '#93C5FD',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  aiLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
    padding: 24,
  },
  aiLoadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 28,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 14,
    minWidth: 210,
  },
  aiLoadingIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiLoadingText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
});
