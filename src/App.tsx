import { useRef } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { KalapaStage, StageController } from './components/KalapaStage';
import { ShopOverlay } from './components/ShopOverlay';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { MenuDrawer } from './components/MenuDrawer';
import { COLORS } from './data/kalapaData';

function ToastBanner() {
  const { toast, setCartOpen, lang } = useStore();
  if (!toast) return null;
  const isAr = lang === 'ar';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-4 px-5 py-3 rounded-full shadow-xl text-sm font-semibold whitespace-nowrap"
      style={{
        backgroundColor: COLORS.dark,
        color: COLORS.cream,
        border: '1px solid rgba(243, 238, 230, 0.2)',
      }}
      role="status"
      aria-live="polite"
    >
      <span>{toast}</span>
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        className="underline font-bold cursor-pointer"
        style={{ color: '#EBBE7C' }}
      >
        {isAr ? 'عرض السلة' : 'View bag'}
      </button>
    </div>
  );
}

function KalapaAppShell() {
  const controllerRef = useRef<StageController | null>(null);

  return (
    <>
      <KalapaStage controllerRef={controllerRef} />
      <ShopOverlay />
      <CartCheckoutDrawer />
      <MenuDrawer controllerRef={controllerRef} />
      <ToastBanner />
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <KalapaAppShell />
    </StoreProvider>
  );
}
