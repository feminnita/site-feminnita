import type { StoreProduct } from "@/src/types/product/products";
import type { CartItem } from "@/src/types/cart/cart";

function gtag(event: string, params: Record<string, unknown>): void {
    if (typeof window === "undefined") return;
    if ((window as any).gtag) (window as any).gtag("event", event, params);
}

function fbq(event: string, params: Record<string, unknown>): void {
    if (typeof window === "undefined") return;
    if ((window as any).fbq) (window as any).fbq("track", event, params);
}

function ttq(event: string, params: Record<string, unknown>): void {
    if (typeof window === "undefined") return;
    if ((window as any).ttq?.track) (window as any).ttq.track(event, params);
}

function toGA4Item(item: CartItem) {
    return {
        item_id: item.id,
        item_name: item.name,
        price: item.price,
        quantity: item.quantity,
    };
}

// 16/12: o catálogo da Meta (feed.xml) e o do TikTok identificam a peça pelo
// CÓDIGO ("97900"); os eventos mandavam o id do banco (UUID) e o match com o
// catálogo era 0%. Item de carrinho antigo sem código cai no id, como antes.
function idCatalogo(x: { id: string; code?: string | null }): string {
    return String(x.code || x.id);
}

export function trackViewItemAnalytics(product: StoreProduct): void {
    gtag("view_item", {
        currency: "BRL",
        value: product.pixPrice,
        items: [
            {
                item_id: product.id,
                item_name: product.name,
                price: product.pixPrice,
                quantity: 1,
            },
        ],
    });

    fbq("ViewContent", {
        content_ids: [idCatalogo(product)],
        content_type: "product",
        value: product.pixPrice,
        currency: "BRL",
    });

    // O TikTok so recebia do checkout pra baixo (InitiateCheckout e PlaceAnOrder).
    // Sem produto visto e sem carrinho, ele otimiza sem enxergar o topo do funil —
    // e e justamente ai que o publico de remarketing se forma.
    ttq("ViewContent", {
        content_ids: [idCatalogo(product)],
        content_type: "product",
        value: product.pixPrice,
        currency: "BRL",
    });
}

export function trackAddToCartAnalytics(
    product: StoreProduct,
    quantity: number,
): void {
    gtag("add_to_cart", {
        currency: "BRL",
        value: product.pixPrice * quantity,
        items: [
            {
                item_id: product.id,
                item_name: product.name,
                price: product.pixPrice,
                quantity,
            },
        ],
    });

    fbq("AddToCart", {
        content_ids: [idCatalogo(product)],
        content_type: "product",
        value: product.pixPrice * quantity,
        currency: "BRL",
    });

    ttq("AddToCart", {
        content_ids: [idCatalogo(product)],
        content_type: "product",
        value: product.pixPrice * quantity,
        currency: "BRL",
    });
}

export function trackBeginCheckout(items: CartItem[], value: number): void {
    gtag("begin_checkout", {
        currency: "BRL",
        value,
        items: items.map(toGA4Item),
    });
    fbq("InitiateCheckout", {
        // num_items e PECA, nao modelo. Com items.length, um carrinho de 6
        // pijamas do mesmo modelo era reportado como 1 item — e no atacado o
        // pedido e exatamente isso: muita peca de poucos modelos. O Meta
        // otimiza por esse numero, entao ele estava aprendendo errado.
        num_items: items.reduce((soma, i) => soma + i.quantity, 0),
        // content_ids faltava aqui, embora o Purchase ja mandasse: sem ele o
        // Meta nao liga o checkout ao produto do catalogo, e o remarketing
        // dinamico nao tem o que mostrar de volta.
        content_ids: items.map(idCatalogo),
        content_type: "product",
        value,
        currency: "BRL",
    });
    ttq("InitiateCheckout", { value, currency: "BRL" });
}

export function trackAddShippingInfo(
    items: CartItem[],
    value: number,
    shippingTier: string,
): void {
    gtag("add_shipping_info", {
        currency: "BRL",
        value,
        shipping_tier: shippingTier,
        items: items.map(toGA4Item),
    });
}

export function trackAddPaymentInfo(
    items: CartItem[],
    value: number,
    paymentType: string,
): void {
    gtag("add_payment_info", {
        currency: "BRL",
        value,
        payment_type: paymentType,
        items: items.map(toGA4Item),
    });
    fbq("AddPaymentInfo", { value, currency: "BRL" });
}

export function trackPurchase(
    orderNumber: string,
    items: CartItem[],
    value: number,
    shipping: number,
    discount: number,
): void {
    gtag("purchase", {
        transaction_id: orderNumber,
        currency: "BRL",
        value,
        shipping,
        discount,
        items: items.map(toGA4Item),
    });
    fbq("Purchase", {
        content_ids: items.map(idCatalogo),
        content_type: "product",
        value,
        currency: "BRL",
        // Peça, não modelo — mesmo motivo do InitiateCheckout acima.
        num_items: items.reduce((soma, i) => soma + i.quantity, 0),
    });
    ttq("PlaceAnOrder", {
        content_ids: items.map(idCatalogo),
        value,
        currency: "BRL",
    });
}
