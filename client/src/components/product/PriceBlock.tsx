import { effectivePrice, hasActiveSale, pixFromPrice } from "../../utils/pricing";
import type { PriceBlockProps } from "../../types/product/products";
import { MIN_ORDER, MIN_ORDER_LABEL, formatBRL } from "../../lib/minOrder";
import { productPrices } from "../../utils/varejoAtacado";
import { ContagemRegressiva } from "./ContagemRegressiva";
import { EtiquetaPromo } from "./EtiquetaPromo";
import { Kaushan_Script } from "next/font/google";

const pincel = Kaushan_Script({ subsets: ["latin"], weight: ["400"], display: "swap" });

// "termina domingo, 29/11, às 23:59" — a promoção acaba no instante gravado; mostra o minuto anterior.
function quandoTermina(fim: string | null): string | null {
    if (!fim) return null;
    const d = new Date(new Date(fim).getTime() - 60_000);
    if (Number.isNaN(d.getTime())) return null;
    const dia = d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
    const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
    return `termina ${dia}, às ${hora}`;
}

// Cada etiqueta tem a sua arte (EtiquetaPromo, o mesmo arquivo da prévia do painel).
export function PromoTag({ selo, fim, pct, compacta = false }: { selo: string; fim?: string | null; pct: number; compacta?: boolean }) {
    const termina = compacta ? null : quandoTermina(fim ?? null);
    return (
        <div className={compacta ? "" : "mb-3"}>
            <EtiquetaPromo selo={selo} pct={pct} termina={termina} compacta={compacta} pincel={pincel.className} />
        </div>
    );
}

export function PriceBlock({
    price,
    salePrice,
    saleStart,
    saleEnd,
    retailPrice,
    installments,
    installmentPrice,
    promo,
    isOutlet = false,
}: PriceBlockProps) {
    const effective = effectivePrice(price, salePrice, saleStart, saleEnd);
    const onSale = hasActiveSale(price, salePrice, saleStart, saleEnd);
    const pct = onSale && price > 0 ? Math.round((1 - effective / price) * 100) : 0;
    // Varejo x atacado (30/11/2026): em destaque o preço de VAREJO (o de quem
    // leva 1 peça); o de atacado vem embaixo. Sem varejo cadastrado os dois são
    // iguais e o bloco fica como era.
    const { varejo, atacado, temVarejo } = productPrices({ price, salePrice, saleStart, saleEnd, retailPrice });
    // 16/12 (Chris): preço "de" riscado só no Outlet; fora dele vale só o preço de venda.
    const riscado = isOutlet && price > varejo;
    const installmentValue = onSale || temVarejo ? varejo / installments : installmentPrice;
    // 16/12 (Chris): conta de incentivo — menor nº de peças deste produto cuja
    // soma pelo atacado chega ao MIN_ORDER (em centavos, como o servidor).
    const atacadoCents = Math.round(atacado * 100);
    const pecasAtacado = atacadoCents > 0 ? Math.ceil(Math.round(MIN_ORDER * 100) / atacadoCents) : 0;

    return (
        <div className="border-b border-t py-4">
            {/* Etiqueta da promoção especial (22/11, Chris: "tipo isso onde fica o preço") */}
            {promo && <PromoTag selo={promo.selo} fim={promo.fim} pct={pct} />}
            {promo?.fim && <ContagemRegressiva fim={promo.fim} />}
            {temVarejo ? (
                /* 15/12 (Chris): "Atacado R$ Y" em cima e "Varejo R$ X" embaixo,
                   letra maior e os dois do MESMO tamanho. */
                <div className="grid grid-cols-[auto_auto] items-baseline justify-start gap-x-3">
                    <span className="text-2xl font-bold sm:text-3xl">Atacado</span>
                    <span className="text-2xl font-bold text-red-600 sm:text-3xl">{formatBRL(atacado)}</span>
                    <span />
                    <span className="mb-3 text-sm text-gray-600">
                        compras a partir de {MIN_ORDER_LABEL} ·{" "}
                        <span className="font-semibold text-green-600">{formatBRL(pixFromPrice(atacado))} no PIX (5% de desconto)</span>
                        {" "}· ou {installments}x de {formatBRL(atacado / installments)} sem juros
                        {pecasAtacado > 1 && (
                            <span className="mt-1 block font-medium text-gray-800">
                                Leve {pecasAtacado} peças = {formatBRL((pecasAtacado * atacadoCents) / 100)} no atacado
                                <span className="font-normal text-gray-500"> (misture cores e tamanhos)</span>
                            </span>
                        )}
                    </span>

                    <span className="text-2xl font-bold sm:text-3xl">Varejo</span>
                    <span className="text-2xl font-bold sm:text-3xl">
                        {formatBRL(varejo)}
                        {riscado && (
                            <span className="ml-3 text-lg font-normal text-gray-400 line-through">{formatBRL(price)}</span>
                        )}
                    </span>
                    <span />
                    <span className="text-sm text-gray-600">
                        <span className="font-semibold text-green-600">{formatBRL(pixFromPrice(varejo))} no PIX (5% de desconto)</span>{" "}
                        · ou {installments}x de {formatBRL(installmentValue)} sem juros
                    </span>
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="text-3xl font-bold sm:text-4xl">
                            R$ {varejo.toFixed(2).replace(".", ",")}
                        </span>
                        {onSale && riscado && (
                            <span className="text-lg text-gray-400 line-through">
                                R$ {price.toFixed(2).replace(".", ",")}
                            </span>
                        )}
                        <span className="text-base font-semibold text-green-600 sm:text-lg">
                            R$ {pixFromPrice(varejo).toFixed(2).replace(".", ",")} no
                            PIX (5% de desconto)
                        </span>
                    </div>
                    <p className="mt-1 text-gray-600">
                        ou {installments}x de R$ {installmentValue.toFixed(2).replace(".", ",")}{" "}
                        sem juros
                    </p>
                </>
            )}
        </div>
    );
}
