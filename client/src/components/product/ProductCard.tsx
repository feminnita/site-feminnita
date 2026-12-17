"use client";

import { nomeCor } from "@/src/utils/nomeCor";
import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { QuickBuyPanel } from "./QuickBuyPanel";
import { PromoTag } from "./PriceBlock";
import { ReposicaoTag } from "./ReposicaoTag";
import { effectivePrice, hasActiveSale, pixFromPrice } from "@/src/utils/pricing";
import { getDisplayImages, normalizeColorKey } from "@/src/utils/product";
import { preCarregarPaginaProduto } from "@/src/utils/preCarregarFoto";
import { productPrices } from "@/src/utils/varejoAtacado";
import { formatBRL } from "@/src/lib/minOrder";
import { sortSizes } from "@/src/utils/sizes";
import type { StoreProduct } from "@/src/types/product/products";

interface ProductCardProps {
    product: StoreProduct;
    // Mostra o CÓDIGO acima do nome (foto+código+nome+preço+compra rápida).
    // Off por padrão pra não mexer na vitrine existente; ligado nos carrosséis do produto.
    showCode?: boolean;
    // Foto de OUTRA COR pra o card (afinidade de sessão, só nos carrosséis do produto).
    // Quando presente, mostra ESSA foto sem o swap de hover confuso. Sem ela = vitrine intacta.
    overrideImage?: string;
    // Nome da cor exibida no card (linha discreta sob o nome). Só com overrideImage.
    colorLabel?: string;
    // Cor que o link leva para a página do produto (?cor=). Quando o card É uma
    // cor, clicar tem que abrir NAQUELA estampa — a cliente clicou no xadrez,
    // chegar no liso seria trocar a mercadoria na frente dela.
    corDoLink?: string;
    // Estampa que o card mostra na CAPA ao nascer. O card continua inteiro:
    // bolinhas de cor, tamanhos e compra rápida seguem ali. É um card do mesmo
    // produto começando por outra cor — não um card amputado de uma cor só.
    corInicial?: string;
}

// Fotos da COR, tolerante a caixa/acento. Vazio quando a cor não tem foto.
function colorPhotos(
    product: Pick<StoreProduct, "colorImages">,
    color: string,
): string[] {
    const map = product.colorImages;
    if (!map || !color) return [];
    const target = normalizeColorKey(color);
    const key = Object.keys(map).find((k) => normalizeColorKey(k) === target);
    return key ? map[key] ?? [] : [];
}

function colorThumb(
    product: Pick<StoreProduct, "colorImages">,
    color: string,
): string | undefined {
    return colorPhotos(product, color)[0];
}

// Card de VITRINE com COMPRA RÁPIDA dentro do card (QuickBuyPanel).
// Produto sem estoque NÃO aparece na vitrine (filtrado no backend), então o card
// sempre mostra "Comprar" — a disponibilidade fina (cor×tamanho) é conferida ao abrir.
export function ProductCard({
    product,
    showCode = false,
    overrideImage,
    colorLabel,
    corDoLink,
    corInicial,
}: ProductCardProps) {
    const [isFavorite, setIsFavorite] = useState(false);
    const [open, setOpen] = useState(false);
    // Cor selecionada NO CARD: troca a foto do card pela foto daquela cor (B2).
    // Só na vitrine (sem overrideImage — o carrossel do produto fixa a própria foto).
    const [selectedColor, setSelectedColor] = useState<string | null>(corInicial ?? null);

    const effective = effectivePrice(product.price, product.salePrice, product.saleStart, product.saleEnd);
    const onSale = hasActiveSale(product.price, product.salePrice, product.saleStart, product.saleEnd);
    // 16/12 (Chris): "tira o preço riscado... deixa a opção de colocar riscado no outlet apenas".
    // Fora do Outlet o card mostra só Atacado e Varejo (sem riscado e sem selo "Oferta").
    const precos = productPrices(product);
    const riscado = product.isOutlet && product.price > precos.varejo;

    const base = `/produto/${product.slug ?? product.id}`;
    // 16/12: a cor tocada na bolinha vai junto no link — o produto abre nela.
    const corNoLink = corDoLink ?? selectedColor;
    const href = corNoLink ? `${base}?cor=${encodeURIComponent(corNoLink)}` : base;

    // Vitrine mostra bolinhas de cor + tamanhos; o carrossel do produto (overrideImage) não.
    const showVariants = !overrideImage;
    // A vitrine anuncia o que EXISTE, nao o que esta cadastrado.
    //
    // Antes usava a lista do cadastro e virava promessa falsa: o 61000 exibia
    // 4 estampas e P·M·G·GG no card, e ao clicar a cliente encontrava 2
    // estampas e P·M·G — Preto e Satin zerados, Bege sem GG.
    //
    // O ?? mantem a loja de pe se o servidor ainda nao mandar os campos novos.
    const colors = showVariants ? product.availableColors ?? product.colors ?? [] : [];
    const sizes = showVariants
        ? sortSizes(product.availableSizes ?? product.sizes ?? [])
        : [];
    const MAX_SWATCHES = 6;

    // Foto do card: cor escolhida (se tiver foto) → senão capa. Com overrideImage, fixa.
    const colorImg = selectedColor ? colorThumb(product, selectedColor) : undefined;
    const baseImage = overrideImage ?? product.images?.[0];
    const primary = colorImg ?? baseImage;
    // Troca no hover. Ordem de preferencia:
    //   1. segunda pose da PROPRIA cor (o ideal — nao existe ainda: a Chris
    //      gera uma foto por cor);
    //   2. foto do ensaio que NAO seja capa de nenhuma outra cor;
    //   3. qualquer foto do ensaio diferente da que esta na capa.
    //
    // O passo 2 e a licao do primeiro teste no ar: o card da estampa de tucanos
    // virava a estampa verde, que era a capa do card do lado — dois cards
    // identicos na tela. Pulando as capas alheias, o hover mostra uma pose do
    // ensaio em vez de clonar o vizinho.
    //
    // 09/11 (Chris): o card de uma cor so troca no hover para OUTRA FOTO DA
    // MESMA ESTAMPA. A foto do ensaio e a capa do produto (60500: poá preto) e
    // fazia todo card de cor virar a mesma estampa quando o mouse passava — "do
    // que adianta aparecer a mesma estampa na vitrine". Sem segunda foto da
    // cor, o card fica parado na estampa dele. Card sem cor segue com o ensaio.
    const fotosDaCor = selectedColor ? colorPhotos(product, selectedColor) : [];
    const secondary = showVariants
        ? selectedColor
            ? fotosDaCor[1]
            : product.images?.[1]
        : undefined;

    // 17/12: a foto grande que a página do produto vai abrir (mesma regra da
    // página: cor do link, senão a 1ª cor) começa a baixar no toque/mouse.
    const corDaPagina =
        (corNoLink && product.colors?.find((c) => normalizeColorKey(c) === normalizeColorKey(corNoLink))) ||
        product.colors?.[0] ||
        "";
    const preCarregar = () =>
        preCarregarPaginaProduto({
            galeria: getDisplayImages(product, corDaPagina),
            temVideo: !!product.videoUrl,
            fotosDasCores: (product.colors ?? [])
                .map((c) => {
                    const k = Object.keys(product.colorImages ?? {}).find(
                        (x) => normalizeColorKey(x) === normalizeColorKey(c),
                    );
                    return k ? product.colorImages[k]?.[0]?.trim() : undefined;
                })
                .filter((u): u is string => !!u),
        });

    return (
        <div
            className="product-card group relative"
            onPointerEnter={preCarregar}
            onTouchStart={preCarregar}
            onFocus={preCarregar}
        >
            <Link href={href} className="block">
                {/* 16/12 (Chris): foto 4:5 recortada no tronco (object-position 50% 25%) — a blusa
                    aparece inteira no card; a foto inteira 1143x2048 fica para a página do produto.
                    NUNCA some ao abrir a compra rápida (painel abre ao lado/abaixo) */}
                <div className="relative aspect-[4/5] overflow-hidden bg-[#F3F3F3]">
                    {primary ? (
                        <div className="relative h-full w-full">
                            <Image
                                key={primary}
                                src={primary}
                                alt={product.name}
                                fill
                                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 50vw"
                                className={`object-cover object-[50%_25%] transition-opacity duration-500 ${secondary ? "group-hover:opacity-0" : ""}`}
                                quality={90}
                            />
                            {/* Segunda foto no hover — só quando há capa alternativa
                                (vitrine). Com overrideImage/cor escolhida a foto fica fixa. */}
                            {secondary && (
                                <Image
                                    src={secondary}
                                    alt={product.name}
                                    fill
                                    sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 50vw"
                                    className="object-cover object-[50%_25%] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                                    quality={90}
                                />
                            )}
                        </div>
                    ) : (
                        // Placeholder neutro com o NOME do produto — nunca quadrado quebrado.
                        <div className="flex h-full w-full items-center justify-center bg-[#EEEEEE] p-4">
                            <span className="line-clamp-4 text-center text-sm font-light tracking-wide text-[#000000]/60">
                                {product.name}
                            </span>
                        </div>
                    )}

                    {/* Promoção especial com data (Black Friday, lançamento...): a etiqueta
                        dela no lugar do selo "Oferta" de sempre. 22/11 Chris: no rodapé da foto. */}
                    {product.promo ? (
                        <span className="absolute bottom-3 left-3">
                            <PromoTag
                                selo={product.promo.selo}
                                pct={product.price > 0 ? Math.round((1 - effective / product.price) * 100) : 0}
                                compacta
                            />
                        </span>
                    ) : onSale && product.isOutlet && (
                        <span className="absolute left-3 top-3 rounded-full bg-[#000000] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                            {/* 16/12 (auditoria): "Outlet" explica o preço riscado fora da página do Outlet. */}
                            Outlet
                        </span>
                    )}

                    {/* Favoritar no hover, sobre a foto */}
                    <div className="pointer-events-none absolute right-3 top-3 opacity-0 transition-opacity duration-300 group-hover:pointer-events-auto group-hover:opacity-100">
                        <button
                            type="button"
                            aria-label="Favoritar"
                            onClick={(e) => {
                                e.preventDefault();
                                setIsFavorite((v) => !v);
                            }}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/95 shadow-md transition-colors hover:bg-white"
                        >
                            <Heart
                                size={18}
                                className={isFavorite ? "fill-[#000000] text-[#000000]" : "text-gray-700"}
                            />
                        </button>
                    </div>
                </div>
            </Link>

            {/* Nome + variações + preço */}
            <div className="mt-3 space-y-1">
                {showCode && product.code && (
                    <p className="text-xs uppercase tracking-wide text-gray-400">
                        {product.code}
                    </p>
                )}
                <Link href={href}>
                    <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium text-gray-900 transition-colors hover:text-[#000000]">
                        {product.name}
                    </h3>
                </Link>
                {colorLabel && (
                    <p className="text-xs text-gray-500">Cor: {nomeCor(colorLabel)}</p>
                )}

                {/* Cores como BOLINHAS (foto da cor quando existir) — clicar troca a foto (B2). */}
                {colors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {colors.slice(0, MAX_SWATCHES).map((c) => {
                            const thumb = colorThumb(product, c);
                            const active =
                                normalizeColorKey(selectedColor ?? "") === normalizeColorKey(c);
                            return (
                                <button
                                    key={c}
                                    type="button"
                                    title={nomeCor(c)}
                                    aria-label={`Cor ${c}`}
                                    aria-pressed={active}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setSelectedColor((prev) => (prev === c ? null : c));
                                    }}
                                    className={`relative h-6 w-6 shrink-0 overflow-hidden rounded-full border transition ${
                                        active
                                            ? "border-[#000000] ring-2 ring-[#000000]/40"
                                            : "border-gray-300 hover:border-[#000000]"
                                    }`}
                                >
                                    {thumb ? (
                                        <Image
                                            src={thumb}
                                            alt={c}
                                            fill
                                            sizes="24px"
                                            className="object-cover"
                                        />
                                    ) : (
                                        // Sem foto e sem HEX: swatch neutro (nome fica no title/tooltip).
                                        <span className="block h-full w-full bg-gradient-to-br from-gray-200 to-gray-400" />
                                    )}
                                </button>
                            );
                        })}
                        {colors.length > MAX_SWATCHES && (
                            <span className="text-xs text-gray-400">
                                +{colors.length - MAX_SWATCHES}
                            </span>
                        )}
                    </div>
                )}

                {/* Tamanhos como ETIQUETAS de texto: "M · G · GG". */}
                {sizes.length > 0 && (
                    <p className="text-xs tracking-wide text-gray-500">
                        {sizes.join(" · ")}
                    </p>
                )}

                {/* "Chegou reposição" (22/11, Chris): versão menor, junto do preço, abaixo da foto */}
                {product.reposicao && (
                    <div className="pt-0.5">
                        <ReposicaoTag compacta />
                    </div>
                )}
                {precos.temVarejo ? (
                    /* 15/12 (Chris): atacado em cima, varejo embaixo, mesmo tamanho. */
                    <div className="pt-0.5">
                        <p className="whitespace-nowrap text-base font-semibold text-gray-900">
                            Atacado <span className="text-red-600">{formatBRL(precos.atacado)}</span>
                        </p>
                        {/* 16/12 (Chris): só 2 preços no card. O "de" riscado fica colado no varejo
                            (é dele) e a regra do R$ 199 sobe para o topo da grade (RegraAtacado). */}
                        <p className="flex flex-wrap items-baseline gap-x-1.5 text-base font-semibold text-gray-900">
                            <span className="whitespace-nowrap">Varejo {formatBRL(precos.varejo)}</span>
                            {riscado && (
                                <span className="whitespace-nowrap text-xs font-normal text-gray-400 line-through">{formatBRL(product.price)}</span>
                            )}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
                            <p className="text-base font-semibold text-gray-900">
                                R$ {precos.varejo.toFixed(2).replace(".", ",")}
                            </p>
                            {onSale && riscado && (
                                <p className="text-sm text-gray-400 line-through">
                                    R$ {product.price.toFixed(2).replace(".", ",")}
                                </p>
                            )}
                        </div>
                        <p className="text-xs text-gray-500">
                            R$ {pixFromPrice(precos.varejo).toFixed(2).replace(".", ",")} no PIX
                        </p>
                    </>
                )}

                {/* CTA persistente (mobile-first): grande, sempre visível ao toque. */}
                <button
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOpen(true);
                    }}
                    className="mt-2 w-full rounded-full bg-[#000000] py-3 text-sm font-semibold uppercase tracking-wide text-[#F5F5F5] transition-colors hover:bg-[#262626]"
                >
                    Comprar
                </button>
            </div>

            {open && (
                <QuickBuyPanel
                    product={product}
                    initialColor={selectedColor ?? undefined}
                    onClose={() => setOpen(false)}
                />
            )}
        </div>
    );
}
