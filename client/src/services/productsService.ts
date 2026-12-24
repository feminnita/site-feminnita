import { API_URL, apiGet, apiPost } from "./api";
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

    // Catalogo completo que veio junto com a pagina: usa uma vez, sem esperar a API.
    if (!options && catalogoDaPagina) {
        const lista = catalogoDaPagina;
        catalogoDaPagina = null;
        return lista;
    }

    return (await apiGet<StoreProduct[]>(`/api/store/products?${params}`)) ?? [];
}

// 16/12: as vitrines (/produtos, /busca) so pediam o catalogo a API DEPOIS que a
// pagina abria no celular — mais 1 a 4 s de esqueleto cinza para quem chegava
// pelo anuncio. Agora o servidor ja manda o catalogo junto com a pagina (cache
// de 60 s, como a pagina do produto) e a 1a busca do navegador usa ele.
// Vale UMA vez: a proxima busca (outra pagina, carrinho) vai a API como antes.
let catalogoDaPagina: StoreProduct[] | null = null;

export function usarCatalogoDaPagina(lista: StoreProduct[]): void {
    catalogoDaPagina = lista;
}

// Versao do SERVIDOR (60 s de cache). null = API fora: a pagina cai no jeito
// antigo (busca no navegador) em vez de guardar uma vitrine vazia no cache.
export async function fetchProductsServer(options?: {
    flag?: "is_new" | "is_bestseller" | "is_outlet";
}): Promise<StoreProduct[] | null> {
    const params = new URLSearchParams();
    if (options?.flag) params.set("flag", options.flag);
    return apiGet<StoreProduct[]>(`/api/store/products?${params}`, 60);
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

// A API respondeu 404: o produto nao existe mais (diferente de "API fora", que
// tambem devolve null acima e nao pode virar 404 para o Google). So e chamada
// quando o produto veio null.
export async function produtoNaoExiste(idOrSlug: string): Promise<boolean> {
    try {
        const r = await fetch(`${API_URL}/api/store/products/${idOrSlug}`, {
            cache: "no-store",
            signal: AbortSignal.timeout(10000),
        });
        return r.status === 404;
    } catch {
        return false;
    }
}

export async function fetchProductStock(idOrSlug: string): Promise<SkuStock[]> {
    return (await apiGet<SkuStock[]>(`/api/store/products/${idOrSlug}/stock`)) ?? [];
}

export async function trackProductView(id: string): Promise<void> {
    await apiPost(`/api/store/products/${id}/view`).catch(() => { });
}