"use client";

import { useState } from "react";
import { usarCatalogoDaPagina } from "../../services/productsService";
import type { StoreProduct } from "../../types/product/products";

// Entrega ao navegador o catalogo que o servidor ja buscou. Precisa vir ANTES
// da pagina na arvore: roda na montagem (inicializador do useState), antes do
// useEffect da pagina pedir o catalogo. Nao desenha nada.
export function CatalogoDaPagina({ catalogo }: { catalogo: StoreProduct[] | null }) {
    useState(() => {
        if (catalogo && typeof window !== "undefined") usarCatalogoDaPagina(catalogo);
        return null;
    });
    return null;
}
