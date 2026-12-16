import { apiGet } from "./api";
import type { CategoryRow } from "../types/categories/categories";

// revalidate: so no servidor (cache de dados do Next). No navegador e ignorado.
export async function fetchCategories(revalidate?: number): Promise<CategoryRow[]> {
    return (await apiGet<CategoryRow[]>("/api/store/categories", revalidate)) ?? [];
}
