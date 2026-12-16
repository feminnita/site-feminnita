"use client";

import { ProductCard } from "../product/ProductCard";
import { formatBRL } from "../../lib/minOrder";
import { normalizeColorKey } from "../../utils/product";
import type { CartItem } from "../../types/cart/cart";
import type { StoreProduct } from "../../types/product/products";

const QTD_SUGESTOES = 4;

/**
 * 16/12 (Chris): "complete seu pedido" — peças para chegar ao atacado.
 * Primeiro a MESMA LINHA (categoria) do que já está no carrinho, pesando pela
 * quantidade de peças de cada linha; depois completa com o resto da loja.
 * Só produto com estoque e com foto, e nunca o que já está no carrinho.
 */
export function sugerirParaCompletar(
    itens: CartItem[],
    catalogo: StoreProduct[],
    qtd: number = QTD_SUGESTOES,
): StoreProduct[] {
    const porId = new Map(catalogo.map((p) => [p.id, p]));
    const noCarrinho = new Set(itens.map((i) => i.id));

    // Peças por linha no carrinho ("Pijama Longo" e "Pijama longo" são a mesma).
    const pesoDaLinha = new Map<string, number>();
    for (const i of itens) {
        const cat = i.category ?? porId.get(i.id)?.category;
        if (!cat) continue;
        const k = normalizeColorKey(cat);
        pesoDaLinha.set(k, (pesoDaLinha.get(k) ?? 0) + i.quantity);
    }
    const peso = (p: StoreProduct) => (p.category ? pesoDaLinha.get(normalizeColorKey(p.category)) ?? 0 : 0);

    return catalogo
        .filter(
            (p) =>
                !noCarrinho.has(p.id) &&
                p.active !== false &&
                p.stock > 0 &&
                (p.availableColors?.length ?? 1) > 0 &&
                (p.images?.length ?? 0) > 0,
        )
        .sort(
            (a, b) =>
                peso(b) - peso(a) ||
                Number(b.isBestseller) - Number(a.isBestseller) ||
                (b.view_count ?? 0) - (a.view_count ?? 0),
        )
        .slice(0, qtd);
}

export function CartSugestoes({
    sugestoes,
    faltaParaAtacado,
}: {
    sugestoes: StoreProduct[];
    /** Quanto falta (no preço de atacado) — de missingForWholesale. 0 = já é atacado. */
    faltaParaAtacado: number;
}) {
    if (sugestoes.length === 0) return null;
    const falta = faltaParaAtacado > 0;

    return (
        <section className="mt-8 rounded-lg border bg-white p-4 sm:p-6">
            <h2 className="text-xl font-medium">
                {falta ? "Complete seu pedido" : "Combina com o seu pedido"}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
                {falta ? (
                    <>
                        Faltam{" "}
                        <span className="font-semibold text-[#000000]">{formatBRL(faltaParaAtacado)}</span>{" "}
                        (no preço de atacado) para todo o pedido sair no atacado. Separamos peças da mesma linha
                        do que você escolheu.
                    </>
                ) : (
                    "Peças da mesma linha do que você escolheu."
                )}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                {sugestoes.map((p) => (
                    <ProductCard key={p.id} product={p} />
                ))}
            </div>
        </section>
    );
}
