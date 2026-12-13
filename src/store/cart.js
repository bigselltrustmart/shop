import { create } from 'zustand'
import { persist } from 'zustand/middleware'

function lineKey(productId, variantId) {
  return `${productId}::${variantId || 'base'}`
}

export const useCart = create(
  persist(
    (set, get) => ({
      items: [],

      addItem(productId, variantId = null, quantity = 1) {
        const key = lineKey(productId, variantId)
        const qty = Math.max(1, Math.min(99, Number(quantity) || 1))
        const existing = get().items.find((item) => item.key === key)
        if (existing) {
          set({
            items: get().items.map((item) =>
              item.key === key ? { ...item, quantity: Math.min(99, item.quantity + qty) } : item
            ),
          })
          return
        }
        set({ items: [...get().items, { key, productId, variantId, quantity: qty }] })
      },

      updateQuantity(key, quantity) {
        const qty = Math.max(0, Math.min(99, Number(quantity) || 0))
        if (qty === 0) {
          set({ items: get().items.filter((item) => item.key !== key) })
          return
        }
        set({ items: get().items.map((item) => (item.key === key ? { ...item, quantity: qty } : item)) })
      },

      removeItem(key) {
        set({ items: get().items.filter((item) => item.key !== key) })
      },

      clear() {
        set({ items: [] })
      },
    }),
    {
      name: 'trustmart-cart-v1',
      version: 1,
      partialize: (state) => ({ items: state.items }),
    }
  )
)

export function useCartCount() {
  return useCart((state) => state.items.reduce((sum, item) => sum + item.quantity, 0))
}
