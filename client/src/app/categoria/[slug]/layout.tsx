import type { Metadata } from "next";
import { fetchCategories } from "../../../services/categoriesService";
import { fetchProductsServer } from "../../../services/productsService";
import { categoriasComProduto } from "../../../utils/categories";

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
    let vazia = false;
    try {
        const cats = await fetchCategories(60);
        const slugLido = decodeURIComponent(slug);
        const cat = cats.find((c) => c.slug === slug || c.slug === slugLido);
        nome = cat?.name ?? null;
        // Categoria sem nenhum produto: a pagina abre para a cliente, mas pede ao
        // Google para nao indexar. Volta sozinha quando entrar produto.
        const produtos = await fetchProductsServer();
        vazia = !!cat && !!produtos?.length && !categoriasComProduto(cats, produtos).has(cat.id);
    } catch {
        // API fora: fica sem title proprio, mas o canonical certo vai mesmo assim.
    }

    return {
        ...(nome ? { title: nome } : {}),
        ...(vazia ? { robots: { index: false, follow: true } } : {}),
        alternates: { canonical },
    };
}

export default function CategoriaLayout({ children }: { children: React.ReactNode }) {
    return children;
}
