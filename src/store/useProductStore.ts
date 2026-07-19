import { create } from 'zustand';
import { db, type Product } from '../db/database';

interface ProductStoreState {
  addProduct: (product: Omit<Product, 'createdAt'>) => Promise<string>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<string>;
  deleteProduct: (id: string) => Promise<void>;
}

export const useProductStore = create<ProductStoreState>(() => ({
  addProduct: async (product) => {
    return await db.products.add({
      ...product,
      createdAt: new Date().toISOString()
    }) as string;
  },
  updateProduct: async (id, updates) => {
    return await db.products.update(id, updates) as unknown as string;
  },
  deleteProduct: async (id) => {
    return await db.products.delete(id);
  }
}));
