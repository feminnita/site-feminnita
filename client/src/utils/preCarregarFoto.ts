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

const jaPedidas = new Set<string>();

export function preCarregarFotoProduto(src?: string) {
    if (!src || jaPedidas.has(src) || typeof document === "undefined") return;
    jaPedidas.add(src);
    const { props } = getImageProps({
        src,
        alt: "",
        fill: true,
        sizes: SIZES_FOTO_PRODUTO,
        quality: QUALIDADE_FOTO_PRODUTO,
    });
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    if (props.srcSet) link.setAttribute("imagesrcset", props.srcSet);
    link.setAttribute("imagesizes", props.sizes ?? SIZES_FOTO_PRODUTO);
    link.href = props.src;
    document.head.appendChild(link);
}
