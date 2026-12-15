import type { CouponData } from "./types";


export const PIX_DISCOUNT_RATE = 0.05;

export function toCents(value: string | number): number {
    return Math.round(Number(value) * 100);
}

export function fromCents(cents: number): string {
    return (cents / 100).toFixed(2);
}

// Janela da promoção: AGORA precisa estar dentro de [saleStart, saleEnd]. Cada
// limite null é "aberto" — as duas null => promo sem janela (retrocompatível: vale
// enquanto salePrice estiver setado). Fonte única, usada pela vitrine e pelo checkout.
export function isSaleWindowActive(
    saleStart: Date | string | null | undefined,
    saleEnd: Date | string | null | undefined,
    now: number = Date.now(),
): boolean {
    if (saleStart != null) {
        const start = new Date(saleStart).getTime();
        if (!Number.isNaN(start) && now < start) return false;
    }
    if (saleEnd != null) {
        const end = new Date(saleEnd).getTime();
        if (!Number.isNaN(end) && now > end) return false;
    }
    return true;
}

export function resolveUnitPriceCents(product: {
    basePrice: string;
    salePrice: string | null;
    saleStart?: Date | string | null;
    saleEnd?: Date | string | null;
}): number {
    const baseCents = toCents(product.basePrice);
    if (product.salePrice != null && isSaleWindowActive(product.saleStart, product.saleEnd)) {
        const saleCents = toCents(product.salePrice);
        // Só cobra o salePrice quando é válido (> 0), menor que o base E dentro da janela.
        if (saleCents > 0 && saleCents < baseCents) return saleCents;
    }
    return baseCents;
}

// ---------------------------------------------------------------------------
// Varejo x atacado (regra aprovada pela Chris em 30/11/2026)
//
// Preco de ATACADO = o preco efetivo de sempre (resolveUnitPriceCents: promocao
// e promocao programada do painel continuam valendo, porque as duas mexem no
// sale_price). Preco de VAREJO = products.retail_price.
//
// Quem decide o modo e a soma do carrinho pelo preco de ATACADO. Decidir pelo
// subtotal cobrado seria circular (o subtotal depende do modo). Soma de atacado
// >= pedido minimo (R$ 199) => todas as pecas no atacado; abaixo => todas no
// varejo. Ex.: 6 x 32,99 = 197,94 => varejo; 7 x 32,99 = 230,93 => atacado.
//
// O front (client/src/utils/varejoAtacado.ts) faz a MESMA conta; o teste
// test/precoVarejoAtacado.test.ts confere que os dois lados concordam.
// ---------------------------------------------------------------------------

export type PriceMode = 'varejo' | 'atacado';

/**
 * Preco de varejo de UMA peca, em centavos.
 *
 * Sem retail_price (ou com valor invalido) usa o preco de atacado: produto ainda
 * nao importado da planilha nao quebra e nao fica mais barato nem mais caro.
 * Varejo nunca sai abaixo do atacado: se a planilha trouxer um varejo menor que
 * o atacado de hoje (erro de digitacao, promocao forte no atacado), vale o
 * atacado — a cliente que compra pouco nao pode pagar menos que a revendedora.
 */
export function resolveRetailUnitPriceCents(product: {
    basePrice: string;
    salePrice: string | null;
    saleStart?: Date | string | null;
    saleEnd?: Date | string | null;
    retailPrice?: string | number | null;
}): number {
    const atacadoCents = resolveUnitPriceCents(product);
    const varejoCents = product.retailPrice == null ? NaN : toCents(product.retailPrice);
    if (!Number.isFinite(varejoCents) || varejoCents <= 0) return atacadoCents;
    return Math.max(varejoCents, atacadoCents);
}

export function resolvePriceMode(wholesaleSubtotalCents: number, minOrderCents: number): PriceMode {
    return wholesaleSubtotalCents >= minOrderCents ? 'atacado' : 'varejo';
}

/**
 * Termo de Revenda so vale para compra de ATACADO (15/12/2026, Chris): quem
 * compra no varejo e consumidora final e nao revende. Termo desligado no
 * painel => nunca exige.
 */
export function exigeTermoDeRevenda(termoAtivo: boolean, mode: PriceMode): boolean {
    return termoAtivo && mode === 'atacado';
}

/**
 * Preco de cada linha do carrinho segundo o modo. Devolve as linhas na mesma
 * ordem, com `unitPriceCents` ja no modo escolhido.
 */
export function priceCartLines<T extends { wholesaleUnitCents: number; retailUnitCents: number; quantity: number }>(
    lines: T[],
    minOrderCents: number,
): { mode: PriceMode; wholesaleSubtotalCents: number; missingCents: number; lines: (T & { unitPriceCents: number })[] } {
    const wholesaleSubtotalCents = lines.reduce((sum, l) => sum + l.wholesaleUnitCents * l.quantity, 0);
    const mode = resolvePriceMode(wholesaleSubtotalCents, minOrderCents);
    return {
        mode,
        wholesaleSubtotalCents,
        missingCents: Math.max(0, minOrderCents - wholesaleSubtotalCents),
        lines: lines.map((l) => ({
            ...l,
            unitPriceCents: mode === 'atacado' ? l.wholesaleUnitCents : l.retailUnitCents,
        })),
    };
}

export function calculateSubtotalCents(items: { unitPriceCents: number; quantity: number }[]): number {
    return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

export function calculatePixDiscountCents(subtotalCents: number, paymentMethod: string): number {
    if (paymentMethod !== 'pix') return 0;
    return Math.round(subtotalCents * PIX_DISCOUNT_RATE);
}

export function calculateTotalCents(subtotalCents: number, discountCents: number, shippingCostCents: number): number {
    return subtotalCents - discountCents + shippingCostCents;
}

//Coupon 
export function calculateCouponDiscountCents(coupon: CouponData, subtotalCents: number): number {
    if (!coupon.active) throw new Error('COUPON_INACTIVE');

    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) throw new Error('COUPON_EXPIRED');

    const minCents = toCents(coupon.minOrderValue ?? 0);
    if (subtotalCents < minCents) throw new Error('COUPON_MIN_ORDER');

    if (coupon.type === 'percent') {
        return Math.round(subtotalCents * (Number(coupon.value) / 100));
    }

    return Math.min(toCents(coupon.value), subtotalCents);
}

