import { MIN_ORDER } from "../lib/minOrder";
import { PIX_DISCOUNT_RATE, effectivePrice } from "./pricing";

/**
 * Varejo x atacado (30/11/2026, Chris) — espelho de backend/src/domain/Order.Domain.ts
 * (resolveRetailUnitPriceCents / priceCartLines). Quem cobra é o servidor; aqui a
 * tela faz a MESMA conta para mostrar o mesmo número. O teste
 * backend/test/precoVarejoAtacado.test.ts confere os dois lados.
 *
 * - Atacado = o preço efetivo de sempre (promoção incluída).
 * - Varejo  = retailPrice do produto; sem ele, o atacado. Nunca abaixo do atacado.
 * - Modo    = soma do carrinho pelo preço de ATACADO >= MIN_ORDER (R$ 199) => tudo
 *             no atacado; abaixo => tudo no varejo.
 */
export type PriceMode = "varejo" | "atacado";

const cents = (v: number) => Math.round(v * 100);

/** Preço de varejo de 1 peça a partir do atacado e do varejo cadastrado. */
export function retailPriceOf(wholesale: number, retailPrice: number | null | undefined): number {
    if (retailPrice == null || !Number.isFinite(retailPrice) || retailPrice <= 0) return wholesale;
    return cents(retailPrice) > cents(wholesale) ? retailPrice : wholesale;
}

/** Atacado e varejo de um produto da vitrine. `temVarejo` = os dois preços são diferentes. */
export function productPrices(p: {
    price: number;
    salePrice?: number | null;
    saleStart?: string | null;
    saleEnd?: string | null;
    retailPrice?: number | null;
}): { atacado: number; varejo: number; temVarejo: boolean } {
    const atacado = effectivePrice(p.price, p.salePrice, p.saleStart, p.saleEnd);
    const varejo = retailPriceOf(atacado, p.retailPrice);
    return { atacado, varejo, temVarejo: cents(varejo) > cents(atacado) };
}

// Linha de carrinho: `price` = atacado, `retailPrice` = varejo (pode faltar em
// carrinho antigo: vale o atacado).
type Linha = { price: number; retailPrice?: number | null; quantity: number };

export function wholesaleSubtotal(items: Linha[]): number {
    return items.reduce((sum, i) => sum + cents(i.price) * i.quantity, 0) / 100;
}

export function priceMode(items: Linha[], min: number = MIN_ORDER): PriceMode {
    return cents(wholesaleSubtotal(items)) >= cents(min) ? "atacado" : "varejo";
}

/** Quanto falta (pelo preço de atacado) para o carrinho virar atacado. */
export function missingForWholesale(items: Linha[], min: number = MIN_ORDER): number {
    return Math.max(0, cents(min) - cents(wholesaleSubtotal(items))) / 100;
}

export function unitPriceIn(item: Linha, mode: PriceMode): number {
    return mode === "atacado" ? item.price : retailPriceOf(item.price, item.retailPrice);
}

/** Subtotal cobrado: cada peça no preço do modo do carrinho. */
export function chargedSubtotal(items: Linha[], min: number = MIN_ORDER): number {
    const mode = priceMode(items, min);
    return items.reduce((sum, i) => sum + cents(unitPriceIn(i, mode)) * i.quantity, 0) / 100;
}

/**
 * Cópia das linhas com `price`/`pixPrice` já no preço do modo — para MOSTRAR e
 * para os eventos de analytics. Nunca grave isto no carrinho: lá `price` é o atacado.
 */
export function applyPriceMode<T extends Linha & { pixPrice?: number }>(items: T[], min: number = MIN_ORDER): T[] {
    const mode = priceMode(items, min);
    return items.map((i) => {
        const price = unitPriceIn(i, mode);
        return { ...i, price, pixPrice: +(price * (1 - PIX_DISCOUNT_RATE)).toFixed(2) };
    });
}
