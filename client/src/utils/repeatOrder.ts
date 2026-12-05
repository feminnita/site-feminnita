import { buildCartItem } from "./product";
import type { CartItem } from "../types/cart/cart";
import type { OrderDetailItem } from "../types/account/account";
import type { SkuStock, StoreProduct } from "../types/product/products";

// "Repetir pedido": monta o que volta para o carrinho a partir de um pedido
// antigo. Preco e estoque sao SEMPRE os de hoje — do pedido so vem produto,
// cor, tamanho e quantidade. O que nao da para repor vira uma linha de aviso.

// Pedido pago ou ja enviado. Cancelado e reembolsado ficam de fora.
export function podeRepetir(status: string, paymentStatus: string): boolean {
    if (status === "cancelled" || paymentStatus === "refunded") return false;
    return paymentStatus === "paid" || status === "shipped" || status === "delivered";
}

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
const chave = (productId: string, color: string, size: string) =>
    `${productId}|${norm(color)}|${norm(size)}`;

export type PlanoRepeticao = {
    toAdd: CartItem[];
    avisos: string[];
};

export function planRepeat(
    orderItems: OrderDetailItem[],
    // null = produto nao existe mais / inativo / sem preco valido
    products: Record<string, StoreProduct | null>,
    stocks: Record<string, SkuStock[]>,
    cartItems: CartItem[],
): PlanoRepeticao {
    // O que ja esta no carrinho conta contra o estoque: o carrinho soma a
    // quantidade na mesma linha, e passar do disponivel trava o checkout.
    const usado = new Map<string, number>();
    for (const c of cartItems) {
        const k = chave(c.id, c.selectedColor, c.selectedSize);
        usado.set(k, (usado.get(k) ?? 0) + c.quantity);
    }

    const toAdd: CartItem[] = [];
    const avisos: string[] = [];

    for (const item of orderItems) {
        const rotulo = [item.productName, item.color, item.size].filter(Boolean).join(" ");
        const product = item.productId ? products[item.productId] : null;

        if (!item.productId || !product) {
            avisos.push(`${rotulo} — não está mais à venda`);
            continue;
        }

        const sku = (stocks[item.productId] ?? []).find(
            (s) => norm(s.size) === norm(item.size) && norm(s.color) === norm(item.color),
        );
        // Variacao inativa nao entra em colors/sizes do produto.
        const ativa =
            !!sku &&
            product.sizes.some((s) => norm(s) === norm(sku.size)) &&
            (!sku.color || product.colors.some((c) => norm(c) === norm(sku.color)));

        if (!sku || !ativa) {
            avisos.push(`${rotulo} — não está mais à venda`);
            continue;
        }

        const k = chave(item.productId, sku.color ?? "", sku.size);
        const livre = Math.max(0, sku.availableQty - (usado.get(k) ?? 0));
        const qtd = Math.min(item.quantity, livre);

        if (qtd <= 0) {
            avisos.push(`${rotulo} — esgotado`);
            continue;
        }
        if (qtd < item.quantity) {
            avisos.push(`${rotulo} — só ${qtd} de ${item.quantity} (o que tem em estoque)`);
        }

        usado.set(k, (usado.get(k) ?? 0) + qtd);
        // Grava a cor/tamanho com a grafia de HOJE do cadastro.
        toAdd.push(
            buildCartItem({
                product,
                selectedSize: sku.size,
                selectedColor: sku.color ?? "",
                quantity: qtd,
            }),
        );
    }

    return { toAdd, avisos };
}
