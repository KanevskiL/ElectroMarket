import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ShopContext = createContext(null);
const CART_KEY = 'electromarket_cart_v2';
const COMPARE_KEY = 'electromarket_compare_v2';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function ShopProvider({ children }) {
  const [cart, setCart] = useState(() => readJson(CART_KEY, []));
  const [compareItems, setCompareItems] = useState(() => readJson(COMPARE_KEY, []));
  const [toast, setToast] = useState(null);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(compareItems));
  }, [compareItems]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const addToCart = useCallback(
    (product, quantity = 1) => {
      if (!product?._id) return;
      setCart((prev) => {
        const existing = prev.find((it) => it.product._id === product._id);
        if (existing) {
          return prev.map((it) =>
            it.product._id === product._id
              ? { ...it, quantity: Math.min(20, it.quantity + quantity) }
              : it
          );
        }
        return [...prev, { product, quantity }];
      });
      showToast(`«${product.name}» добавлен в корзину`, 'success');
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((productId, quantity) => {
    const nextQty = Number(quantity);
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((it) => it.product._id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((it) => (it.product._id === productId ? { ...it, quantity: Math.min(20, nextQty) } : it))
    );
  }, []);

  const removeFromCart = useCallback((productId) => {
    setCart((prev) => prev.filter((it) => it.product._id !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleCompare = useCallback(
    (product) => {
      if (!product?._id) return;
      setCompareItems((prev) => {
        const exists = prev.some((p) => p._id === product._id);
        if (exists) {
          showToast(`«${product.name}» убран из сравнения`, 'info');
          return prev.filter((p) => p._id !== product._id);
        }
        if (prev.length >= 4) {
          showToast('В сравнении одновременно может быть не более 4 товаров', 'warn');
          return prev;
        }
        showToast(`«${product.name}» добавлен к сравнению`, 'success');
        return [...prev, product];
      });
    },
    [showToast]
  );

  const setCompareListProducts = useCallback((productsList) => {
    setCompareItems(Array.isArray(productsList) ? productsList.slice(0, 4) : []);
  }, []);

  const clearCompare = useCallback(() => setCompareItems([]), []);

  const cartCount = useMemo(() => cart.reduce((sum, it) => sum + it.quantity, 0), [cart]);
  const cartTotal = useMemo(
    () => Number(cart.reduce((sum, it) => sum + Number(it.product.price) * it.quantity, 0).toFixed(2)),
    [cart]
  );

  const value = useMemo(
    () => ({
      cart,
      cartCount,
      cartTotal,
      compareItems,
      toast,
      showToast,
      dismissToast: () => setToast(null),
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleCompare,
      setCompareListProducts,
      clearCompare,
      isInCompare: (productId) => compareItems.some((p) => p._id === productId)
    }),
    [
      cart,
      cartCount,
      cartTotal,
      compareItems,
      toast,
      showToast,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleCompare,
      setCompareListProducts,
      clearCompare
    ]
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop должен использоваться внутри ShopProvider');
  return ctx;
}
