import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, ShoppingBag, X } from 'lucide-react';
import {
  COLORS,
  formatEgp,
  FREE_SHIPPING_THRESHOLD_EGP,
  ProductCategory,
  ProductItem,
  PRODUCTS,
} from '../data/kalapaData';
import { useStore } from '../context/StoreContext';

const CATEGORIES: Array<{ id: ProductCategory; labelAr: string; labelEn: string }> = [
  { id: 'all', labelAr: 'جميع المنتجات', labelEn: 'All Products' },
  { id: 'jars', labelAr: 'برطمانات ٢٥٠ جم', labelEn: '250g Classic Jars' },
  { id: 'family', labelAr: 'عبوات العائلة ٥٠٠ جم', labelEn: '500g Family Jars' },
  { id: 'bundles', labelAr: 'بوكسات وعروض التوفير', labelEn: 'Tasting Boxes & Gifts' },
];

export const ShopOverlay: React.FC = () => {
  const {
    lang,
    shopOpen,
    setShopOpen,
    setCartOpen,
    addToCart,
    cartCount,
  } = useStore();

  const [category, setCategory] = useState<ProductCategory>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [detailQty, setDetailQty] = useState(1);

  const isAr = lang === 'ar';

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = PRODUCTS.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.subtitleAr.toLowerCase().includes(q) ||
        p.descriptionAr.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.priceEgp - b.priceEgp);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.priceEgp - a.priceEgp);
    }
    return list;
  }, [category, query, sortBy]);

  if (!shopOpen) return null;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: COLORS.white, color: COLORS.ink }}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'متجر كالابا الإلكتروني' : 'KALAPA Online Store'}
    >
      {/* Top Bar Contract: 3 clean zones */}
      <header
        className="flex items-center justify-between gap-4 px-5 sm:px-10 py-4 shrink-0"
        style={{ borderBottom: '1px solid rgba(81, 55, 43, 0.12)' }}
      >
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => setShopOpen(false)}
          className={`whitespace-nowrap shrink-0 cursor-pointer text-2xl sm:text-3xl font-bold ${
            isAr ? 'font-ruqaa' : 'font-serif-en'
          }`}
          style={{ color: COLORS.ink, background: 'none', border: 'none', padding: 0 }}
        >
          {isAr ? 'متجر كالابا' : 'KALAPA SHOP'}
        </button>

        {/* Zone 2: Category Navigation Tabs (Desktop) */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className="whitespace-nowrap shrink-0 cursor-pointer pb-1 transition-colors"
                style={{
                  color: active ? COLORS.ink : COLORS.bodyBrown,
                  borderBottom: active ? `2px solid ${COLORS.ink}` : '2px solid transparent',
                }}
              >
                {isAr ? cat.labelAr : cat.labelEn}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Cart CTA & Close */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="kalapa-pill flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {isAr ? `السلة (${cartCount})` : `Bag (${cartCount})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShopOpen(false)}
            aria-label={isAr ? 'إغلاق المتجر' : 'Close store'}
            className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-black/5"
            style={{ color: COLORS.ink }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Scrollable Store Body */}
      <div className="overlay-scroll flex-1">
        <div className="max-w-6xl mx-auto px-5 sm:px-10 py-8 sm:py-12">
          {/* Editorial Storefront Hero Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#51372B]/12">
            <div>
              <p className="text-xs sm:text-sm font-medium mb-2" style={{ color: COLORS.bodyBrown }}>
                {isAr
                  ? `الأسعار بالجنيه المصري · شحن مجاني للطلبات فوق ${formatEgp(FREE_SHIPPING_THRESHOLD_EGP, 'ar')} · إنستا باي وفودافون كاش وفوري`
                  : `Priced in EGP · Free shipping over ${formatEgp(FREE_SHIPPING_THRESHOLD_EGP, 'en')} · InstaPay, Wallets & COD`}
              </p>
              <h1
                className={`text-3xl sm:text-5xl font-bold leading-tight ${
                  isAr ? 'font-ruqaa' : 'font-serif-en'
                }`}
                style={{ color: COLORS.ink }}
              >
                {isAr ? 'مجموعة كالابا الحرفية من جوز الهند' : 'Artisanal Coconut Kaya Collection'}
              </h1>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <div className="relative">
                <Search
                  className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 opacity-50 ${
                    isAr ? 'right-3.5' : 'left-3.5'
                  }`}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث عن نكهة أو بوكس...' : 'Search flavours or packs...'}
                  className={`w-full sm:w-56 py-2.5 text-sm rounded-lg outline-none transition-colors ${
                    isAr ? 'pr-10 pl-3' : 'pl-10 pr-3'
                  }`}
                  style={{
                    backgroundColor: COLORS.orbit,
                    border: '1px solid rgba(81, 55, 43, 0.14)',
                    color: COLORS.ink,
                  }}
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label={isAr ? 'ترتيب المنتجات' : 'Sort products'}
                className="py-2.5 px-3 text-sm rounded-lg outline-none cursor-pointer"
                style={{
                  backgroundColor: COLORS.orbit,
                  border: '1px solid rgba(81, 55, 43, 0.14)',
                  color: COLORS.ink,
                }}
              >
                <option value="featured">{isAr ? 'الأكثر رواجاً' : 'Featured'}</option>
                <option value="price-asc">{isAr ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}</option>
                <option value="price-desc">{isAr ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}</option>
              </select>
            </div>
          </div>

          {/* Mobile / Tablet Category Filter Tabs */}
          <div className="flex lg:hidden items-center gap-2 overflow-x-auto py-4">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? COLORS.ink : COLORS.orbit,
                    color: active ? COLORS.cream : COLORS.ink,
                  }}
                >
                  {isAr ? cat.labelAr : cat.labelEn}
                </button>
              );
            })}
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="py-20 text-center">
              <p className="font-ruqaa text-2xl mb-2" style={{ color: COLORS.ink }}>
                {isAr ? 'لم نجد منتجات تطابق بحثك' : 'No matching products found'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="mt-3 px-5 py-2 text-sm font-semibold rounded-full cursor-pointer"
                style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
              >
                {isAr ? 'عرض جميع المنتجات' : 'Reset filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mt-8">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="group flex flex-col rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: COLORS.orbit,
                    border: '1px solid rgba(81, 55, 43, 0.1)',
                  }}
                >
                  {/* Product Visual */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProduct(product);
                      setDetailQty(1);
                    }}
                    className="relative w-full aspect-[4/3] overflow-hidden cursor-pointer flex items-center justify-center p-4"
                    style={{ backgroundColor: '#E8E0D1' }}
                  >
                    <img
                      src={product.imageUrl}
                      alt={isAr ? product.nameAr : product.nameEn}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </button>

                  {/* Card Details */}
                  <div className="p-5 flex flex-col flex-1">
                    {/* Clean unboxed metadata */}
                    <div
                      className="flex items-center gap-2 text-xs mb-1.5"
                      style={{ color: COLORS.bodyBrown }}
                    >
                      <span>{isAr ? product.weightAr : product.weightEn}</span>
                      {product.tagAr && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold" style={{ color: COLORS.ink }}>
                            {isAr ? product.tagAr : product.tagEn}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProduct(product);
                        setDetailQty(1);
                      }}
                      className={`text-start text-xl sm:text-2xl font-bold leading-snug cursor-pointer hover:opacity-75 transition-opacity ${
                        isAr ? 'font-ruqaa' : 'font-serif-en'
                      }`}
                      style={{ color: COLORS.ink, background: 'none', border: 'none', padding: 0 }}
                    >
                      {isAr ? product.nameAr : product.nameEn}
                    </button>

                    <p
                      className="text-xs sm:text-sm mt-1.5 line-clamp-2 flex-1"
                      style={{ color: COLORS.bodyBrown, lineHeight: 1.6 }}
                    >
                      {isAr ? product.subtitleAr : product.subtitleEn}
                    </p>

                    {/* Price & Quick Add Baseline */}
                    <div className="flex items-center justify-between gap-3 pt-4 mt-4 border-t border-[#51372B]/10">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-base sm:text-lg font-bold" style={{ color: COLORS.ink }}>
                          {formatEgp(product.priceEgp, lang)}
                        </span>
                        {product.compareAtEgp && (
                          <span
                            className="text-xs line-through opacity-55"
                            style={{ color: COLORS.bodyBrown }}
                          >
                            {formatEgp(product.compareAtEgp, lang)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => addToCart(product.id, 1)}
                        className="kalapa-pill px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
                      >
                        {isAr ? 'أضف للسلة' : 'Add to bag'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Local Payment Trust Footer Strip */}
          <footer
            className="mt-14 pt-8 pb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs sm:text-sm"
            style={{
              borderTop: '1px solid rgba(81, 55, 43, 0.14)',
              color: COLORS.bodyBrown,
            }}
          >
            <div>
              {isAr
                ? 'طرق الدفع المدعومة في مصر: إنستا باي · فودافون وأورانج واتصالات كاش · فوري · بطاقات ميزة وفيزا · الدفع عند الاستلام · تقسيط فاليو'
                : 'Egypt Local Payments: InstaPay · Mobile Wallets · Fawry · Meeza / Visa · Cash on Delivery · valU 0% Installments'}
            </div>
            <div className="whitespace-nowrap shrink-0 font-semibold" style={{ color: COLORS.ink }}>
              {isAr ? 'كود خصم ١٠٪: KALAPA10' : '10% Promo: KALAPA10'}
            </div>
          </footer>
        </div>
      </div>

      {/* Product Detail Quick-View Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(23, 19, 10, 0.62)' }}
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
            style={{
              backgroundColor: COLORS.white,
              border: '1px solid rgba(81, 55, 43, 0.16)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="relative aspect-square md:aspect-auto flex items-center justify-center p-6"
              style={{ backgroundColor: '#E8E0D1' }}
            >
              <img
                src={selectedProduct.imageUrl}
                alt={isAr ? selectedProduct.nameAr : selectedProduct.nameEn}
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-72 object-contain"
              />
            </div>

            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs" style={{ color: COLORS.bodyBrown }}>
                    <span>{isAr ? selectedProduct.weightAr : selectedProduct.weightEn}</span>
                    {selectedProduct.tagAr && (
                      <>
                        <span className="mx-1.5">·</span>
                        <span className="font-semibold" style={{ color: COLORS.ink }}>
                          {isAr ? selectedProduct.tagAr : selectedProduct.tagEn}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h2
                  className={`text-2xl sm:text-3xl font-bold mt-2 ${
                    isAr ? 'font-ruqaa' : 'font-serif-en'
                  }`}
                  style={{ color: COLORS.ink }}
                >
                  {isAr ? selectedProduct.nameAr : selectedProduct.nameEn}
                </h2>

                <div className="flex items-baseline gap-2.5 mt-2 tabular-nums">
                  <span className="text-xl font-bold" style={{ color: COLORS.ink }}>
                    {formatEgp(selectedProduct.priceEgp, lang)}
                  </span>
                  {selectedProduct.compareAtEgp && (
                    <span className="text-sm line-through opacity-55" style={{ color: COLORS.bodyBrown }}>
                      {formatEgp(selectedProduct.compareAtEgp, lang)}
                    </span>
                  )}
                </div>

                <p className="text-sm mt-3 leading-relaxed" style={{ color: COLORS.bodyBrown }}>
                  {isAr ? selectedProduct.descriptionAr : selectedProduct.descriptionEn}
                </p>

                <div className="mt-4 pt-3 border-t border-[#51372B]/12 text-xs space-y-1.5">
                  <div>
                    <span className="font-semibold" style={{ color: COLORS.ink }}>
                      {isAr ? 'المكونات: ' : 'Ingredients: '}
                    </span>
                    <span style={{ color: COLORS.bodyBrown }}>
                      {selectedProduct.ingredientsAr.join(' · ')}
                    </span>
                  </div>
                  <div style={{ color: COLORS.bodyBrown }}>{selectedProduct.shelfLifeAr}</div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <div
                  className="flex items-center rounded-full px-2 py-1"
                  style={{
                    backgroundColor: COLORS.orbit,
                    border: '1px solid rgba(81, 55, 43, 0.16)',
                  }}
                >
                  <button
                    type="button"
                    aria-label={isAr ? 'إنقاص الكمية' : 'Decrease quantity'}
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-bold tabular-nums">
                    {detailQty}
                  </span>
                  <button
                    type="button"
                    aria-label={isAr ? 'زيادة الكمية' : 'Increase quantity'}
                    onClick={() => setDetailQty((q) => q + 1)}
                    className="w-8 h-8 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(selectedProduct.id, detailQty);
                    setSelectedProduct(null);
                  }}
                  className="kalapa-pill flex-1 py-3 px-5 rounded-full text-sm font-bold cursor-pointer"
                  style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
                >
                  {isAr
                    ? `أضف للسلة — ${formatEgp(selectedProduct.priceEgp * detailQty, 'ar')}`
                    : `Add to bag — ${formatEgp(selectedProduct.priceEgp * detailQty, 'en')}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
