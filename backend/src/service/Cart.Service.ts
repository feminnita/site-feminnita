import * as CartRepository from '../repository/Cart.Repository';
import * as OrderRepository from '../repository/Order.Repository';
import * as CartDomain from '../domain/Cart.Domain';
import * as OrderDomain from '../domain/Order.Domain';
import * as ProductRepository from '../repository/Product.Repository';

export async function getCart(customerId: string) {
    const cart = await CartRepository.findByCustomerId(customerId);
    const items = CartDomain.sanitizeItems(cart?.items ?? []);

    if (items.length === 0) return { items: [] };

    const productIds = items.map((item) => item.productId);
    const [products, retailById] = await Promise.all([
        OrderRepository.findProductsByIds(productIds),
        ProductRepository.findRetailPrices(productIds),
    ]);
    const productById = new Map(products.map((p) => [p.id, p]));

    const enriched = items.map((item) => {
        const product = productById.get(item.productId);
        if (!product || !product.active) {
            return {
                ...item,
                unavailable: true as const
            };
        }
        return {
            ...item,
            productName: product.name,
            productImage: Array.isArray(product.images) ? product.images[0] ?? null : null,
            ...precosDaPeca(product, retailById.get(product.id) ?? null),
        };
    });
    return { items: enriched };
}

// unitPrice = atacado (como sempre foi); retailUnitPrice = varejo, ja com a
// reserva de "sem retail_price usa o atacado". Quem escolhe entre os dois e o
// total do carrinho — a tela faz a conta, e o pedido refaz no servidor.
function precosDaPeca(
    product: Parameters<typeof OrderDomain.resolveUnitPriceCents>[0],
    retailPrice: string | null,
) {
    return {
        unitPrice: Number(OrderDomain.fromCents(OrderDomain.resolveUnitPriceCents(product))),
        retailUnitPrice: Number(OrderDomain.fromCents(OrderDomain.resolveRetailUnitPriceCents({ ...product, retailPrice }))),
    };
}

/**
 * Precos atuais (atacado e varejo) de uma lista de produtos, para o carrinho
 * guardado no navegador de quem compra sem conta. Ele guarda o preco do dia
 * em que a peca entrou; sem isto a tela mostraria preco velho e o pedido
 * cobraria o novo.
 */
export async function precosAtuais(rawIds: unknown) {
    const ids = Array.isArray(rawIds)
        ? [...new Set(rawIds.filter((id): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 200)
        : [];
    if (ids.length === 0) return { items: [] };

    const [products, retailById] = await Promise.all([
        OrderRepository.findProductsByIds(ids),
        ProductRepository.findRetailPrices(ids),
    ]);
    return {
        items: products
            .filter((p) => p.active)
            .map((p) => ({ productId: p.id, ...precosDaPeca(p, retailById.get(p.id) ?? null) })),
    };
}

export async function updateCart(customerId: string, rawItems: unknown) {
    const items = CartDomain.sanitizeItems(rawItems);
    return CartRepository.upsert(customerId, items);
}

export async function saveCart(customerId: string, rawItems: unknown) {
    const items = CartDomain.sanitizeItems(rawItems);
    return CartRepository.upsert(customerId, items);
}


export async function mergeCart(customerId: string, rawItems: unknown) {
    const inconing = CartDomain.sanitizeItems(rawItems);
    const saved = await CartRepository.findByCustomerId(customerId);
    const merged = CartDomain.mergeItems(CartDomain.sanitizeItems(saved?.items ?? []), inconing);

    await CartRepository.upsert(customerId, merged);

    return getCart(customerId);
}

export async function clearCart(customerId: string) {
    return CartRepository.deleteByCustomerId(customerId);
}