"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useCart } from "../cart/useCart";
import { fetchMyOrder } from "../../services/ordersService";
import { API_URL } from "../../services/api";
import { planRepeat } from "../../utils/repeatOrder";
import type { SkuStock, StoreProduct } from "../../types/product/products";

// Produto de hoje. 404 = saiu de venda (inativo/apagado) => null. Falha de
// rede ou do servidor ESTOURA: dizer "nao esta mais a venda" para a peca que so
// nao respondeu seria mentir para a cliente.
async function lerDaLoja<T>(path: string): Promise<T | null> {
    const res = await fetch(`${API_URL}${path}`, { credentials: "include" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
}

// Botao "Repetir pedido" da Minha conta: poe no carrinho os mesmos itens do
// pedido, com preco e estoque de hoje, avisa o que ficou de fora e leva ao
// carrinho (onde o pedido minimo continua valendo).
export function useRepetirPedido() {
    const router = useRouter();
    const cart = useCart();
    const [repetindo, setRepetindo] = useState<string | null>(null);

    const repetir = async (orderId: string) => {
        if (repetindo) return;
        // Carrinho da conta ainda chegando do servidor: gravar agora
        // sobrescreveria o que ela ja tinha guardado.
        if (!cart.ready) {
            toast("Carregando seu carrinho... tente de novo em instantes.");
            return;
        }
        setRepetindo(orderId);

        try {
            const order = await fetchMyOrder(orderId);
            if (!order) {
                toast.error("Não foi possível carregar o pedido. Tente novamente.");
                return;
            }

            const ids = [
                ...new Set(order.items.map((i) => i.productId).filter((id): id is string => !!id)),
            ];
            const products: Record<string, StoreProduct | null> = {};
            const stocks: Record<string, SkuStock[]> = {};
            await Promise.all(
                ids.map(async (id) => {
                    const [product, skus] = await Promise.all([
                        lerDaLoja<StoreProduct>(`/api/store/products/${id}`),
                        lerDaLoja<SkuStock[]>(`/api/store/products/${id}/stock`),
                    ]);
                    products[id] = product;
                    stocks[id] = skus ?? [];
                }),
            );

            const { toAdd, avisos } = planRepeat(order.items, products, stocks, cart.items);

            const listaDeAvisos =
                avisos.length > 0 ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {avisos.map((a) => (
                            <li key={a}>{a}</li>
                        ))}
                    </ul>
                ) : undefined;

            if (toAdd.length === 0) {
                toast.warning("Nenhum item deste pedido está disponível hoje", {
                    description: listaDeAvisos,
                    duration: Infinity,
                });
                return;
            }

            cart.addMany(toAdd);

            const pecas = toAdd.reduce((sum, i) => sum + i.quantity, 0);
            toast.success(
                `${pecas} peça${pecas > 1 ? "s" : ""} do pedido ${order.orderNumber} no carrinho, com o preço de hoje.`,
            );
            if (listaDeAvisos) {
                toast.warning("Alguns itens ficaram de fora", {
                    description: listaDeAvisos,
                    duration: Infinity,
                });
            }

            router.push("/carrinho");
        } catch {
            toast.error("Não foi possível repetir o pedido. Tente novamente.");
        } finally {
            setRepetindo(null);
        }
    };

    return { repetir, repetindo };
}
