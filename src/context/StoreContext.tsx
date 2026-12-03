import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  FREE_SHIPPING_THRESHOLD_EGP,
  GOVERNORATES,
  PaymentMethodId,
  ProductItem,
  PRODUCTS,
  PROMO_CODES,
} from '../data/kalapaData';

export type Lang = 'ar' | 'en';

export interface CartEntry {
  product: ProductItem;
  quantity: number;
}

export interface OrderRecord {
  orderNumber: string;
  createdAt: string;
  customerName: string;
  phone: string;
  governorateAr: string;
  address: string;
  paymentMethod: PaymentMethodId;
  paymentMeta: string;
  items: Array<{ id: string; nameAr: string; nameEn: string; quantity: number; priceEgp: number }>;
  subtotalEgp: number;
  discountEgp: number;
  shippingEgp: number;
  codFeeEgp: number;
  totalEgp: number;
  etaAr: string;
}

interface StoreContextValue {
  lang: Lang;
  toggleLang: () => void;
  cart: CartEntry[];
  cartCount: number;
  subtotalEgp: number;
  promoCode: string;
  promoDiscountPercent: number;
  discountEgp: number;
  governorateId: string;
  setGovernorateId: (id: string) => void;
  shippingEgp: number;
  applyPromoCode: (code: string) => { ok: boolean; message: string };
  clearPromoCode: () => void;
  addToCart: (productId: string, qty?: number) => void;
  updateQuantity: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  shopOpen: boolean;
  setShopOpen: (v: boolean) => void;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  menuOpen: boolean;
  setMenuOpen: (v: boolean) => void;
  ordersOpen: boolean;
  setOrdersOpen: (v: boolean) => void;
  isOverlayOpen: boolean;
  toast: string | null;
  showToast: (msg: string) => void;
  orders: OrderRecord[];
  placeOrder: (order: OrderRecord) => void;
}

const CART_STORAGE_KEY = 'kalapa_cart_v1';
const ORDERS_STORAGE_KEY = 'kalapa_orders_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>('ar');
  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Array<{ id: string; quantity: number }>;
      const entries: CartEntry[] = [];
      for (const row of parsed) {
        const product = PRODUCTS.find((p) => p.id === row.id);
        if (product && row.quantity > 0) {
          entries.push({ product, quantity: row.quantity });
        }
      }
      return entries;
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as OrderRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [promoCode, setPromoCode] = useState('');
  const [governorateId, setGovernorateId] = useState('cairo');
  const [shopOpen, setShopOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify(cart.map((c) => ({ id: c.product.id, quantity: c.quantity })))
      );
    } catch {
      // ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const addToCart = useCallback(
    (productId: string, qty = 1) => {
      const product = PRODUCTS.find((p) => p.id === productId);
      if (!product) return;
      setCart((prev) => {
        const existing = prev.find((e) => e.product.id === productId);
        if (existing) {
          return prev.map((e) =>
            e.product.id === productId ? { ...e, quantity: e.quantity + qty } : e
          );
        }
        return [...prev, { product, quantity: qty }];
      });
      showToast(
        lang === 'ar'
          ? `تمت إضافة «${product.nameAr}» إلى السلة`
          : `Added ${product.nameEn} to basket`
      );
    },
    [lang, showToast]
  );

  const updateQuantity = useCallback((productId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((e) => e.product.id !== productId);
      return prev.map((e) => (e.product.id === productId ? { ...e, quantity: qty } : e));
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((e) => e.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setPromoCode('');
  }, []);

  const applyPromoCode = useCallback(
    (raw: string) => {
      const clean = raw.trim().toUpperCase();
      if (!clean) {
        return {
          ok: false,
          message: lang === 'ar' ? 'أدخل كود الخصم أولاً' : 'Enter a promo code first',
        };
      }
      const found = PROMO_CODES[clean];
      if (!found) {
        return {
          ok: false,
          message:
            lang === 'ar'
              ? 'كود غير صالح — جرّب KALAPA10 لخصم ١٠٪'
              : 'Invalid code — try KALAPA10 for 10% off',
        };
      }
      setPromoCode(clean);
      return {
        ok: true,
        message: lang === 'ar' ? found.labelAr : `${found.discountPercent}% discount applied`,
      };
    },
    [lang]
  );

  const clearPromoCode = useCallback(() => setPromoCode(''), []);

  const placeOrder = useCallback(
    (order: OrderRecord) => {
      setOrders((prev) => [order, ...prev]);
      setCart([]);
      setPromoCode('');
    },
    []
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotalEgp = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.priceEgp * item.quantity, 0),
    [cart]
  );

  const promoDiscountPercent = promoCode ? PROMO_CODES[promoCode]?.discountPercent || 0 : 0;
  const discountEgp = Math.round((subtotalEgp * promoDiscountPercent) / 100);
  const afterDiscount = Math.max(0, subtotalEgp - discountEgp);

  const gov = GOVERNORATES.find((g) => g.id === governorateId) || GOVERNORATES[0];
  const shippingEgp =
    afterDiscount === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD_EGP ? 0 : gov.feeEgp;

  const isOverlayOpen = shopOpen || cartOpen || menuOpen || ordersOpen;

  const value: StoreContextValue = {
    lang,
    toggleLang,
    cart,
    cartCount,
    subtotalEgp,
    promoCode,
    promoDiscountPercent,
    discountEgp,
    governorateId,
    setGovernorateId,
    shippingEgp,
    applyPromoCode,
    clearPromoCode,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    shopOpen,
    setShopOpen,
    cartOpen,
    setCartOpen,
    menuOpen,
    setMenuOpen,
    ordersOpen,
    setOrdersOpen,
    isOverlayOpen,
    toast,
    showToast,
    orders,
    placeOrder,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
