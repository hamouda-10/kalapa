import React from 'react';
import { Package, ShoppingBag, Store, X } from 'lucide-react';
import { COLORS, formatEgp } from '../data/kalapaData';
import { useStore } from '../context/StoreContext';
import { StageController } from './KalapaStage';

interface MenuDrawerProps {
  controllerRef: React.MutableRefObject<StageController | null>;
}

const CHAPTERS = [
  { t: 0, heroP: 0, labelAr: 'البداية — كسر جوز الهند', labelEn: '01. The Coconut Pour' },
  { t: 1, heroP: 1, labelAr: 'إغلاق البرطمان ثلاثي الأبعاد', labelEn: '02. Lid Drop' },
  { t: 2, heroP: 1, labelAr: 'المكونات الطبيعية الأربعة', labelEn: '03. Four Ingredients' },
  { t: 3, heroP: 1, labelAr: 'معرض النكهات الستة', labelEn: '04. 3D Flavour Carousel' },
  { t: 9, heroP: 1, labelAr: 'حكاية كالابا التراثية', labelEn: '05. Our Story' },
];

export const MenuDrawer: React.FC<MenuDrawerProps> = ({ controllerRef }) => {
  const {
    lang,
    toggleLang,
    menuOpen,
    setMenuOpen,
    setShopOpen,
    setCartOpen,
    ordersOpen,
    setOrdersOpen,
    cartCount,
    orders,
  } = useStore();

  const isAr = lang === 'ar';

  return (
    <>
      {menuOpen && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[55] flex justify-start"
          style={{ backgroundColor: 'rgba(23, 19, 10, 0.56)' }}
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'قائمة التنقل' : 'Navigation Menu'}
        >
          <nav
            className="w-full max-w-sm h-full flex flex-col justify-between p-6 sm:p-8 shadow-2xl"
            style={{ backgroundColor: COLORS.white, color: COLORS.ink }}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#51372B]/12">
                <span className={`text-3xl font-bold ${isAr ? 'font-ruqaa' : 'font-serif-en'}`}>
                  {isAr ? 'كالابا' : 'KALAPA'}
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
                  className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-6 space-y-1">
                <div className="text-xs font-semibold mb-3" style={{ color: COLORS.bodyBrown }}>
                  {isAr ? 'فصول التجربة التفاعلية' : 'EXPERIENCE CHAPTERS'}
                </div>
                {CHAPTERS.map((ch) => (
                  <button
                    key={ch.t}
                    type="button"
                    onClick={() => {
                      controllerRef.current?.jumpTo(ch.t, ch.heroP);
                      setMenuOpen(false);
                    }}
                    className={`w-full text-start py-2.5 px-3 rounded-lg text-xl font-bold cursor-pointer transition-colors hover:bg-[#51372B]/8 ${
                      isAr ? 'font-ruqaa' : 'font-serif-en text-base'
                    }`}
                  >
                    {isAr ? ch.labelAr : ch.labelEn}
                  </button>
                ))}
              </div>

              <div className="mt-7 pt-6 border-t border-[#51372B]/12 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShopOpen(true);
                  }}
                  className="kalapa-pill w-full py-3 px-4 rounded-full text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
                >
                  <Store className="w-4 h-4" />
                  <span>{isAr ? 'تصفّح المتجر الكامل (ج.م)' : 'Open Full Store (EGP)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setCartOpen(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-full text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                  style={{
                    backgroundColor: COLORS.orbit,
                    color: COLORS.ink,
                    border: '1px solid rgba(81, 55, 43, 0.14)',
                  }}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isAr ? `سلة التسوق (${cartCount})` : `Shopping Bag (${cartCount})`}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setOrdersOpen(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-full text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                  style={{
                    backgroundColor: 'transparent',
                    color: COLORS.ink,
                    border: '1px solid rgba(81, 55, 43, 0.14)',
                  }}
                >
                  <Package className="w-4 h-4" />
                  <span>{isAr ? `طلباتي السابقة (${orders.length})` : `My Orders (${orders.length})`}</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[#51372B]/12 flex items-center justify-between text-xs">
              <span style={{ color: COLORS.bodyBrown }}>
                {isAr ? 'توصيل لجميع محافظات مصر' : 'Delivering across Egypt'}
              </span>
              <button
                type="button"
                onClick={toggleLang}
                className="font-bold underline cursor-pointer"
              >
                {isAr ? 'English' : 'العربية'}
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Past Orders Modal */}
      {ordersOpen && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(23, 19, 10, 0.6)' }}
          onClick={() => setOrdersOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg max-h-[82vh] rounded-2xl flex flex-col overflow-hidden"
            style={{ backgroundColor: COLORS.white, color: COLORS.ink }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#51372B]/12">
              <h2 className={`text-2xl font-bold ${isAr ? 'font-ruqaa' : 'font-serif-en'}`}>
                {isAr ? 'سجل طلباتي' : 'Order History'}
              </h2>
              <button
                type="button"
                onClick={() => setOrdersOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overlay-scroll p-6 space-y-4">
              {orders.length === 0 ? (
                <p className="text-center py-10 text-sm" style={{ color: COLORS.bodyBrown }}>
                  {isAr ? 'لا توجد طلبات مسجلة بعد.' : 'No orders placed yet.'}
                </p>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.orderNumber}
                    className="p-4 rounded-xl space-y-2 text-xs sm:text-sm"
                    style={{
                      backgroundColor: COLORS.orbit,
                      border: '1px solid rgba(81, 55, 43, 0.12)',
                    }}
                  >
                    <div className="flex items-center justify-between font-bold tabular-nums">
                      <span>#{ord.orderNumber}</span>
                      <span>{formatEgp(ord.totalEgp, lang)}</span>
                    </div>
                    <div className="text-xs" style={{ color: COLORS.bodyBrown }}>
                      {ord.createdAt} · {ord.governorateAr}
                    </div>
                    <div className="text-xs font-medium">{ord.paymentMeta}</div>
                    <div className="pt-2 border-t border-[#51372B]/10 space-y-1 text-xs">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {isAr ? it.nameAr : it.nameEn} × {it.quantity}
                          </span>
                          <span className="tabular-nums">
                            {formatEgp(it.priceEgp * it.quantity, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
