// src/store/index.js
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ===== AUTH STORE =====
export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      store: null,
      token: null,
      isLoading: false,

      login: (token, user, store) => {
        localStorage.setItem('mh_token', token);
        set({ token, user, store });
      },

      logout: () => {
        localStorage.removeItem('mh_token');
        localStorage.removeItem('mh_user');
        set({ token: null, user: null, store: null });
      },

      updateStore: (store) => set({ store }),
      updateUser: (user) => set({ user }),
      isAuthenticated: () => !!get().token,
    }),
    { name: 'markethub-auth', partialize: (s) => ({ user: s.user, store: s.store, token: s.token }) }
  )
);

// ===== CART STORE =====
export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],       // [{ productId, name, price, qty, thumbnail, storeId }]
      storeId: null,   // cart belongs to one store at a time

      addItem: (product, storeId) => {
        const { items, storeId: currentStore } = get();

        // Clear cart if switching stores
        if (currentStore && currentStore !== storeId) {
          if (!window.confirm('سلتك تحتوي على منتجات من متجر آخر. هل تريد تفريغها والبدء من جديد؟')) return false;
          set({ items: [], storeId: null });
        }

        const existing = items.find(i => i.productId === product.id);
        if (existing) {
          set({ items: items.map(i => i.productId === product.id ? { ...i, qty: i.qty + 1 } : i) });
        } else {
          set({
            items: [...items, { productId: product.id, name: product.name, price: product.price, qty: 1, thumbnail: product.thumbnail, storeId }],
            storeId
          });
        }
        return true;
      },

      removeItem: (productId) => set(s => ({ items: s.items.filter(i => i.productId !== productId) })),

      updateQty: (productId, qty) => {
        if (qty <= 0) { get().removeItem(productId); return; }
        set(s => ({ items: s.items.map(i => i.productId === productId ? { ...i, qty } : i) }));
      },

      clear: () => set({ items: [], storeId: null }),

      get total() { return get().items.reduce((sum, i) => sum + i.price * i.qty, 0); },
      get count() { return get().items.reduce((sum, i) => sum + i.qty, 0); },
      get subtotal() { return get().items.reduce((sum, i) => sum + i.price * i.qty, 0); },
    }),
    { name: 'markethub-cart' }
  )
);

// ===== UI STORE =====
export const useUIStore = create((set) => ({
  cartOpen: false,
  toggleCart: () => set(s => ({ cartOpen: !s.cartOpen })),
  closeCart: () => set({ cartOpen: false }),
  openCart: () => set({ cartOpen: true }),
}));
