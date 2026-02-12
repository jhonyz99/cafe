import { createContext, useContext, useState, ReactNode } from "react";
import type { Tables } from "@/integrations/supabase/types";

type MenuItem = Tables<"menu_items">;

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  plateName?: string;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: MenuItem, plateName?: string) => void;
  removeItem: (menuItemId: string, plateName?: string) => void;
  updateQuantity: (menuItemId: string, quantity: number, plateName?: string) => void;
  clearCart: () => void;
  total: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = (menuItem: MenuItem, plateName?: string) => {
    setItems(prev => {
      const existing = prev.find(
        i => i.menuItem.id === menuItem.id && i.plateName === plateName
      );
      if (existing) {
        return prev.map(i =>
          i.menuItem.id === menuItem.id && i.plateName === plateName
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { menuItem, quantity: 1, plateName }];
    });
  };

  const removeItem = (menuItemId: string, plateName?: string) => {
    setItems(prev => prev.filter(
      i => !(i.menuItem.id === menuItemId && i.plateName === plateName)
    ));
  };

  const updateQuantity = (menuItemId: string, quantity: number, plateName?: string) => {
    if (quantity <= 0) return removeItem(menuItemId, plateName);
    setItems(prev =>
      prev.map(i =>
        i.menuItem.id === menuItemId && i.plateName === plateName
          ? { ...i, quantity }
          : i
      )
    );
  };

  const clearCart = () => setItems([]);

  const total = items.reduce((sum, i) => sum + i.menuItem.price * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, total, itemCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
