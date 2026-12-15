"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "../../hooks/cart/useCart";
import { MIN_ORDER, formatBRL } from "../../lib/minOrder";

// Páginas onde a barra global NÃO aparece: no carrinho o contador já é exibido
// na própria página (ver MinOrderStatus abaixo) e o checkout é o passo final.
const HIDDEN_PREFIXES = ["/carrinho", "/checkout"];

// Barra visível enquanto a revendedora navega a vitrine e some com carrinho vazio.
export function useMinOrderVisible(): boolean {
    const { count } = useCart();
    const pathname = usePathname();

    if (count <= 0) return false; // carrinho vazio => barra a R$0 é ruído
    if (
        pathname &&
        HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
    ) {
        return false;
    }
    return true;
}

// Contador reutilizável (texto + barra de progresso). Sem botão — o botão de
// finalizar fica a cargo de quem usa (a MinOrderBar ou a própria página do carrinho).
//
// Varejo x atacado (30/11/2026): R$ 199 deixou de ser pedido mínimo e virou a
// porta do preço de atacado. A conta é pela soma no preço de ATACADO (a mesma
// que o servidor usa) e atualiza a cada peça posta, tirada ou com quantidade
// mudada, porque lê direto do carrinho.
export function MinOrderStatus({
    wholesaleSubtotal,
    className = "",
    compacto = false,
}: {
    wholesaleSubtotal: number;
    className?: string;
    /** Barra do rodapé no celular: sem espaço para a conta inteira. */
    compacto?: boolean;
}) {
    const reached = Math.round(wholesaleSubtotal * 100) >= Math.round(MIN_ORDER * 100);
    const remaining = Math.max(0, Math.round((MIN_ORDER - wholesaleSubtotal) * 100) / 100);
    const pct = Math.min(100, Math.round((wholesaleSubtotal / MIN_ORDER) * 100));

    return (
        <div className={className} aria-live="polite">
            {reached ? (
                <p className="text-sm leading-snug">
                    <span className="font-semibold text-green-700">
                        ✔ Você está pagando preço de atacado
                    </span>
                </p>
            ) : (
                <p className="text-sm leading-snug text-gray-700">
                    {/* 15/12 (Chris): mostrar a conta. Os R$ 199 são medidos no
                        preço de ATACADO, que é menor que o total de varejo do
                        carrinho; sem mostrar esse valor o "faltam" parecia errado. */}
                    <span className="font-medium">
                        <span className="hidden sm:inline">Preço de varejo</span>
                        <span className="sm:hidden">Varejo</span>
                    </span>
                    <span className="text-gray-600">
                        <span className={compacto ? "hidden sm:inline" : undefined}>
                            {" "}· no atacado seu pedido dá{" "}
                            <span className="font-semibold text-[#000000]">
                                {formatBRL(wholesaleSubtotal)}
                            </span>{" "}
                            de {formatBRL(MIN_ORDER)}
                        </span>
                        {" "}· faltam{" "}
                        <span className="font-semibold text-[#000000]">
                            {formatBRL(remaining)}
                        </span>
                        {compacto && <span className="sm:hidden"> para o atacado</span>}
                    </span>
                </p>
            )}

            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                    className={`h-full rounded-full transition-all duration-300 ${reached ? "bg-green-600" : "bg-[#000000]"
                        }`}
                    style={{ width: `${pct}%` }}
                />
            </div>
        </div>
    );
}

// Barra global: RODAPÉ fixo no celular, TOPO (abaixo do header) no desktop.
// No desktop usa position:sticky para reservar seu próprio espaço no fluxo; o
// Header ganha md:top-12 quando o carrinho tem itens para empilhar logo abaixo.
export function MinOrderBar() {
    const { wholesaleSubtotal } = useCart();
    const visible = useMinOrderVisible();
    const ref = useRef<HTMLDivElement>(null);

    // Publica a altura desta barra para a barra de comprar do produto
    // (StickyMobileCta) se apoiar em cima dela. As duas ficavam no mesmo rodape
    // do celular, e a de comprar cobria o contador do pedido minimo.
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const root = document.documentElement;
        const medir = () => root.style.setProperty("--barra-minimo-h", `${el.offsetHeight}px`);
        medir();
        const ro = new ResizeObserver(medir);
        ro.observe(el);
        return () => {
            ro.disconnect();
            root.style.removeProperty("--barra-minimo-h");
        };
    }, [visible]);

    if (!visible) return null;

    return (
        <div ref={ref} className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white shadow-[0_-2px_10px_rgba(0,0,0,0.08)] md:sticky md:top-0 md:bottom-auto md:h-12 md:border-b md:border-t-0 md:shadow-sm">
            <div className="container mx-auto flex items-center justify-between gap-3 px-4 py-2.5 md:h-full md:py-0">
                <MinOrderStatus wholesaleSubtotal={wholesaleSubtotal} className="min-w-0 flex-1" compacto />

                {/* Sem pedido mínimo: no varejo também dá para fechar. */}
                <Link
                    href="/carrinho"
                    className="shrink-0 rounded-lg bg-[#000000] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#262626] active:scale-95"
                >
                    Finalizar pedido
                </Link>
            </div>
        </div>
    );
}

// Espaçador só no celular: evita que a barra fixa no rodapé cubra o conteúdo
// final da página. No desktop a barra é sticky e reserva o próprio espaço.
export function MinOrderBottomSpacer() {
    const visible = useMinOrderVisible();
    if (!visible) return null;
    return <div aria-hidden className="h-20 md:hidden" />;
}
