"use client";

import { useMemo, useState } from "react";
import { MAX_PRICE, filterProducts, sortProducts } from "../../utils/catalog";
import { groupSizes } from "../../utils/sizes";
import type { StoreProduct } from "../../types/product/products";
import type { SortOption } from "../../types/catalog/catalog";

// 16/12: tamanho, preço e ordenação nas páginas de categoria e de marcador
// (Outlet, Lançamentos, Mais Vendidos). Antes só /produtos tinha — quem entrava
// pelo menu em "Plus Size" ou "Outlet" rolava a página toda procurando o 50.
// Mesma regra de filtro de /produtos (filterProducts/sortProducts), sem busca
// por texto: a lista já vem recortada pela categoria ou pelo marcador.
export function useFiltrosDaVitrine(products: StoreProduct[]) {
    const [sizes, setSizes] = useState<string[]>([]);
    const [maxPrice, setMaxPrice] = useState(MAX_PRICE);
    const [sort, setSort] = useState<SortOption>("relevance");

    const availableSizes = useMemo(
        () => groupSizes(products.flatMap((p) => p.availableSizes ?? p.sizes)),
        [products],
    );

    const filtrados = useMemo(() => {
        const lista = filterProducts(
            products,
            { query: "", category: "all", colors: [], sizes, maxPrice, sort },
            { colors: [], categories: [], sizes: availableSizes },
        );
        return sortProducts(lista, sort);
    }, [products, sizes, maxPrice, sort, availableSizes]);

    const activeCount = sizes.length + (maxPrice < MAX_PRICE ? 1 : 0);

    const clearAll = () => {
        setSizes([]);
        setMaxPrice(MAX_PRICE);
        setSort("relevance");
    };

    return {
        filtrados,
        filtrando: activeCount > 0,
        clearAll,
        // Props prontas para o <FilterBar />.
        barra: {
            availableSizes,
            sizes,
            onToggleSize: (size: string) =>
                setSizes((prev) =>
                    prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size],
                ),
            maxPrice,
            maxPriceLimit: MAX_PRICE,
            onMaxPriceChange: setMaxPrice,
            sort,
            onSortChange: setSort,
            resultCount: filtrados.length,
            activeCount,
            onClearAll: clearAll,
        },
    };
}
