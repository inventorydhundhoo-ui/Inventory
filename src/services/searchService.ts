import { api } from "../lib/axios";
import type { GlobalSearchResult } from "../types/search";

export const searchService = {
  search: async (term: string): Promise<GlobalSearchResult> => {
    const { data } = await api.get<GlobalSearchResult>("/search", { params: { q: term } });
    return data;
  },
};