import { Star } from "lucide-react";
import type { Review } from "../../types/product/products";

// 16/12 (Chris): depoimentos REAIS — avaliações de clientes na Shopee e no
// TikTok, com o texto como a cliente escreveu e o nome como o marketplace
// mostra. Marketplace não informa cidade: no lugar dela vai a origem
// ("Avaliação na Shopee"). Sem depoimento marcado como destaque, nada aparece.
export type Depoimento = Review & { productCode?: string };

function Estrelas({ nota }: { nota: number }) {
    return (
        <span className="inline-flex gap-0.5" aria-label={`${nota} de 5 estrelas`}>
            {Array.from({ length: 5 }).map((_, i) => (
                <Star
                    key={i}
                    size={14}
                    className={i < Math.round(nota) ? "fill-[#E4A11B] text-[#E4A11B]" : "fill-gray-200 text-gray-200"}
                />
            ))}
        </span>
    );
}

const origem = (canal?: string) => (canal ? `Avaliação ${canal === "TikTok" ? "no" : "na"} ${canal}` : "Avaliação real");

// Os 2 mais curtos vão para a faixa do banner; a seção de baixo mostra os OUTROS
// (17/12, auditoria: dois depoimentos apareciam repetidos na home).
const doisCurtos = (itens: Depoimento[]) =>
    [...itens].sort((a, b) => a.comment.length - b.comment.length).slice(0, 2);

function Cartao({ d }: { d: Depoimento }) {
    return (
        <figure className="flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <Estrelas nota={d.rating} />
            {/* texto inteiro, sem corte (17/12: estava cortado e sem "ler mais") */}
            <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-gray-700">
                “{d.comment}”
            </blockquote>
            <figcaption className="mt-4 flex items-center gap-3">
                {d.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.photo} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover" />
                )}
                <span className="text-xs text-gray-500">
                    <strong className="block text-sm font-medium text-gray-900">{d.author}</strong>
                    {origem(d.channel)}
                </span>
            </figcaption>
        </figure>
    );
}

// Seção da home, no lugar da grade do Instagram (6 a 9 depoimentos).
export function Depoimentos({ itens }: { itens: Depoimento[] }) {
    const curtos = doisCurtos(itens);
    const resto = itens.filter((d) => !curtos.includes(d));
    if (!resto.length) return null;
    return (
        <section className="bg-[#F5F5F5] py-16">
            <div className="container mx-auto px-4">
                <h2 className="mb-2 text-center text-3xl font-light">Quem comprou, aprova</h2>
                <p className="mb-10 text-center text-sm text-gray-500">
                    Avaliações reais de clientes na Shopee e no TikTok
                </p>
                <div className={`grid gap-4 sm:grid-cols-2 ${resto.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
                    {resto.slice(0, 9).map((d, i) => (
                        <Cartao key={`${d.author}-${i}`} d={d} />
                    ))}
                </div>
            </div>
        </section>
    );
}

// Faixa curta logo abaixo do banner dos R$ 199: um ou dois depoimentos.
export function DepoimentosCurtos({ itens }: { itens: Depoimento[] }) {
    const curtos = doisCurtos(itens);
    if (!curtos.length) return null;
    return (
        <section className="container mx-auto px-4 pt-8">
            <div className="grid gap-4 md:grid-cols-2">
                {curtos.map((d, i) => (
                    <Cartao key={`${d.author}-${i}`} d={d} />
                ))}
            </div>
        </section>
    );
}
