import { apiGet, apiPost } from "./api";
import type { SkuStock, StoreProduct } from "../types/product/products";

export async function fetchProducts(options?: {
    featured?: boolean;
    category_slug?: string;
    flag?: "is_new" | "is_bestseller" | "is_outlet";
    limit?: number;
    q?: string;
}): Promise<StoreProduct[]> {
    const params = new URLSearchParams();
    if (options?.featured) params.set("featured", "true");
    if (options?.category_slug) params.set("category", options.category_slug);
    if (options?.flag) params.set("flag", options.flag);
    if (options?.limit) params.set("limit", String(options.limit));
    if (options?.q) params.set("q", options.q);

    return (await apiGet<StoreProduct[]>(`/api/store/products?${params}`)) ?? [];
}

export async function fetchProduct(idOrSlug: string): Promise<StoreProduct | null> {
    return apiGet<StoreProduct>(`/api/store/products/${idOrSlug}`);
}

// Versão do SERVIDOR (page.tsx do produto). A página esperava a API a cada
// visita (Vercel nos EUA -> Render no Oregon): no celular a tela ficava em branco
// ~2 s antes de começar a baixar qualquer coisa. Com 60 s de cache, quem chega
// pelo anúncio recebe o HTML na hora. O estoque continua vindo ao vivo (busca no
// navegador) e o preço do pedido é recalculado no backend.
export async function fetchProductServer(idOrSlug: string): Promise<StoreProduct | null> {
    return apiGet<StoreProduct>(`/api/store/products/${idOrSlug}`, 60);
}

export async function fetchProductStock(idOrSlug: string): Promise<SkuStock[]> {
    return (await apiGet<SkuStock[]>(`/api/store/products/${idOrSlug}/stock`)) ?? [];
}

export async function trackProductView(id: string): Promise<void> {
    await apiPost(`/api/store/products/${id}/view`).catch(() => { });
}