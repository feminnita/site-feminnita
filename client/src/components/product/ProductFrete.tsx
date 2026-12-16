"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Truck } from "lucide-react";
import { quoteShipping } from "../../services/shippingService";
import { lerCepSalvo, salvarCep } from "../../utils/cepSalvo";
import { formatBRL } from "../../lib/minOrder";
import type { CartItem } from "../../types/cart/cart";
import type { ShippingOption } from "../../types/checkout/checkout";

const mascara = (d: string) => (d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5, 8)}` : d);
const semAssinatura = () => () => {};

/**
 * 16/12 (Chris): frete por CEP na página do produto.
 * Mesma cotação do carrinho e do checkout (/api/store/shipping/quote), com a
 * quantidade escolhida deste produto. O CEP fica salvo (armmis:cep) e o
 * carrinho e o checkout já abrem com ele. A retirada na fábrica (R$ 0) fica
 * só no checkout, como no carrinho: aqui pareceria frete grátis.
 */
export function ProductFrete({ productId, quantity }: { productId: string; quantity: number }) {
    // CEP já usado no site: só preenche (não cota sozinho a cada produto aberto).
    // No servidor não há CEP salvo: o campo nasce vazio e preenche no navegador.
    const cepSalvo = useSyncExternalStore(semAssinatura, lerCepSalvo, () => "");
    const [digitado, setCep] = useState<string | null>(null);
    const cep = digitado ?? cepSalvo;
    const [opcoes, setOpcoes] = useState<ShippingOption[] | null>(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");
    const cotado = useRef("");

    const cotar = async (digitos: string) => {
        if (digitos.length !== 8) {
            setErro("Digite os 8 números do CEP.");
            return;
        }
        setErro("");
        setCarregando(true);
        try {
            const lista = await quoteShipping(digitos, [{ id: productId, quantity } as CartItem]);
            setOpcoes(lista);
            cotado.current = digitos;
            salvarCep(digitos);
            if (lista.length === 0) setErro("Nenhuma opção de entrega para este CEP.");
        } catch {
            setOpcoes(null);
            setErro("Não foi possível calcular agora. O frete também aparece no carrinho.");
        } finally {
            setCarregando(false);
        }
    };

    // mudou a quantidade depois de calcular: refaz com o mesmo CEP
    useEffect(() => {
        if (cotado.current) cotar(cotado.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [quantity]);

    const todas = (opcoes ?? []).slice().sort((a, b) => a.price - b.price);
    const ordenadas = todas.filter((o) => !o.pickup).slice(0, 3);
    const outras = todas.length - ordenadas.length;

    return (
        <div className="space-y-2 rounded-lg border border-dashed p-3">
            <p className="flex items-center gap-1.5 text-sm font-medium">
                <Truck size={15} /> Calcular frete
            </p>
            <form
                className="flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    cotar(cep.replace(/\D/g, ""));
                }}
            >
                <input
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="Seu CEP"
                    value={mascara(cep.replace(/\D/g, "").slice(0, 8))}
                    onChange={(e) => setCep(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                    aria-label="CEP para calcular o frete"
                />
                <button
                    type="submit"
                    disabled={carregando}
                    className="rounded-lg bg-black px-4 py-2 text-sm text-white hover:bg-gray-800 disabled:bg-gray-300"
                >
                    {carregando ? "..." : "Calcular"}
                </button>
            </form>
            {erro && <p className="text-xs text-red-600">{erro}</p>}
            {ordenadas.length > 0 && (
                <ul className="space-y-1 text-sm">
                    {ordenadas.map((o) => (
                        <li key={`${o.id}-${o.name}`} className="flex justify-between gap-2">
                            <span className="text-gray-700">
                                {o.company ? `${o.company} — ` : ""}
                                {o.name}
                                {o.deliveryDays > 0 && (
                                    <span className="text-gray-500"> · até {o.deliveryDays} dias úteis</span>
                                )}
                            </span>
                            <span className="whitespace-nowrap font-medium">{formatBRL(o.price)}</span>
                        </li>
                    ))}
                </ul>
            )}
            {ordenadas.length > 0 && (
                <p className="text-xs text-gray-500">
                    Frete para {quantity} {quantity > 1 ? "peças" : "peça"} deste produto
                    {outras > 0 ? ` · +${outras} opç${outras > 1 ? "ões" : "ão"} no checkout` : ""}. O valor
                    final sai no carrinho, com todas as peças.
                </p>
            )}
        </div>
    );
}
