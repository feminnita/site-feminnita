"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
    addItem,
    cartCount,
    cartSubTotal,
    deselectVariants,
    mergeCarts,
    removeAt,
    removeSelected,
    selectedCount,
    selectedItems,
    selectedSubTotal,
    setAllSelected,
    setQuantityAt,
    toggleSelectedAt,
} from "../../utils/cart";
import { wholesaleSubtotal } from "../../utils/varejoAtacado";
import * as cartService from "../../services/cartService";
import { useAuth } from "../../hooks/count/useAuth";
import type { CartItem, CartValue } from "../../types/cart/cart";

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
    const { customer, loading: authLoading } = useAuth();
    const [items, setItems] = useState<CartItem[]>([]);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (authLoading) return;

        if (!customer) {
            const local = cartService.readCart();
            setItems(local);
            setReady(true);

            // Preço guardado no navegador pode estar velho (e carrinho antigo nem
            // tem o de varejo). Atualiza sobre o carrinho de AGORA, para não
            // desfazer uma peça adicionada enquanto a resposta não chegava.
            cartService.fetchCurrentPrices(local.map((i) => i.id)).then((precos) => {
                if (!precos) return;
                const atualizado = cartService.applyPrices(cartService.readCart(), precos);
                if (atualizado) cartService.writeCart(atualizado);
            });

            const onCartUpdate = () => setItems(cartService.readCart());
            window.addEventListener("cartUpdated", onCartUpdate);
            window.addEventListener("storage", onCartUpdate);

            return () => {
                window.removeEventListener("cartUpdated", onCartUpdate);
                window.removeEventListener("storage", onCartUpdate);
            };
        }

        let cancelled = false;

        (async () => {
            const pending = cartService.readCart();
            const serverItems =
                pending.length > 0
                    ? await cartService.mergeServerCart(pending)
                    : await cartService.fetchServerCart();

            if (cancelled) return;
            if (pending.length > 0) cartService.clearCart();

            setItems(serverItems);
            setReady(true);
        })().catch(() => {
            // Falhou a conversa com o servidor: NAO jogue o carrinho fora.
            //
            // Isto zerava a tela com setItems([]), e a cliente via "carrinho
            // vazio" depois de criar conta. O motivo de fundo e que o cookie de
            // sessao e cross-site (loja em feminnita.com.br, API em
            // onrender.com) e navegador de celular bloqueia cookie de terceiro
            // — no iPhone, sempre. A chamada autenticada volta 401 e caia aqui.
            //
            // O que estava no navegador continua valendo. Mostrar o carrinho
            // local e melhor que mostrar vazio: a cliente pelo menos consegue
            // seguir. A correcao de verdade e a API passar a responder no
            // mesmo dominio da loja.
            if (!cancelled) {
                setItems(cartService.readCart());
                setReady(true);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [customer, authLoading]);

    const persist = (next: CartItem[]) => {
        setItems(next);
        if (customer) cartService.saveServerCart(next);
        else cartService.writeCart(next);
    };

    const value: CartValue = {
        items,
        ready,
        count: cartCount(items),
        subtotal: cartSubTotal(items),
        add: (item) => persist(addItem(items, item)),
        // Varios de uma vez (repetir pedido): chamar add() em sequencia perde
        // itens, porque cada chamada parte do mesmo `items` da renderizacao.
        addMany: (novos) => persist(mergeCarts(items, novos)),
        remove: (index) => persist(removeAt(items, index)),
        setQuantity: (index, quantity) => persist(setQuantityAt(items, index, quantity)),
        clear: () => persist([]),
        toggleSelected: (index) => persist(toggleSelectedAt(items, index)),
        setAllSelected: (selected) => persist(setAllSelected(items, selected)),
        selectedItems: selectedItems(items),
        selectedCount: selectedCount(items),
        selectedSubtotal: selectedSubTotal(items),
        wholesaleSubtotal: wholesaleSubtotal(items),
        selectedWholesaleSubtotal: wholesaleSubtotal(selectedItems(items)),
        removeSelected: () => persist(removeSelected(items)),
        deselectVariants: (variants) => persist(deselectVariants(items, variants)),
    };

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
    const ctx = useContext(CartContext);
    if (!ctx) throw new Error("useCart precisa estar dentro de <CartProvider>");
    return ctx;
}
