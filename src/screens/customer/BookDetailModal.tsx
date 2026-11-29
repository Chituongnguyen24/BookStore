import { Feather, FontAwesome, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { useResponsive } from '../../utils/responsive';

export const BookDetailModal: React.FC = () => {
  const {
    books,
    selectedBook,
    closeBookDetail,
    addToCart,
    openCart,
    openCheckout,
    cartCount,
    showToast,
  } = useApp();
  const { isWide } = useResponsive();

  const currentBook = selectedBook
    ? books.find((b) => b.id === selectedBook.id) || selectedBook
    : null;

  const [quantity, setQuantity] = useState(1);
  const [imgError, setImgError] = useState(false);
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setImgError(false);
    setIsDescExpanded(false);
  }, [currentBook?.id]);

  if (!currentBook) return null;

  const safeQuantity =
    currentBook.stock > 0 ? Math.min(quantity, currentBook.stock) : 1;

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat('vi-VN').format(val) + ' đ';
  };

  const discountPercent =
    currentBook.originalPrice &&
    currentBook.originalPrice > currentBook.price
      ? Math.round(
          ((currentBook.originalPrice - currentBook.price) /
            currentBook.originalPrice) *
            100
        )
      : 0;

  const handleAddToCart = () => {
    if (currentBook.stock <= 0) {
      showToast('Sản phẩm tạm thời hết hàng');
      return;
    }
    addToCart(currentBook, safeQuantity);
    showToast(`Đã thêm ${safeQuantity} cuốn vào giỏ hàng`);
  };

  const handleBuyNow = () => {
    if (currentBook.stock <= 0) {
      showToast('Sản phẩm tạm thời hết hàng');
      return;
    }
    addToCart(currentBook, safeQuantity);
    closeBookDetail();
    openCheckout();
  };

  const handleOpenCartFromDetail = () => {
    closeBookDetail();
    openCart();
  };

  return (
    <Modal
      visible={!!currentBook}
      animationType={isWide ? 'fade' : 'slide'}
      transparent={true}
      onRequestClose={closeBookDetail}
    >
      <View style={[styles.backdrop, isWide && styles.backdropWide]}>
        {isWide && (
          <Pressable
            style={[StyleSheet.absoluteFill, styles.backdropPressable]}
            onPress={closeBookDetail}
          />
        )}

        <SafeAreaView style={[styles.safeArea, isWide && styles.dialogCard]}>
          {/* Top Shopee-Style Navigation Bar */}
          <View style={styles.headerBar}>
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={closeBookDetail}
              hitSlop={8}
            >
              <Ionicons
                name={isWide ? 'close' : 'arrow-back'}
                size={22}
                color="#0F172A"
              />
            </TouchableOpacity>

            <Text style={styles.headerTitle} numberOfLines={1}>
              Chi tiết sách
            </Text>

            <View style={styles.headerRightActions}>
              {/* Cart Button with Shopee Badge */}
              <TouchableOpacity
                style={styles.headerBtn}
                onPress={handleOpenCartFromDetail}
                hitSlop={8}
              >
                <Feather name="shopping-bag" size={20} color="#0F172A" />
                {cartCount > 0 && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>
                      {cartCount > 99 ? '99+' : cartCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={isWide ? styles.wideBodyRow : undefined}>
              {/* Left / Top: Cover Image Presentation */}
              <View
                style={[
                  styles.imageContainer,
                  isWide && styles.imageContainerWide,
                ]}
              >
                <Image
                  source={
                    !imgError && currentBook.coverImage
                      ? { uri: currentBook.coverImage }
                      : require('../../../assets/BookCover.jpg')
                  }
                  style={[styles.coverImage, isWide && styles.coverImageWide]}
                  resizeMode="cover"
                  onError={() => setImgError(true)}
                />

                {/* Shopee Mall / Official Tag */}
                <View style={styles.mallTag}>
                  <Text style={styles.mallTagText}>Chính Hãng</Text>
                </View>

                {discountPercent > 0 && (
                  <View style={styles.shopeeDiscountTag}>
                    <Text style={styles.shopeeDiscountPercent}>
                      -{discountPercent}%
                    </Text>
                    <Text style={styles.shopeeDiscountLabel}>GIẢM</Text>
                  </View>
                )}
              </View>

              {/* Right / Content Area */}
              <View
                style={[
                  styles.contentSection,
                  isWide && styles.contentSectionWide,
                ]}
              >
                {/* Price Box - Shopee Theme */}
                <View style={styles.shopeePriceCard}>
                  <View style={styles.priceRow}>
                    <Text style={styles.shopeeCurrency}>₫</Text>
                    <Text style={styles.shopeePriceNumber}>
                      {new Intl.NumberFormat('vi-VN').format(currentBook.price)}
                    </Text>

                    {currentBook.originalPrice &&
                    currentBook.originalPrice > currentBook.price ? (
                      <Text style={styles.shopeeOriginalPrice}>
                        {formatPrice(currentBook.originalPrice)}
                      </Text>
                    ) : null}

                    {discountPercent > 0 ? (
                      <View style={styles.discountPill}>
                        <Text style={styles.discountPillText}>
                          Tiết kiệm {discountPercent}%
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.flashDealBanner}>
                    <Feather name="zap" size={13} color="#EE4D2D" />
                    <Text style={styles.flashDealText}>
                      RẺ VÔ ĐỊCH - Cam kết giá tốt nhất thị trường
                    </Text>
                  </View>
                </View>

                {/* Book Title & Rating Stats */}
                <View style={styles.infoCard}>
                  <View style={styles.titleWrap}>
                    <View style={styles.favBadge}>
                      <Text style={styles.favBadgeText}>Yêu Thích+</Text>
                    </View>
                    <Text style={styles.bookTitle}>{currentBook.title}</Text>
                  </View>

                  <View style={styles.metaRow}>
                    {/* Stars */}
                    <View style={styles.starCluster}>
                      <Text style={styles.ratingNumber}>
                        {currentBook.rating
                          ? currentBook.rating.toFixed(1)
                          : '5.0'}
                      </Text>
                      <View style={styles.stars}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <FontAwesome
                            key={s}
                            name="star"
                            size={12}
                            color="#EE4D2D"
                            style={{ marginRight: 2 }}
                          />
                        ))}
                      </View>
                    </View>

                    <View style={styles.metaDivider} />

                    <View style={styles.reviewStat}>
                      <Text style={styles.reviewStatNum}>
                        {currentBook.reviewsCount || 140}
                      </Text>
                      <Text style={styles.reviewStatLabel}>Đánh Giá</Text>
                    </View>

                    <View style={styles.metaDivider} />

                    <View style={styles.soldStat}>
                      <Text style={styles.soldStatNum}>
                        {currentBook.stock > 0
                          ? `Còn ${currentBook.stock}`
                          : 'Hết hàng'}
                      </Text>
                      <Text style={styles.soldStatLabel}>Trong kho</Text>
                    </View>
                  </View>
                </View>

                {/* Shipping & Shopee Assurance Perks */}
                <View style={styles.perksCard}>
                  <View style={styles.perkRow}>
                    <Feather name="truck" size={16} color="#059669" />
                    <View style={styles.perkTextWrap}>
                      <Text style={styles.perkTitle}>Miễn Phí Vận Chuyển</Text>
                      <Text style={styles.perkDesc}>
                        Freeship tối đa 20.000đ cho đơn hàng từ 200.000đ
                      </Text>
                    </View>
                  </View>

                  <View style={styles.perkDivider} />

                  <View style={styles.perkRow}>
                    <MaterialCommunityIcons
                      name="shield-check-outline"
                      size={18}
                      color="#2563EB"
                    />
                    <View style={styles.perkTextWrap}>
                      <Text style={styles.perkTitle}>BookStore Đảm Bảo</Text>
                      <Text style={styles.perkDesc}>
                        Đổi trả miễn phí 7 ngày • 100% Sách chuẩn NXB
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Specification Table */}
                <View style={styles.specCard}>
                  <Text style={styles.sectionHeaderTitle}>CHI TIẾT SẢN PHẨM</Text>

                  <View style={styles.specRow}>
                    <Text style={styles.specLabel}>Tác giả</Text>
                    <Text style={styles.specValue}>{currentBook.author}</Text>
                  </View>

                  <View style={styles.specRow}>
                    <Text style={styles.specLabel}>Thể loại</Text>
                    <Text style={styles.specValue}>{currentBook.category}</Text>
                  </View>

                  <View style={styles.specRow}>
                    <Text style={styles.specLabel}>Tình trạng</Text>
                    <Text
                      style={[
                        styles.specValue,
                        currentBook.stock > 0
                          ? { color: '#059669', fontWeight: '700' }
                          : { color: '#DC2626', fontWeight: '700' },
                      ]}
                    >
                      {currentBook.stock > 0
                        ? `Còn hàng (${currentBook.stock} cuốn)`
                        : 'Tạm hết hàng'}
                    </Text>
                  </View>

                  <View style={styles.specRow}>
                    <Text style={styles.specLabel}>Gửi từ</Text>
                    <Text style={styles.specValue}>Hà Nội</Text>
                  </View>
                </View>

                {/* Quantity Stepper Selector */}
                {currentBook.stock > 0 && (
                  <View style={styles.quantityCard}>
                    <Text style={styles.quantityTitle}>Số Lượng Mua</Text>
                    <View style={styles.stepperWrap}>
                      <TouchableOpacity
                        style={[
                          styles.shopeeStepBtn,
                          safeQuantity <= 1 && styles.stepBtnDisabled,
                        ]}
                        onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={safeQuantity <= 1}
                      >
                        <Feather
                          name="minus"
                          size={14}
                          color={safeQuantity <= 1 ? '#CBD5E1' : '#0F172A'}
                        />
                      </TouchableOpacity>

                      <Text style={styles.shopeeQuantityNumber}>
                        {safeQuantity}
                      </Text>

                      <TouchableOpacity
                        style={[
                          styles.shopeeStepBtn,
                          safeQuantity >= currentBook.stock &&
                            styles.stepBtnDisabled,
                        ]}
                        onPress={() =>
                          setQuantity((q) =>
                            Math.min(currentBook.stock, q + 1)
                          )
                        }
                        disabled={safeQuantity >= currentBook.stock}
                      >
                        <Feather
                          name="plus"
                          size={14}
                          color={
                            safeQuantity >= currentBook.stock
                              ? '#CBD5E1'
                              : '#0F172A'
                          }
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Product Description */}
                <View style={styles.descCard}>
                  <Text style={styles.sectionHeaderTitle}>MÔ TẢ SẢN PHẨM</Text>
                  <Text
                    style={styles.descContent}
                    numberOfLines={isDescExpanded ? undefined : 4}
                  >
                    {currentBook.description ||
                      'Cuốn sách cung cấp kiến thức giá trị, bố cục khoa học, bản in chất lượng cao thích hợp cho mọi độc giả.'}
                  </Text>
                  {currentBook.description && currentBook.description.length > 140 && (
                    <TouchableOpacity
                      style={styles.expandDescBtn}
                      onPress={() => setIsDescExpanded((v) => !v)}
                    >
                      <Text style={styles.expandDescText}>
                        {isDescExpanded ? 'Thu gọn' : 'Xem thêm'}
                      </Text>
                      <Feather
                        name={isDescExpanded ? 'chevron-up' : 'chevron-down'}
                        size={15}
                        color="#EE4D2D"
                      />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Shopee-Style Sticky Bottom Action Bar */}
          <View style={styles.shopeeBottomBar}>
            {/* Quick Chat / Support Action */}
            <TouchableOpacity
              style={styles.bottomIconBtn}
              onPress={() =>
                showToast('Hỗ trợ tư vấn trực tuyến: 1900 6868 (BookStore)')
              }
              hitSlop={6}
            >
              <MaterialCommunityIcons
                name="chat-processing-outline"
                size={21}
                color="#EE4D2D"
              />
              <Text style={styles.bottomIconText}>Chat ngay</Text>
            </TouchableOpacity>

            <View style={styles.bottomBarDivider} />

            {/* Quick Cart Shortcut */}
            <TouchableOpacity
              style={styles.bottomIconBtn}
              onPress={handleOpenCartFromDetail}
              hitSlop={6}
            >
              <Feather name="shopping-bag" size={20} color="#0F172A" />
              {cartCount > 0 && (
                <View style={styles.bottomCartBadge}>
                  <Text style={styles.bottomCartBadgeText}>
                    {cartCount > 99 ? '99+' : cartCount}
                  </Text>
                </View>
              )}
              <Text style={styles.bottomIconText}>Giỏ hàng</Text>
            </TouchableOpacity>

            {/* Shopee "Thêm Vào Giỏ Hàng" Button */}
            <TouchableOpacity
              style={[
                styles.shopeeAddToCartBtn,
                currentBook.stock <= 0 && styles.shopeeBtnDisabled,
              ]}
              disabled={currentBook.stock <= 0}
              onPress={handleAddToCart}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="cart-plus"
                size={19}
                color={currentBook.stock <= 0 ? '#94A3B8' : '#EE4D2D'}
              />
              <Text
                style={[
                  styles.shopeeAddToCartText,
                  currentBook.stock <= 0 && { color: '#94A3B8' },
                ]}
                numberOfLines={1}
              >
                Thêm Vào Giỏ
              </Text>
            </TouchableOpacity>

            {/* Shopee "Mua Ngay" Button */}
            <TouchableOpacity
              style={[
                styles.shopeeBuyNowBtn,
                currentBook.stock <= 0 && styles.shopeeBuyNowDisabled,
              ]}
              disabled={currentBook.stock <= 0}
              onPress={handleBuyNow}
              activeOpacity={0.85}
            >
              <Text style={styles.shopeeBuyNowText}>
                {currentBook.stock > 0 ? 'Mua Ngay' : 'Hết Hàng'}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    width: '100%',
    height: '100%',
  },
  backdropWide: {
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  backdropPressable: {
    zIndex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    width: '100%',
    height: '100%',
  },
  dialogCard: {
    flex: 1,
    width: '100%',
    maxWidth: 920,
    height: '92%',
    maxHeight: 840,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.25,
    shadowRadius: 28,
    elevation: 20,
    zIndex: 10,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 10,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#EE4D2D',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  wideBodyRow: {
    flexDirection: 'row',
    padding: 20,
    gap: 24,
    alignItems: 'flex-start',
  },
  imageContainer: {
    width: '100%',
    height: 330,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  imageContainerWide: {
    width: 320,
    height: 420,
    borderRadius: 16,
    overflow: 'hidden',
  },
  coverImage: {
    width: 220,
    height: 300,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  coverImageWide: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  mallTag: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: '#D0011B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  mallTagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  shopeeDiscountTag: {
    position: 'absolute',
    top: 14,
    right: 14,
    backgroundColor: '#FEE2E2',
    borderColor: '#F87171',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    alignItems: 'center',
  },
  shopeeDiscountPercent: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '900',
  },
  shopeeDiscountLabel: {
    color: '#DC2626',
    fontSize: 9,
    fontWeight: '800',
  },
  contentSection: {
    gap: 12,
    marginTop: 8,
  },
  contentSectionWide: {
    flex: 1,
    marginTop: 0,
  },
  shopeePriceCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  shopeeCurrency: {
    fontSize: 18,
    fontWeight: '800',
    color: '#EE4D2D',
  },
  shopeePriceNumber: {
    fontSize: 28,
    fontWeight: '900',
    color: '#EE4D2D',
  },
  shopeeOriginalPrice: {
    fontSize: 14,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
    marginLeft: 4,
  },
  discountPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginLeft: 6,
  },
  discountPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  flashDealBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF5F1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 10,
  },
  flashDealText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EE4D2D',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  favBadge: {
    backgroundColor: '#EE4D2D',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 3,
  },
  favBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  bookTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 24,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 12,
  },
  starCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EE4D2D',
    textDecorationLine: 'underline',
  },
  stars: {
    flexDirection: 'row',
  },
  metaDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#E2E8F0',
  },
  reviewStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewStatNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  reviewStatLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  soldStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  soldStatNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  soldStatLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  perksCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  perkTextWrap: {
    flex: 1,
  },
  perkTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  perkDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  perkDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 10,
  },
  specCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  specRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  specLabel: {
    width: 110,
    fontSize: 13,
    color: '#64748B',
  },
  specValue: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  quantityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  quantityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    overflow: 'hidden',
  },
  shopeeStepBtn: {
    width: 36,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  stepBtnDisabled: {
    backgroundColor: '#F1F5F9',
  },
  shopeeQuantityNumber: {
    width: 44,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
  },
  descCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  descContent: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 22,
  },
  expandDescBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    gap: 4,
  },
  expandDescText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#EE4D2D',
  },
  shopeeBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 8,
  },
  bottomIconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    position: 'relative',
  },
  bottomIconText: {
    fontSize: 10,
    color: '#475569',
    marginTop: 2,
    fontWeight: '500',
  },
  bottomBarDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
  },
  bottomCartBadge: {
    position: 'absolute',
    top: -4,
    right: 4,
    backgroundColor: '#EE4D2D',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bottomCartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  shopeeAddToCartBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 8,
    backgroundColor: '#FFF1ED',
    borderWidth: 1,
    borderColor: '#FDBA74',
    gap: 6,
    paddingHorizontal: 6,
  },
  shopeeAddToCartText: {
    color: '#EE4D2D',
    fontSize: 13,
    fontWeight: '700',
  },
  shopeeBuyNowBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 8,
    backgroundColor: '#EE4D2D',
    paddingHorizontal: 6,
  },
  shopeeBuyNowText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  shopeeBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  shopeeBuyNowDisabled: {
    backgroundColor: '#CBD5E1',
  },
});

