import { api } from "../lib/axios";
import type {
  ProductCategory,
  ProductCategoryPayload,
  CategoryManufacturer,
  CategoryModel,
} from "../types/productCategory";

export const productCategoryService = {
  getAll: async (): Promise<ProductCategory[]> => {
    const { data } = await api.get<ProductCategory[]>("/product-categories");
    return data;
  },
  getById: async (id: string): Promise<ProductCategory> => {
    const { data } = await api.get<ProductCategory>(`/product-categories/${id}`);
    return data;
  },
  getManufacturers: async (categoryId: string): Promise<CategoryManufacturer[]> => {
    const { data } = await api.get<CategoryManufacturer[]>(
      `/product-categories/${categoryId}/manufacturers`
    );
    return data;
  },
  getModels: async (categoryId: string, manufacturerId: string): Promise<CategoryModel[]> => {
    const { data } = await api.get<CategoryModel[]>(
      `/product-categories/${categoryId}/manufacturers/${manufacturerId}/models`
    );
    return data;
  },
  create: async (payload: ProductCategoryPayload): Promise<ProductCategory> => {
    const { data } = await api.post<ProductCategory>("/product-categories", payload);
    return data;
  },
  update: async (id: string, payload: ProductCategoryPayload): Promise<ProductCategory> => {
    const { data } = await api.put<ProductCategory>(`/product-categories/${id}`, payload);
    return data;
  },
  toggleActive: async (id: string): Promise<ProductCategory> => {
    const { data } = await api.patch<ProductCategory>(`/product-categories/${id}/toggle-active`);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/product-categories/${id}`);
  },
};