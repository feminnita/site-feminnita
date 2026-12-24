import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
    fetchProductServer as fetchProduct,
    produtoNaoExiste,
} from "@/src/services/productsService";
import {
    JsonLd,
    breadcrumbSchema,
    productSchema,
} from "@/src/components/common/JsonLd";
import ProductPageClient from "./ProductPageClient";

const SITE_NAME = "Armmís";
const TITLE_SUFFIX = ` | ${SITE_NAME}`;
const TITLE_MAX = 60;
const DESC_MAX = 155;

// Corta um texto num limite de caracteres SEM quebrar palavra: recua até o último
// espaço e limpa pontuação solta na ponta. `ellipsis` só é aplicado quando de fato
// houve corte (texto maior que o limite).
function truncateAtWord(text: string, max: number, ellipsis: boolean): string {
    const t = text.trim();
    if (t.length <= max) return t;
    const slice = t.slice(0, max);
    const lastSpace = slice.lastIndexOf(" ");
    const base = (lastSpace > 0 ? slice.slice(0, lastSpace) : slice).replace(
        /[\s.,;:!?\-–—]+$/,
        "",
    );
    return ellipsis ? `${base}…` : base;
}

// Descrição é HTML longo (parágrafos, <h3>, <ul>, tabela de medidas, frete). Para o
// fallback de SEO pegamos só o PRIMEIRO BLOCO DE TEXTO REAL: quebramos por tags de
// bloco, tiramos as tags, normalizamos espaços e escolhemos o primeiro trecho com
// conteúdo de verdade (>= 40 chars) — ignorando heading curto, item de lista e célula.
function firstMeaningfulParagraph(html: string): string {
    const blocks = html
        .replace(
            /<\s*(br|\/p|\/div|\/h[1-6]|\/li|\/tr|\/td|\/th|\/table|\/ul|\/ol)\s*\/?>/gi,
            "\n",
        )
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .split("\n")
        .map((b) => b.replace(/\s+/g, " ").trim())
        .filter((b) => b.length > 0);

    return blocks.find((b) => b.length >= 40) ?? blocks[0] ?? "";
}

// SEO por produto COM FALLBACK: se a dona deixar meta_title/meta_description em
// branco no cadastro, usamos o nome e a descrição do produto. Assim nenhum produto
// herda o título genérico do layout raiz — cada um tem SEO próprio.
export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;
    const product = await fetchProduct(id);

    if (!product) {
        return { title: "Produto não encontrado" };
    }

    // TÍTULO: meta_title preenchido é usado como está. Senão, nome do produto cortado
    // em palavra inteira reservando o espaço do sufixo " | Feminnita" (~60 chars).
    // `absolute` evita que o template do layout raiz duplique o sufixo.
    const titleAbsolute = product.metaTitle
        ? product.metaTitle
        : `${truncateAtWord(product.name, TITLE_MAX - TITLE_SUFFIX.length, false)}${TITLE_SUFFIX}`;

    // DESCRIÇÃO: meta_description preenchida, senão o 1º parágrafo real da descrição,
    // cortado em palavra inteira (~155). Só cai no texto de marca se não houver nada.
    const descSource =
        product.metaDescription ||
        firstMeaningfulParagraph(product.description || "");
    const description = descSource
        ? truncateAtWord(descSource, DESC_MAX, true)
        : `${product.name} — Armmís: pijamas e moda íntima no atacado, direto da fábrica.`;

    // og:image / twitter:image = FOTO DE CAPA do produto (aparece ao compartilhar o
    // link no WhatsApp). Sem foto de capa, OMITE — nunca cai pro logo da loja.
    const image = product.images?.[0];
    const canonical = `/produto/${product.slug || product.id}`;

    return {
        title: { absolute: titleAbsolute },
        description,
        alternates: { canonical },
        openGraph: {
            title: titleAbsolute,
            description,
            url: canonical,
            type: "website",
            locale: "pt_BR",
            siteName: SITE_NAME,
            ...(image ? { images: [image] } : {}),
        },
        twitter: {
            card: "summary_large_image",
            title: titleAbsolute,
            description,
            ...(image ? { images: [image] } : {}),
        },
    };
}

export default async function ProductPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ cor?: string | string[] }>;
}) {
    const { id } = await params;
    // ?cor= dos cards da vitrine: lido aqui para a foto certa ja vir no HTML.
    const { cor } = await searchParams;
    const initialCor = (Array.isArray(cor) ? cor[0] : cor) ?? null;

    // Os dados estruturados sao montados AQUI, no servidor, e nao dentro do
    // componente de cliente. La eles so existiam depois que a pagina carregava no
    // navegador — entao nao apareciam no HTML entregue, e o Google nao recebia
    // preco nem disponibilidade nenhuma. Conferido na loja no ar: a pagina do
    // 31700 vinha com ZERO blocos de dados estruturados.
    const product = await fetchProduct(id);

    // 24/12: produto que nao existe mais respondia 200 com "Produto nao
    // encontrado", e o Google acusava soft 404. Agora responde 404 de verdade.
    if (!product && (await produtoNaoExiste(id))) notFound();

    const showCategoryCrumb =
        !!product?.category &&
        product.category !== "Aguardando classificação" &&
        product.category !== "bling-aguardando-classificacao";

    return (
        <>
            {product && (
                <>
                    <JsonLd data={productSchema(product)} />
                    <JsonLd
                        data={breadcrumbSchema([
                            { name: "Home", url: "https://www.armmis.com.br/" },
                            ...(showCategoryCrumb
                                ? [
                                      {
                                          name: product.category as string,
                                          url: `https://www.armmis.com.br/categoria/${product.category}`,
                                      },
                                  ]
                                : []),
                            {
                                name: product.name,
                                url: `https://www.armmis.com.br/produto/${id}`,
                            },
                        ])}
                    />
                </>
            )}
            {/* O produto ja buscado aqui vai junto para a pagina. Antes ela chegava
                vazia (so o circulo girando) e o celular buscava o produto de novo
                para so entao pedir a foto: no Clarity de 16/11 a foto principal
                levava 6,6 s para aparecer. Assim a foto ja vem no HTML. */}
            <ProductPageClient
                id={id}
                initialProduct={product}
                initialCor={initialCor}
            />
        </>
    );
}
