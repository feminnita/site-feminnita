import { getImageProps } from "next/image";

// 17/12 (Chris): na página do produto a foto principal ficava um instante em
// branco até chegar. Agora, quando a cliente encosta o dedo/mouse num card da
// vitrine ou da busca, o navegador já começa a baixar a foto grande — a MESMA
// (mesmo tamanho e qualidade 90) que a página do produto vai pedir. Quando a
// página abre, a foto já está no aparelho e aparece inteira, sem borrar nada.
//
// A galeria (ProductGallery) usa estas mesmas medidas: se mudar lá, muda aqui,
// senão o navegador baixa outra versão e o ganho some.
export const SIZES_FOTO_PRODUTO =
    "(max-width: 415px) calc(100vw - 32px), (max-width: 768px) 384px, 45vw";
export const QUALIDADE_FOTO_PRODUTO = 90;

// Miniaturas da galeria: a linha divide a tela do celular entre elas (teto 112 px).
export function sizesMiniatura(qtdMiniaturas: number): string {
    const largura = Math.min(
        112,
        Math.ceil((388 - 8 * (qtdMiniaturas - 1)) / Math.max(qtdMiniaturas, 1)),
    );
    return `(max-width: 767px) ${largura}px, 112px`;
}
// Fotos das bolinhas de cor na página do produto (ColorSelector).
export const SIZES_BOLINHA = "72px";
// Só o que passa pelo otimizador (mesma lista do ColorSelector / next.config).
const HOSTS_OTIMIZADOS = [
    "pub-3c261fc069aa46e795f1276f1f25ed51.r2.dev",
    "res.cloudinary.com",
    "ctvitzzddrumphhhreht.supabase.co",
];

const jaPedidas = new Set<string>();

function preCarregar(src: string | undefined, sizes: string, quality?: number) {
    if (!src || typeof document === "undefined") return;
    const chave = `${src}|${sizes}|${quality ?? ""}`;
    if (jaPedidas.has(chave)) return;
    try {
        if (!HOSTS_OTIMIZADOS.includes(new URL(src).hostname)) return;
    } catch {
        return;
    }
    jaPedidas.add(chave);
    const { props } = getImageProps({ src, alt: "", fill: true, sizes, ...(quality ? { quality } : {}) });
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    if (props.srcSet) link.setAttribute("imagesrcset", props.srcSet);
    link.setAttribute("imagesizes", props.sizes ?? sizes);
    link.href = props.src;
    document.head.appendChild(link);
}

export function preCarregarFotoProduto(src?: string) {
    preCarregar(src, SIZES_FOTO_PRODUTO, QUALIDADE_FOTO_PRODUTO);
}

// 17/12 (2): além da foto grande, as miniaturas da galeria e as fotos das
// bolinhas de cor — senão elas apareciam um instante como quadros cinza.
// A foto grande vai primeiro (entra primeiro na fila do navegador).
export function preCarregarPaginaProduto(opts: {
    galeria: string[];
    temVideo: boolean;
    fotosDasCores: string[];
}) {
    preCarregarFotoProduto(opts.galeria[0]);
    const sizes = sizesMiniatura(opts.galeria.length + (opts.temVideo ? 1 : 0));
    if (opts.galeria.length > 1 || opts.temVideo) {
        for (const src of opts.galeria) preCarregar(src, sizes);
    }
    for (const src of opts.fotosDasCores) preCarregar(src, SIZES_BOLINHA);
}
