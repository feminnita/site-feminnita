import type { Metadata } from "next";
import { fetchCategories } from "../../../services/categoriesService";

// A pagina da categoria e "use client" e nao pode exportar metadata; por isso
// o title e o canonical dela moram aqui, no layout do segmento.
//
// 16/12: sem isto, toda categoria herdava o canonical da home ("/") e o title
// da home — dizia ao Google "eu sou copia da pagina inicial", e o Google deixava
// de mostrar "Plus Size", "Blusas", "Camisola" como paginas proprias.
export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const canonical = `/categoria/${slug}`;

    let nome: string | null = null;
    try {
        const cats = await fetchCategories(60);
        const slugLido = decodeURIComponent(slug);
        nome = cats.find((c) => c.slug === slug || c.slug === slugLido)?.name ?? null;
    } catch {
        // API fora: fica sem title proprio, mas o canonical certo vai mesmo assim.
    }

    return {
        ...(nome ? { title: nome } : {}),
        alternates: { canonical },
    };
}

export default function CategoriaLayout({ children }: { children: React.ReactNode }) {
    return children;
}
