"use client";

import { nomeCor } from "@/src/utils/nomeCor";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from 'sonner';
import { useCart } from "../../hooks/cart/useCart";
import { fetchProductStock, fetchProducts } from "../../services/productsService";
import { ProductCard } from "../../components/product/ProductCard";
import { PromoTag } from "../../components/product/PriceBlock";
import { ReposicaoTag } from "../../components/product/ReposicaoTag";
import { effectivePrice } from "../../utils/pricing";
import { isSelected } from "../../utils/cart";
import { getDisplayImages } from "../../utils/product";
import { missingForWholesale, priceMode, unitPriceIn } from "../../utils/varejoAtacado";
import { PIX_DISCOUNT_RATE } from "../../utils/pricing";
import { MinOrderStatus } from "../../components/common/MinOrderBar";
import { CartFrete } from "../../components/cart/CartFrete";
import { CartSugestoes, sugerirParaCompletar } from "../../components/cart/CartSugestoes";
import type { CartItem } from "../../types/cart/cart";
import type { SkuStock, StoreProduct } from "../../types/product/products";
import { AlertCircle, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function CartPage() {
    const {
        items,
        ready,
        add,
        remove,
        setQuantity,
        toggleSelected,
        setAllSelected,
        selectedCount,
        selectedSubtotal,
        selectedItems,
        selectedWholesaleSubtotal,
    } = useCart();

    // Varejo x atacado pelas peças MARCADAS (são elas que vão para o pedido).
    const modo = priceMode(selectedItems);

    const [stockMap, setStockMap] = useState<Record<string, SkuStock[]>>({});

    // 22/11 Chris: no carrinho, mostrar as etiquetas (promoção especial / reposição)
    // e sugerir os produtos que estão com etiqueta hoje ("você já viu?").
    const [catalogo, setCatalogo] = useState<StoreProduct[]>([]);
    useEffect(() => {
        let vivo = true;
        fetchProducts().then((l) => { if (vivo) setCatalogo(l); }).catch(() => { });
        return () => { vivo = false; };
    }, []);
    const porId = useMemo(() => new Map(catalogo.map((p) => [p.id, p])), [catalogo]);
    // 16/12 (Chris): "complete seu pedido" — peças da mesma linha para chegar ao atacado.
    const sugestoes = useMemo(() => sugerirParaCompletar(items, catalogo), [catalogo, items]);
    const faltaParaAtacado = missingForWholesale(selectedItems);
    const ofertas = useMemo(() => {
        // Nem o que está no carrinho nem o que já aparece nas sugestões (card repetido).
        const fora = new Set([...items.map((i: CartItem) => i.id), ...sugestoes.map((p) => p.id)]);
        const comEtiqueta = catalogo.filter((p) => (p.promo || p.reposicao) && !fora.has(p.id));
        // promoção especial primeiro (é a que tem prazo), depois reposição
        return [...comEtiqueta.filter((p) => p.promo), ...comEtiqueta.filter((p) => !p.promo)].slice(0, 4);
    }, [catalogo, items, sugestoes]);
    const pctDe = (p: StoreProduct) => {
        const ef = effectivePrice(p.price, p.salePrice, p.saleStart, p.saleEnd);
        return p.price > 0 ? Math.round((1 - ef / p.price) * 100) : 0;
    };

    const productIds = useMemo(
        () => [...new Set(items.map((i: any) => i.id))].sort().join(","),
        [items],
    );

    useEffect(() => {
        if (!productIds) return;

        let cancelled = false;

        Promise.all(
            productIds.split(",").map(async (id) => {
                const skus = await fetchProductStock(id).catch(() => []);
                return [id, skus] as const;
            }),
        ).then((entries) => {
            if (!cancelled) setStockMap(Object.fromEntries(entries));
        });

        return () => {
            cancelled = true;
        };
    }, [productIds]);

    const availableFor = (item: CartItem): number | null => {
        const skus = stockMap[item.id];
        if (!skus) return null;

        const sku = skus.find((s) => {
            const sizeMatch = s.size === item.selectedSize;
            const colorMatch =
                !item.selectedColor ||
                !s.color ||
                s.color.toLowerCase() === item.selectedColor.toLowerCase();
            return sizeMatch && colorMatch;
        });

        return sku ? sku.availableQty : 0;
    };

    const stockIssue = (item: CartItem): string | null => {
        const available = availableFor(item);
        if (available === null) return null;
        if (available === 0) return "Esgotado — remova ou desmarque este item";
        if (item.quantity > available)
            return `Só ${available} disponíve${available > 1 ? "is" : "l"} — ajuste a quantidade`;
        return null;
    };

    // 16/12 (auditoria): o "Desfazer" chamava o add() da renderização ANTERIOR à
    // remoção — somava a peça ao carrinho velho (quantidade dobrada) e perdia o
    // que mudou depois. Com a referência, desfaz sobre o carrinho de agora.
    const addRef = useRef(add);
    useEffect(() => {
        addRef.current = add;
    });

    const handleRemove = (index: number) => {
        const removed = items[index];
        remove(index);
        // 16/12 (auditoria): o aviso "item removido" ficava preso na tela (o
        // sonner pausa o tempo enquanto o dedo/mouse está sobre a lista de avisos,
        // e no celular essa "passagem" não termina). Fechamento garantido no prazo.
        const id = toast("Item removido do carrinho", {
            duration: 5000,
            action: {
                label: "Desfazer",
                onClick: () => addRef.current(removed),
            },
        });
        setTimeout(() => toast.dismiss(id), 5500);
    };

    // 16/12 (auditoria): a miniatura mostrava a capa do produto (ex. a estampa
    // azul) para um item de outra cor. Usa a foto DA COR do item — colorImages
    // do catálogo (carrinho logado só traz a capa) ou o que veio junto do item.
    const fotoDoItem = (item: CartItem): string => {
        const colorImages =
            porId.get(item.id)?.colorImages ??
            (item as CartItem & { colorImages?: Record<string, string[]> }).colorImages;
        return (
            getDisplayImages({ images: item.images ?? [], colorImages: colorImages ?? {} }, item.selectedColor)[0] ||
            "/placeholder.png"
        );
    };

    const hasBlockingIssue = items.some(
        (item: any) => isSelected(item) && stockIssue(item) !== null,
    );

    const allSelected = items.length > 0 && items.every(isSelected);
    // Frete é cotado por CEP no checkout (Melhor Envio). No carrinho não há CEP,
    // então não inventamos valor — total mentiroso é pior que total ausente.
    const total = selectedSubtotal;
    // 02/12: o resumo dizia "Total R$ 25,00 / no PIX (5% OFF)" sem mostrar o valor
    // no Pix (R$ 23,75). Mesmo cálculo do checkout e do servidor, em centavos.
    const totalPix =
        (Math.round(total * 100) - Math.round(Math.round(total * 100) * PIX_DISCOUNT_RATE)) / 100;
    const itensSelecionados = items.filter(isSelected);

    // 16/12: antes de ler o carrinho guardado (navegador ou conta) a lista vem
    // vazia por um instante — a tela dizia "Seu carrinho está vazio" para quem
    // tinha peças. Até ler, mostra só o topo e um bloco carregando.
    if (items.length === 0 && !ready) {
        return (
            <div className="min-h-screen bg-gray-50">
                <header className="border-b bg-white py-4">
                    <div className="container mx-auto px-4">
                        <Link href="/" aria-label="Armmís">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/logo-armmis.png" alt="Armmís" width={980} height={219} className="h-6 w-auto" />
                        </Link>
                    </div>
                </header>
                <div className="container mx-auto px-4 py-16">
                    <div className="mx-auto h-40 max-w-2xl animate-pulse rounded-lg bg-gray-100" />
                </div>
            </div>
        );
    }

    if (items.length === 0) {
        return (
            <div className="min-h-screen bg-gray-50">
                <header className="border-b bg-white py-4">
                    <div className="container mx-auto px-4">
                        <Link href="/" aria-label="Armmís">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/logo-armmis.png" alt="Armmís" width={980} height={219} className="h-6 w-auto" />
                        </Link>
                    </div>
                </header>

                <div className="container mx-auto px-4 py-16">
                    <div className="mx-auto max-w-2xl space-y-6 text-center">
                        <ShoppingBag size={64} className="mx-auto text-gray-300" />
                        <h1 className="text-3xl font-light">Seu carrinho está vazio</h1>
                        <Link
                            href="/"
                            className="inline-block rounded-lg bg-black px-8 py-3 text-white hover:bg-gray-800"
                        >
                            Continuar Comprando
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <header className="border-b bg-white py-4">
                <div className="container mx-auto px-4">
                    <Link href="/" aria-label="Armmís">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/logo-armmis.png" alt="Armmís" width={980} height={219} className="h-6 w-auto" />
                        </Link>
                </div>
            </header>

            <div className="container mx-auto px-4 py-8">
                <h1 className="mb-8 text-3xl font-light">Carrinho de Compras</h1>

                <div className="grid gap-8 lg:grid-cols-3">
                    {/* Cart Items */}
                    <div className="space-y-4 lg:col-span-2">
                        <label className="flex cursor-pointer items-center gap-3 rounded-lg border bg-white px-4 py-3">
                            <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={(e) => setAllSelected(e.target.checked)}
                                className="h-5 w-5 accent-[#000000]"
                            />
                            <span className="text-sm font-medium">
                                Selecionar todos os itens
                            </span>
                        </label>

                        {items.map((item: CartItem, index: number) => {
                            const issue = stockIssue(item);
                            // 16/12 (auditoria): o "+" deixava passar do estoque e só
                            // depois aparecia o aviso. Agora para no disponível.
                            const disponivel = availableFor(item);
                            const noLimite = disponivel !== null && item.quantity >= disponivel;

                            return (
                                <div
                                    key={`${item.id}-${item.selectedColor}-${index}`}
                                    className={`flex flex-col gap-4 rounded-lg border bg-white p-4 transition-opacity sm:flex-row ${isSelected(item) ? "" : "opacity-50"
                                        } ${issue && isSelected(item) ? "border-red-300" : ""}`}
                                >
                                    <div className="flex items-center">
                                        <input
                                            type="checkbox"
                                            checked={isSelected(item)}
                                            onChange={() => toggleSelected(index)}
                                            className="h-5 w-5 accent-[#000000]"
                                            aria-label={`Selecionar ${item.name}`}
                                        />
                                    </div>

                                    <div className="relative mx-auto h-32 w-24 flex-shrink-0 overflow-hidden rounded bg-gray-100 sm:mx-0">
                                        <Image
                                            src={fotoDoItem(item)}
                                            alt={item.name}
                                            fill
                                            // 02/12: sem "sizes" o next/image pedia a foto em 1920 px
                                            // para um quadrado de 96 px; no celular ficava cinza até baixar.
                                            sizes="96px"
                                            className="object-cover"
                                        />
                                    </div>

                                    <div className="flex-1 space-y-2">
                                        <h3 className="font-medium">{item.name}</h3>
                                        <p className="text-sm text-gray-600">
                                            Cor: {nomeCor(item.selectedColor)}
                                            {item.selectedSize ? ` · Tam: ${item.selectedSize}` : ""}
                                        </p>
                                        <p className="font-semibold">
                                            R$ {unitPriceIn(item, modo).toFixed(2).replace(".", ",")}
                                            {modo === "varejo" && unitPriceIn(item, "varejo") > item.price && (
                                                <span className="ml-2 text-xs font-normal text-gray-500">
                                                    Atacado: R$ {item.price.toFixed(2).replace(".", ",")}
                                                </span>
                                            )}
                                        </p>
                                        {(() => {
                                            const prod = porId.get(item.id);
                                            if (!prod?.promo && !prod?.reposicao) return null;
                                            return (
                                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                                    {prod.promo && <PromoTag selo={prod.promo.selo} pct={pctDe(prod)} compacta />}
                                                    {prod.promo?.fim && (
                                                        <span className="text-xs font-medium text-red-600">
                                                            Aproveite: termina {new Date(new Date(prod.promo.fim).getTime() - 60_000).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}
                                                        </span>
                                                    )}
                                                    {prod.reposicao && <ReposicaoTag compacta />}
                                                </div>
                                            );
                                        })()}
                                        {issue && (
                                            <p className="flex items-center gap-1.5 text-xs font-medium text-red-600">
                                                <AlertCircle size={13} />
                                                {issue}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-row items-center justify-between sm:flex-col sm:items-end sm:justify-between">
                                        <button
                                            onClick={() => handleRemove(index)}
                                            className="text-gray-400 hover:text-red-500"
                                        >
                                            <Trash2 size={18} />
                                        </button>

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => setQuantity(index, item.quantity - 1)}
                                                className="h-8 w-8 rounded border hover:bg-gray-100"
                                            >
                                                -
                                            </button>
                                            <span className="w-8 text-center">{item.quantity}</span>
                                            <button
                                                onClick={() => !noLimite && setQuantity(index, item.quantity + 1)}
                                                disabled={noLimite}
                                                aria-label="Aumentar"
                                                title={noLimite ? `Só ${disponivel} disponíve${disponivel === 1 ? "l" : "is"}` : undefined}
                                                className="h-8 w-8 rounded border hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent"
                                            >
                                                +
                                            </button>
                                        </div>

                                        <p className="font-semibold">
                                            R${" "}
                                            {(unitPriceIn(item, modo) * item.quantity).toFixed(2).replace(".", ",")}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}

                        <CartSugestoes sugestoes={sugestoes} faltaParaAtacado={faltaParaAtacado} />

                        {ofertas.length > 0 && (
                            <section className="mt-8 rounded-lg border bg-white p-4 sm:p-6">
                                <h2 className="text-xl font-medium">Você já viu? ✨ Ofertas especiais de hoje</h2>
                                <p className="mt-1 text-sm text-gray-600">
                                    Produtos com preço especial ou que acabaram de chegar. Aproveite para completar o seu pedido.
                                </p>
                                <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                                    {ofertas.map((p) => (
                                        <ProductCard key={p.id} product={p} />
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>

                    {/* Order Summary */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-4 space-y-4 rounded-lg border bg-white p-6">
                            <h2 className="text-xl font-medium">Resumo do Pedido</h2>

                            {/* Mesmo contador de atacado (R$ 199) da barra da vitrine,
                                aqui sobre o valor SELECIONADO (o que vai pro checkout). */}
                            {selectedCount > 0 && (
                                <MinOrderStatus wholesaleSubtotal={selectedWholesaleSubtotal} />
                            )}

                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span>
                                        Subtotal ({selectedCount}{" "}
                                        {selectedCount === 1 ? "item" : "itens"}
                                        {selectedCount > 0 && ` · ${modo === "atacado" ? "atacado" : "varejo"}`})
                                    </span>
                                    <span>R$ {selectedSubtotal.toFixed(2).replace(".", ",")}</span>
                                </div>
                            </div>

                            <CartFrete items={itensSelecionados} />

                            <div className="border-t pt-4">
                                <div className="flex justify-between text-lg font-semibold">
                                    <span>Total dos produtos</span>
                                    <span>R$ {total.toFixed(2).replace(".", ",")}</span>
                                </div>
                                <div className="mt-1 flex justify-between text-sm font-medium text-green-700">
                                    <span>No PIX ({Math.round(PIX_DISCOUNT_RATE * 100)}% OFF)</span>
                                    <span>R$ {totalPix.toFixed(2).replace(".", ",")}</span>
                                </div>
                                <p className="mt-1 text-xs text-gray-500">Frete à parte, escolhido no checkout.</p>
                            </div>

                            {selectedCount === 0 ? (
                                <button
                                    disabled
                                    className="w-full cursor-not-allowed rounded-lg bg-gray-300 py-3 text-white"
                                >
                                    Selecione ao menos um item
                                </button>
                            ) : hasBlockingIssue ? (
                                <button
                                    disabled
                                    className="w-full cursor-not-allowed rounded-lg bg-gray-300 py-3 text-white"
                                >
                                    Ajuste os itens sem estoque
                                </button>
                            ) : (
                                <Link href="/checkout">
                                    <button className="w-full rounded-lg bg-black py-3 text-white hover:bg-gray-800">
                                        Finalizar Compra
                                    </button>
                                </Link>
                            )}

                            <Link href="/">
                                <button className="mt-3 w-full rounded-lg border py-3 hover:bg-gray-50">
                                    Continuar Comprando
                                </button>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
