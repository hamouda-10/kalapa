import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  COLORS,
  formatEgp,
  FREE_SHIPPING_THRESHOLD_EGP,
  GOVERNORATES,
  PAYMENT_METHODS,
  PaymentMethodId,
} from '../data/kalapaData';
import { OrderRecord, useStore } from '../context/StoreContext';

type DrawerStep = 'cart' | 'checkout' | 'receipt';

const WALLET_PROVIDERS = [
  'فودافون كاش',
  'أورانج كاش',
  'اتصالات كاش',
  'WE Pay',
];

export const CartCheckoutDrawer: React.FC = () => {
  const {
    lang,
    cart,
    cartOpen,
    setCartOpen,
    setShopOpen,
    subtotalEgp,
    promoCode,
    discountEgp,
    governorateId,
    setGovernorateId,
    shippingEgp,
    applyPromoCode,
    clearPromoCode,
    updateQuantity,
    removeFromCart,
    placeOrder,
    showToast,
  } = useStore();

  const [step, setStep] = useState<DrawerStep>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Delivery form state
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Local Egyptian payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('instapay');
  const [instapayRef, setInstapayRef] = useState('');
  const [walletProvider, setWalletProvider] = useState(WALLET_PROVIDERS[0]);
  const [walletPhone, setWalletPhone] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [installmentProvider, setInstallmentProvider] = useState<'valU' | 'Souhoola'>('valU');
  const [installmentMonths, setInstallmentMonths] = useState<3 | 6>(3);
  const [formError, setFormError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);

  const isAr = lang === 'ar';

  const afterDiscount = Math.max(0, subtotalEgp - discountEgp);
  const codFeeEgp =
    paymentMethod === 'cod' && afterDiscount > 0 && afterDiscount < FREE_SHIPPING_THRESHOLD_EGP
      ? 15
      : 0;
  const grandTotalEgp = afterDiscount + shippingEgp + codFeeEgp;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_EGP - afterDiscount);

  const selectedGov = useMemo(
    () => GOVERNORATES.find((g) => g.id === governorateId) || GOVERNORATES[0],
    [governorateId]
  );

  if (!cartOpen) return null;

  const handleClose = () => {
    setCartOpen(false);
    if (step === 'receipt') {
      setStep('cart');
      setCompletedOrder(null);
    }
  };

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyPromoCode(promoInput);
    setPromoFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setPromoInput('');
  };

  const handleCopyInstapay = () => {
    navigator.clipboard?.writeText('kalapa.eg@instapay').catch(() => {});
    showToast(isAr ? 'تم نسخ عنوان إنستا باي: kalapa.eg@instapay' : 'Copied kalapa.eg@instapay');
  };

  const handleCompleteOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (customerName.trim().length < 3) {
      setFormError(isAr ? 'يرجى إدخال الاسم بالكامل' : 'Please enter your full name');
      return;
    }
    const cleanPhone = phone.replace(/\s+/g, '');
    if (!/^(01[0125][0-9]{8}|(\+?20)?1[0125][0-9]{8})$/.test(cleanPhone)) {
      setFormError(
        isAr
          ? 'يرجى إدخال رقم موبايل مصري صحيح (مثال: 01012345678)'
          : 'Please enter a valid Egyptian mobile number (e.g. 01012345678)'
      );
      return;
    }
    if (address.trim().length < 8) {
      setFormError(
        isAr
          ? 'يرجى إدخال عنوان التوصيل بالتفصيل (الشارع، العمارة، الشقة)'
          : 'Please enter your full street & apartment address'
      );
      return;
    }

    let paymentMeta = '';
    if (paymentMethod === 'instapay') {
      paymentMeta = instapayRef.trim()
        ? `إنستا باي (مرجع: ${instapayRef.trim()})`
        : 'إنستا باي — kalapa.eg@instapay';
    } else if (paymentMethod === 'wallet') {
      const wp = (walletPhone.trim() || cleanPhone).replace(/\s+/g, '');
      if (wp.length < 10) {
        setFormError(isAr ? 'يرجى إدخال رقم المحفظة الإلكترونية' : 'Enter your mobile wallet number');
        return;
      }
      paymentMeta = `${walletProvider} (${wp})`;
    } else if (paymentMethod === 'fawry') {
      const fawryCode = String(Math.floor(700000000 + Math.random() * 299999999));
      paymentMeta = `كود فوري: ${fawryCode} (صالح ٤٨ ساعة)`;
    } else if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 14 || cardExp.trim().length < 4 || cardCvv.trim().length < 3) {
        setFormError(
          isAr
            ? 'يرجى استكمال بيانات بطاقة ميزة أو فيزا بشكل صحيح'
            : 'Please complete card number, expiry, and CVV'
        );
        return;
      }
      paymentMeta = `بطاقة بنكية تنتهي بـ ${digits.slice(-4)}`;
    } else if (paymentMethod === 'cod') {
      paymentMeta = 'الدفع نقداً للمندوب عند الاستلام';
    } else if (paymentMethod === 'installments') {
      if (grandTotalEgp < 500) {
        setFormError(
          isAr
            ? 'خيار التقسيط متاح للطلبات بقيمة ٥٠٠ ج.م أو أكثر'
            : 'Installments require a minimum order of 500 EGP'
        );
        return;
      }
      const monthly = Math.ceil(grandTotalEgp / installmentMonths);
      paymentMeta = `تقسيط ${installmentProvider} — ${installmentMonths} شهور (${formatEgp(monthly, 'ar')}/شهر)`;
    }

    const orderNumber = `KLP-${Math.floor(10000 + Math.random() * 89999)}`;
    const record: OrderRecord = {
      orderNumber,
      createdAt: new Date().toLocaleString('ar-EG'),
      customerName: customerName.trim(),
      phone: cleanPhone,
      governorateAr: selectedGov.nameAr,
      address: notes.trim() ? `${address.trim()} — (${notes.trim()})` : address.trim(),
      paymentMethod,
      paymentMeta,
      items: cart.map((c) => ({
        id: c.product.id,
        nameAr: c.product.nameAr,
        nameEn: c.product.nameEn,
        quantity: c.quantity,
        priceEgp: c.product.priceEgp,
      })),
      subtotalEgp,
      discountEgp,
      shippingEgp,
      codFeeEgp,
      totalEgp: grandTotalEgp,
      etaAr: selectedGov.etaAr,
    };

    placeOrder(record);
    setCompletedOrder(record);
    setStep('receipt');
  };

  const renderPaymentIcon = (id: PaymentMethodId) => {
    switch (id) {
      case 'instapay':
        return <Building2 className="w-4 h-4 shrink-0" />;
      case 'wallet':
        return <Smartphone className="w-4 h-4 shrink-0" />;
      case 'fawry':
        return <Receipt className="w-4 h-4 shrink-0" />;
      case 'card':
        return <CreditCard className="w-4 h-4 shrink-0" />;
      case 'cod':
        return <Banknote className="w-4 h-4 shrink-0" />;
      case 'installments':
        return <CreditCard className="w-4 h-4 shrink-0" />;
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[60] flex justify-end"
      style={{ backgroundColor: 'rgba(23, 19, 10, 0.56)' }}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'سلة التسوق وإتمام الدفع' : 'Shopping Bag and Checkout'}
    >
      <aside
        className="w-full max-w-lg h-full flex flex-col shadow-2xl"
        style={{ backgroundColor: COLORS.white, color: COLORS.ink }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div
          className="flex items-center justify-between px-6 py-4 shrink-0"
          style={{ borderBottom: '1px solid rgba(81, 55, 43, 0.12)' }}
        >
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label={isAr ? 'العودة للسلة' : 'Back to cart'}
                className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5"
              >
                {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              </button>
            )}
            <h2 className={`text-2xl sm:text-3xl font-bold ${isAr ? 'font-ruqaa' : 'font-serif-en'}`}>
              {step === 'cart'
                ? isAr
                  ? 'سلة المشتريات'
                  : 'YOUR BASKET'
                : step === 'checkout'
                  ? isAr
                    ? 'إتمام الطلب والدفع'
                    : 'CHECKOUT (EGP)'
                  : isAr
                    ? 'تم تأكيد طلبك بنجاح'
                    : 'ORDER CONFIRMED'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={isAr ? 'إغلاق السلة' : 'Close drawer'}
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="overlay-scroll flex-1 px-6 py-5">
          {/* STEP 1: CART */}
          {step === 'cart' && (
            <>
              {cart.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="font-ruqaa text-3xl mb-2" style={{ color: COLORS.ink }}>
                    {isAr ? 'السلة فارغة حالياً' : 'Your basket is empty'}
                  </p>
                  <p className="text-sm mb-6" style={{ color: COLORS.bodyBrown }}>
                    {isAr
                      ? 'اكتشف نكهات كالابا الطبيعية المحضّرة من جوز الهند الطازج وبوكسات التوفير.'
                      : 'Explore our handcrafted coconut kaya jars and tasting boxes.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setShopOpen(true);
                    }}
                    className="kalapa-pill px-6 py-3 rounded-full text-sm font-bold cursor-pointer"
                    style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
                  >
                    {isAr ? 'تصفّح منتجات المتجر' : 'Browse Store'}
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Free Shipping Bar */}
                  <div
                    className="p-3.5 rounded-xl text-xs sm:text-sm"
                    style={{
                      backgroundColor: COLORS.orbit,
                      border: '1px solid rgba(81, 55, 43, 0.1)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-medium">
                        {remainingForFreeShipping === 0
                          ? isAr
                            ? 'تهانينا! حصلت على شحن مجاني داخل مصر'
                            : 'You unlocked FREE shipping across Egypt!'
                          : isAr
                            ? `أضف ${formatEgp(remainingForFreeShipping, 'ar')} للحصول على شحن مجاني`
                            : `Add ${formatEgp(remainingForFreeShipping, 'en')} for free shipping`}
                      </span>
                      <span className="tabular-nums font-bold">
                        {Math.min(
                          100,
                          Math.round((afterDiscount / FREE_SHIPPING_THRESHOLD_EGP) * 100)
                        )}
                        %
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden bg-[#51372B]/15">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            (afterDiscount / FREE_SHIPPING_THRESHOLD_EGP) * 100
                          )}%`,
                          backgroundColor: COLORS.ink,
                        }}
                      />
                    </div>
                  </div>

                  {/* Cart Items */}
                  <div className="divide-y divide-[#51372B]/10">
                    {cart.map(({ product, quantity }) => (
                      <div key={product.id} className="py-4 flex items-center gap-4">
                        <div
                          className="w-18 h-18 rounded-lg shrink-0 flex items-center justify-center p-1.5"
                          style={{ backgroundColor: '#E8E0D1' }}
                        >
                          <img
                            src={product.imageUrl}
                            alt={isAr ? product.nameAr : product.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-lg font-bold truncate ${
                              isAr ? 'font-ruqaa' : 'font-serif-en'
                            }`}
                          >
                            {isAr ? product.nameAr : product.nameEn}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: COLORS.bodyBrown }}>
                            {isAr ? product.weightAr : product.weightEn} ·{' '}
                            <span className="tabular-nums font-semibold" style={{ color: COLORS.ink }}>
                              {formatEgp(product.priceEgp, lang)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-2.5">
                            <div
                              className="inline-flex items-center rounded-full px-1.5 py-0.5"
                              style={{
                                backgroundColor: COLORS.orbit,
                                border: '1px solid rgba(81, 55, 43, 0.14)',
                              }}
                            >
                              <button
                                type="button"
                                aria-label={isAr ? 'إنقاص' : 'Decrease'}
                                onClick={() => updateQuantity(product.id, quantity - 1)}
                                className="w-7 h-7 flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-7 text-center text-xs font-bold tabular-nums">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={isAr ? 'زيادة' : 'Increase'}
                                onClick={() => updateQuantity(product.id, quantity + 1)}
                                className="w-7 h-7 flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(product.id)}
                              aria-label={isAr ? 'حذف المنتج' : 'Remove item'}
                              className="p-1.5 opacity-60 hover:opacity-100 cursor-pointer transition-opacity"
                              style={{ color: COLORS.ink }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Promo Code */}
                  <form onSubmit={handlePromoSubmit} className="pt-2">
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: COLORS.bodyBrown }}>
                      {isAr ? 'كود الخصم (جرّب KALAPA10)' : 'Promo code (try KALAPA10)'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="KALAPA10"
                        className="flex-1 px-3 py-2 text-sm rounded-lg outline-none uppercase"
                        style={{
                          backgroundColor: COLORS.orbit,
                          border: '1px solid rgba(81, 55, 43, 0.16)',
                        }}
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
                      >
                        {isAr ? 'تطبيق' : 'Apply'}
                      </button>
                    </div>
                    {promoCode && (
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-800">
                          {isAr
                            ? `تم تفعيل الكود ${promoCode} (-${formatEgp(discountEgp, 'ar')})`
                            : `Code ${promoCode} active (-${formatEgp(discountEgp, 'en')})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            clearPromoCode();
                            setPromoFeedback(null);
                          }}
                          className="underline cursor-pointer"
                        >
                          {isAr ? 'إزالة' : 'Remove'}
                        </button>
                      </div>
                    )}
                    {promoFeedback && !promoCode && (
                      <p
                        className={`mt-1.5 text-xs ${
                          promoFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                        }`}
                      >
                        {promoFeedback.text}
                      </p>
                    )}
                  </form>

                  {/* Governorate Shipping Estimator */}
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: COLORS.bodyBrown }}>
                      {isAr ? 'محافظة التوصيل في مصر' : 'Egypt Delivery Governorate'}
                    </label>
                    <select
                      value={governorateId}
                      onChange={(e) => setGovernorateId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg outline-none cursor-pointer"
                      style={{
                        backgroundColor: COLORS.orbit,
                        border: '1px solid rgba(81, 55, 43, 0.16)',
                      }}
                    >
                      {GOVERNORATES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isAr
                            ? `${g.nameAr} — ${formatEgp(g.feeEgp, 'ar')} (${g.etaAr})`
                            : `${g.nameEn} — ${formatEgp(g.feeEgp, 'en')}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 2: CHECKOUT & LOCAL EGYPTIAN PAYMENTS */}
          {step === 'checkout' && (
            <form id="kalapa-checkout-form" onSubmit={handleCompleteOrder} className="space-y-6">
              {/* Customer Delivery Info */}
              <section className="space-y-3">
                <h3 className={`text-xl font-bold ${isAr ? 'font-ruqaa' : 'font-serif-en'}`}>
                  {isAr ? '١. بيانات التوصيل' : '1. Delivery Details'}
                </h3>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: COLORS.bodyBrown }}>
                    {isAr ? 'الاسم بالكامل *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={isAr ? 'مثال: أحمد محمود' : 'e.g. Ahmed Mahmoud'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg outline-none"
                    style={{
                      backgroundColor: COLORS.orbit,
                      border: '1px solid rgba(81, 55, 43, 0.16)',
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: COLORS.bodyBrown }}>
                      {isAr ? 'رقم الموبايل المصري *' : 'Egyptian Mobile *'}
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg outline-none tabular-nums"
                      style={{
                        backgroundColor: COLORS.orbit,
                        border: '1px solid rgba(81, 55, 43, 0.16)',
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: COLORS.bodyBrown }}>
                      {isAr ? 'المحافظة *' : 'Governorate *'}
                    </label>
                    <select
                      value={governorateId}
                      onChange={(e) => setGovernorateId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg outline-none"
                      style={{
                        backgroundColor: COLORS.orbit,
                        border: '1px solid rgba(81, 55, 43, 0.16)',
                      }}
                    >
                      {GOVERNORATES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isAr ? g.nameAr : g.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: COLORS.bodyBrown }}>
                    {isAr ? 'العنوان بالتفصيل *' : 'Full Street Address *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={
                      isAr
                        ? 'المنطقة، اسم الشارع، رقم العمارة، الدور والشقة'
                        : 'District, street, building, floor & apartment'
                    }
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg outline-none"
                    style={{
                      backgroundColor: COLORS.orbit,
                      border: '1px solid rgba(81, 55, 43, 0.16)',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: COLORS.bodyBrown }}>
                    {isAr ? 'ملاحظات للمندوب (اختياري)' : 'Delivery Notes (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={isAr ? 'مثال: الاتصال قبل الوصول بنصف ساعة' : 'e.g. Call 30 mins before arrival'}
                    className="w-full px-3.5 py-2 text-sm rounded-lg outline-none"
                    style={{
                      backgroundColor: COLORS.orbit,
                      border: '1px solid rgba(81, 55, 43, 0.14)',
                    }}
                  />
                </div>
              </section>

              {/* Local Egyptian Payment Methods */}
              <section className="space-y-3 pt-4 border-t border-[#51372B]/12">
                <h3 className={`text-xl font-bold ${isAr ? 'font-ruqaa' : 'font-serif-en'}`}>
                  {isAr ? '٢. اختر طريقة الدفع بالجنيه المصري' : '2. Choose Local Payment Method (EGP)'}
                </h3>

                <div className="space-y-2.5">
                  {PAYMENT_METHODS.map((pm) => {
                    const selected = paymentMethod === pm.id;
                    const disabled =
                      pm.minOrderEgp !== undefined && grandTotalEgp < pm.minOrderEgp;
                    return (
                      <div
                        key={pm.id}
                        className="rounded-xl transition-colors"
                        style={{
                          backgroundColor: selected ? COLORS.orbit : 'transparent',
                          border: selected
                            ? `1.5px solid ${COLORS.ink}`
                            : '1px solid rgba(81, 55, 43, 0.14)',
                          opacity: disabled ? 0.55 : 1,
                        }}
                      >
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => setPaymentMethod(pm.id)}
                          className="w-full p-3.5 flex items-start justify-between gap-3 text-start cursor-pointer disabled:cursor-not-allowed"
                        >
                          <div className="flex items-start gap-3">
                            <span className="mt-0.5">{renderPaymentIcon(pm.id)}</span>
                            <div>
                              <div className="text-sm font-bold" style={{ color: COLORS.ink }}>
                                {isAr ? pm.nameAr : pm.nameEn}
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: COLORS.bodyBrown }}>
                                {pm.subtitleAr}
                              </div>
                            </div>
                          </div>
                          <span
                            className="text-xs font-semibold whitespace-nowrap shrink-0"
                            style={{ color: COLORS.ink }}
                          >
                            {pm.feeNoteAr}
                          </span>
                        </button>

                        {/* Method-specific interactive fields */}
                        {selected && pm.id === 'instapay' && (
                          <div className="px-4 pb-4 pt-1 space-y-2.5 text-xs">
                            <div
                              className="flex items-center justify-between p-2.5 rounded-lg"
                              style={{ backgroundColor: COLORS.white }}
                            >
                              <div>
                                <span style={{ color: COLORS.bodyBrown }}>
                                  {isAr ? 'عنوان إنستا باي (IPA): ' : 'InstaPay IPA: '}
                                </span>
                                <strong dir="ltr" className="font-mono">
                                  kalapa.eg@instapay
                                </strong>
                              </div>
                              <button
                                type="button"
                                onClick={handleCopyInstapay}
                                className="flex items-center gap-1 font-semibold cursor-pointer hover:opacity-75"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>{isAr ? 'نسخ' : 'Copy'}</span>
                              </button>
                            </div>
                            <input
                              type="text"
                              value={instapayRef}
                              onChange={(e) => setInstapayRef(e.target.value)}
                              placeholder={
                                isAr
                                  ? 'رقم مرجع التحويل أو حسابك على إنستا باي (اختياري)'
                                  : 'Transfer reference or your IPA (optional)'
                              }
                              className="w-full px-3 py-2 text-xs rounded-lg outline-none"
                              style={{
                                backgroundColor: COLORS.white,
                                border: '1px solid rgba(81, 55, 43, 0.14)',
                              }}
                            />
                          </div>
                        )}

                        {selected && pm.id === 'wallet' && (
                          <div className="px-4 pb-4 pt-1 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              {WALLET_PROVIDERS.map((wp) => (
                                <button
                                  key={wp}
                                  type="button"
                                  onClick={() => setWalletProvider(wp)}
                                  className="py-2 px-2.5 rounded-lg font-semibold cursor-pointer text-center"
                                  style={{
                                    backgroundColor:
                                      walletProvider === wp ? COLORS.ink : COLORS.white,
                                    color: walletProvider === wp ? COLORS.cream : COLORS.ink,
                                    border: '1px solid rgba(81, 55, 43, 0.14)',
                                  }}
                                >
                                  {wp}
                                </button>
                              ))}
                            </div>
                            <input
                              type="tel"
                              dir="ltr"
                              value={walletPhone}
                              onChange={(e) => setWalletPhone(e.target.value)}
                              placeholder="010 / 011 / 012 / 015..."
                              className="w-full px-3 py-2 text-xs rounded-lg outline-none tabular-nums"
                              style={{
                                backgroundColor: COLORS.white,
                                border: '1px solid rgba(81, 55, 43, 0.14)',
                              }}
                            />
                          </div>
                        )}

                        {selected && pm.id === 'fawry' && (
                          <div
                            className="mx-4 mb-4 p-2.5 rounded-lg text-xs"
                            style={{ backgroundColor: COLORS.white, color: COLORS.bodyBrown }}
                          >
                            {isAr
                              ? 'سيتم إصدار رقم مرجعي فوري فوراً بعد تأكيد الطلب للدفع في أي ماكينة فوري أو تطبيق myFawry خلال ٤٨ ساعة.'
                              : 'A unique Fawry reference number will be generated upon confirmation, valid for 48 hours.'}
                          </div>
                        )}

                        {selected && pm.id === 'card' && (
                          <div className="px-4 pb-4 pt-1 space-y-2 text-xs">
                            <input
                              type="text"
                              value={cardHolder}
                              onChange={(e) => setCardHolder(e.target.value)}
                              placeholder={isAr ? 'الاسم على البطاقة' : 'Cardholder Name'}
                              className="w-full px-3 py-2 rounded-lg outline-none"
                              style={{
                                backgroundColor: COLORS.white,
                                border: '1px solid rgba(81, 55, 43, 0.14)',
                              }}
                            />
                            <input
                              type="text"
                              dir="ltr"
                              inputMode="numeric"
                              maxLength={19}
                              value={cardNumber}
                              onChange={(e) => setCardNumber(e.target.value)}
                              placeholder="5078 03•• •••• •••• (Meeza / Visa / MC)"
                              className="w-full px-3 py-2 rounded-lg outline-none tabular-nums"
                              style={{
                                backgroundColor: COLORS.white,
                                border: '1px solid rgba(81, 55, 43, 0.14)',
                              }}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                dir="ltr"
                                maxLength={5}
                                value={cardExp}
                                onChange={(e) => setCardExp(e.target.value)}
                                placeholder="MM/YY"
                                className="px-3 py-2 rounded-lg outline-none tabular-nums"
                                style={{
                                  backgroundColor: COLORS.white,
                                  border: '1px solid rgba(81, 55, 43, 0.14)',
                                }}
                              />
                              <input
                                type="password"
                                dir="ltr"
                                maxLength={4}
                                value={cardCvv}
                                onChange={(e) => setCardCvv(e.target.value)}
                                placeholder="CVV"
                                className="px-3 py-2 rounded-lg outline-none tabular-nums"
                                style={{
                                  backgroundColor: COLORS.white,
                                  border: '1px solid rgba(81, 55, 43, 0.14)',
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {selected && pm.id === 'installments' && (
                          <div className="px-4 pb-4 pt-1 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              {(['valU', 'Souhoola'] as const).map((prov) => (
                                <button
                                  key={prov}
                                  type="button"
                                  onClick={() => setInstallmentProvider(prov)}
                                  className="py-2 rounded-lg font-semibold cursor-pointer"
                                  style={{
                                    backgroundColor:
                                      installmentProvider === prov ? COLORS.ink : COLORS.white,
                                    color:
                                      installmentProvider === prov ? COLORS.cream : COLORS.ink,
                                    border: '1px solid rgba(81, 55, 43, 0.14)',
                                  }}
                                >
                                  {prov === 'valU' ? 'فاليو valU' : 'سهولة Souhoola'}
                                </button>
                              ))}
                            </div>
                            <div className="grid grid-cols-2 gap-2 tabular-nums">
                              {([3, 6] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setInstallmentMonths(m)}
                                  className="py-2 px-2 rounded-lg font-semibold cursor-pointer"
                                  style={{
                                    backgroundColor:
                                      installmentMonths === m ? COLORS.ink : COLORS.white,
                                    color: installmentMonths === m ? COLORS.cream : COLORS.ink,
                                    border: '1px solid rgba(81, 55, 43, 0.14)',
                                  }}
                                >
                                  {isAr
                                    ? `${m} شهور · ${formatEgp(Math.ceil(grandTotalEgp / m), 'ar')}/شهر`
                                    : `${m} mos · ${formatEgp(Math.ceil(grandTotalEgp / m), 'en')}/mo`}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {formError && (
                <div className="p-3 rounded-lg text-xs font-semibold bg-red-50 text-red-800 border border-red-200">
                  {formError}
                </div>
              )}
            </form>
          )}

          {/* STEP 3: RECEIPT */}
          {step === 'receipt' && completedOrder && (
            <div className="space-y-5 py-2">
              <div
                className="p-5 rounded-2xl text-center"
                style={{
                  backgroundColor: COLORS.orbit,
                  border: '1px solid rgba(81, 55, 43, 0.12)',
                }}
              >
                <CheckCircle2 className="w-11 h-11 mx-auto mb-3 text-emerald-700" />
                <h3 className="font-ruqaa text-3xl font-bold" style={{ color: COLORS.ink }}>
                  {isAr ? 'شكراً لطلبك من كالابا' : 'Thank you for your KALAPA order'}
                </h3>
                <p className="text-sm mt-1 tabular-nums" style={{ color: COLORS.bodyBrown }}>
                  {isAr ? `رقم الطلب: #${completedOrder.orderNumber}` : `Order #${completedOrder.orderNumber}`}
                </p>
                <p className="text-xs mt-2 font-semibold" style={{ color: COLORS.ink }}>
                  {isAr
                    ? `التوصيل المتوقع إلى ${completedOrder.governorateAr}: ${completedOrder.etaAr}`
                    : `Estimated delivery to ${completedOrder.governorateAr}: ${completedOrder.etaAr}`}
                </p>
              </div>

              <div
                className="p-4 rounded-xl space-y-2 text-sm"
                style={{ border: '1px solid rgba(81, 55, 43, 0.12)' }}
              >
                <div className="flex justify-between gap-2">
                  <span style={{ color: COLORS.bodyBrown }}>{isAr ? 'العميل:' : 'Customer:'}</span>
                  <span className="font-semibold">{completedOrder.customerName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: COLORS.bodyBrown }}>{isAr ? 'الموبايل:' : 'Phone:'}</span>
                  <span className="font-semibold tabular-nums" dir="ltr">
                    {completedOrder.phone}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: COLORS.bodyBrown }}>{isAr ? 'طريقة الدفع:' : 'Payment:'}</span>
                  <span className="font-semibold text-end">{completedOrder.paymentMeta}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: COLORS.bodyBrown }}>{isAr ? 'العنوان:' : 'Address:'}</span>
                  <span className="text-end max-w-[65%]">{completedOrder.address}</span>
                </div>
              </div>

              <div
                className="p-4 rounded-xl space-y-2 text-sm tabular-nums"
                style={{ backgroundColor: COLORS.orbit }}
              >
                {completedOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span>
                      {isAr ? item.nameAr : item.nameEn} × {item.quantity}
                    </span>
                    <span className="font-semibold">
                      {formatEgp(item.priceEgp * item.quantity, lang)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 mt-2 border-t border-[#51372B]/15 flex justify-between font-bold text-base">
                  <span>{isAr ? 'الإجمالي المدفوع' : 'Total'}</span>
                  <span>{formatEgp(completedOrder.totalEgp, lang)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="kalapa-pill w-full py-3.5 rounded-full text-sm font-bold cursor-pointer"
                style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
              >
                {isAr ? 'العودة إلى تجربة كالابا' : 'Return to KALAPA'}
              </button>
            </div>
          )}
        </div>

        {/* Sticky Footer Totals & Primary CTA */}
        {step !== 'receipt' && cart.length > 0 && (
          <div
            className="px-6 py-4 shrink-0 space-y-3"
            style={{
              backgroundColor: COLORS.orbit,
              borderTop: '1px solid rgba(81, 55, 43, 0.14)',
            }}
          >
            <div className="space-y-1.5 text-xs sm:text-sm tabular-nums">
              <div className="flex justify-between">
                <span style={{ color: COLORS.bodyBrown }}>{isAr ? 'المجموع الفرعي' : 'Subtotal'}</span>
                <span>{formatEgp(subtotalEgp, lang)}</span>
              </div>
              {discountEgp > 0 && (
                <div className="flex justify-between text-emerald-800 font-medium">
                  <span>{isAr ? `خصم (${promoCode})` : `Discount (${promoCode})`}</span>
                  <span>- {formatEgp(discountEgp, lang)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span style={{ color: COLORS.bodyBrown }}>
                  {isAr ? `الشحن (${selectedGov.nameAr})` : `Shipping (${selectedGov.nameEn})`}
                </span>
                <span className={shippingEgp === 0 ? 'text-emerald-800 font-semibold' : ''}>
                  {shippingEgp === 0
                    ? isAr
                      ? 'مجاني'
                      : 'Free'
                    : formatEgp(shippingEgp, lang)}
                </span>
              </div>
              {codFeeEgp > 0 && step === 'checkout' && (
                <div className="flex justify-between">
                  <span style={{ color: COLORS.bodyBrown }}>
                    {isAr ? 'رسوم الدفع عند الاستلام' : 'COD Collection Fee'}
                  </span>
                  <span>{formatEgp(codFeeEgp, lang)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#51372B]/15 text-base font-bold">
                <span>{isAr ? 'الإجمالي بالجنيه المصري' : 'Total (EGP)'}</span>
                <span>{formatEgp(grandTotalEgp, lang)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="kalapa-pill w-full py-3.5 rounded-full text-sm font-bold cursor-pointer"
                style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
              >
                {isAr
                  ? `متابعة لإتمام الطلب — ${formatEgp(grandTotalEgp, 'ar')}`
                  : `Proceed to Checkout — ${formatEgp(grandTotalEgp, 'en')}`}
              </button>
            ) : (
              <button
                type="submit"
                form="kalapa-checkout-form"
                className="kalapa-pill w-full py-3.5 rounded-full text-sm font-bold cursor-pointer"
                style={{ backgroundColor: COLORS.ink, color: COLORS.cream }}
              >
                {isAr
                  ? `تأكيد الطلب — ${formatEgp(grandTotalEgp, 'ar')}`
                  : `Confirm Order — ${formatEgp(grandTotalEgp, 'en')}`}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
