"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Truck } from "lucide-react";
import { quoteShipping } from "../../services/shippingService";
import { lerCepSalvo, salvarCep } from "../../utils/cepSalvo";
import type { CartItem } from "../../types/cart/cart";
import type { ShippingOption } from "../../types/checkout/checkout";

const reais = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;
const mascara = (d: string) => (d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5, 8)}` : d);

/**
 * 02/12: frete por CEP no resumo do carrinho.
 * Antes o frete só aparecia no fim do checkout, depois de nome, e-mail, CPF,
 * WhatsApp e CEP. 13 de 17 carrinhos abandonados da semana já passavam do
 * mínimo (R$ 210 a R$ 260): a hipótese é que o frete visto só no fim derruba.
 * Usa a MESMA cotação do checkout (/api/store/shipping/quote), sem login, e
 * guarda o CEP para o checkout já abrir preenchido.
 */
export function CartFrete({ items }: { items: CartItem[] }) {
    const [cep, setCep] = useState(() => lerCepSalvo());
    const [opcoes, setOpcoes] = useState<ShippingOption[] | null>(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");
    const cotado = useRef("");

    // assinatura dos itens: se a cliente muda quantidade/itens, a cotação refaz
    const assinatura = useMemo(
        () => items.map((i) => `${i.id}:${i.quantity}`).sort().join(","),
        [items],
    );

    const cotar = async (digitos: string) => {
        if (digitos.length !== 8) {
            setErro("Digite os 8 números do CEP.");
            return;
        }
        if (items.length === 0) return;
        setErro("");
        setCarregando(true);
        try {
            const lista = await quoteShipping(digitos, items);
            setOpcoes(lista);
            cotado.current = digitos;
            salvarCep(digitos);
            if (lista.length === 0) setErro("Nenhuma opção de entrega para este CEP.");
        } catch {
            setOpcoes(null);
            setErro("Não foi possível calcular agora. O frete também aparece no checkout.");
        } finally {
            setCarregando(false);
        }
    };

    // CEP já usado antes: preenche e calcula sozinho. (Este bloco só existe com
    // itens no carrinho, que só aparecem no navegador; não há render no servidor.)
    const cepInicial = useRef(lerCepSalvo());

    // calcula ao abrir (CEP salvo) e recalcula quando os itens/quantidades mudam
    useEffect(() => {
        if (items.length === 0) return;
        const d = cotado.current || cepInicial.current;
        if (d.length === 8) cotar(d);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [assinatura]);

    const todas = (items.length > 0 ? opcoes ?? [] : []).slice().sort((a, b) => a.price - b.price);
    // só as 3 transportadoras mais baratas. A retirada em Nova Friburgo ("Grátis")
    // fica só no checkout: no carrinho, para cliente de outro estado, parecia frete grátis.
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
                    disabled={carregando || items.length === 0}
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
                                {o.pickup ? o.name : `${o.company ? `${o.company} — ` : ""}${o.name}`}
                                {!o.pickup && o.deliveryDays > 0 && (
                                    <span className="text-gray-500"> · até {o.deliveryDays} dias úteis</span>
                                )}
                            </span>
                            <span className="whitespace-nowrap font-medium">{o.price > 0 ? reais(o.price) : "Grátis"}</span>
                        </li>
                    ))}
                </ul>
            )}
            {ordenadas.length > 0 && (
                <p className="text-xs text-gray-500">
                    {outras > 0 ? `+${outras} opç${outras > 1 ? "ões" : "ão"} no checkout. ` : ""}
                    Você escolhe a entrega no checkout, com o CEP já preenchido.
                </p>
            )}
        </div>
    );
}
