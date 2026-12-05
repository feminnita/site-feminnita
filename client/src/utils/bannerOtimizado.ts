import { getImageProps } from "next/image";

// Mesmos hosts liberados em next.config.ts (images.remotePatterns). Foto de outro
// endereço segue crua: o otimizador recusaria e a imagem quebraria.
const HOSTS_OTIMIZADOS = [
    "pub-3c261fc069aa46e795f1276f1f25ed51.r2.dev",
    "res.cloudinary.com",
    "ctvitzzddrumphhhreht.supabase.co",
];

// Banners da home iam como o PNG original do R2 (2 a 2,7 MB cada; 14 MB na home
// do celular em 05/12). Isto devolve src/srcSet/sizes do otimizador do Next
// (AVIF/WebP na largura da tela) para usar no MESMO <picture>/<img> de hoje —
// sem mudar layout, corte ou ordem das imagens.
export function bannerOtimizado(
    src: string,
    sizes: string,
): { src: string; srcSet?: string; sizes?: string } {
    try {
        const u = new URL(src);
        if (u.protocol !== "https:" || !HOSTS_OTIMIZADOS.includes(u.hostname)) {
            return { src };
        }
    } catch {
        return { src };
    }
    const { props } = getImageProps({ src, alt: "", fill: true, sizes, quality: 90 });
    return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
}
