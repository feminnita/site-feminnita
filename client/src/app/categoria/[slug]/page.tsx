import { notFound } from "next/navigation";
import { apiGet } from "../../../services/api";
import { fetchProductsServer } from "../../../services/productsService";
import { getCategoryBanner } from "../../../services/bannersService";
import { collectDescendantGrandchildrenIds } from "../../../utils/categories";
import type { CategoryRow } from "../../../types/categories/categories";
import { CategoriaVitrine, type VitrineDaCategoria } from "./CategoriaVitrine";

// 16/12: a categoria era montada so no navegador: a pagina abria, pedia
// categorias e banner, esperava, e so DEPOIS pedia o catalogo (1 a 4 s na API).
// No celular, quem chegava pelo anuncio via esqueleto cinza por varios segundos.
// Agora o servidor busca tudo junto e entrega a pagina pronta; o HTML de cada
// categoria fica guardado e e refeito a cada 60 s (mesmo prazo da pagina do
// produto). Estoque e preco do pedido continuam conferidos ao vivo no produto,
// no carrinho e no backend.
export const revalidate = 60;

// Nenhuma categoria montada na hora do build: cada uma e montada na 1a visita e
// guardada (sem isto a rota seria refeita a cada visita).
export async function generateStaticParams() {
    return [];
}

function decodificar(slug: string): string {
    try {
        return decodeURIComponent(slug);
    } catch {
        return slug;
    }
}

export default async function CategoryPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const slug = decodificar((await params).slug);

    const [allCats, banner, all] = await Promise.all([
        apiGet<CategoryRow[]>("/api/store/categories", 60),
        getCategoryBanner(slug, 60),
        fetchProductsServer(),
    ]);

    // API fora no servidor: a pagina segue o jeito antigo (busca no navegador)
    // em vez de guardar "categoria nao encontrada" ou vitrine vazia no cache.
    let inicial: VitrineDaCategoria | null = null;
    if (allCats && all) {
        const category = allCats.find((c) => c.slug === slug) ?? null;
        // Categoria que nao existe: 404 de verdade (antes era 200, soft 404).
        if (allCats.length > 0 && !category) notFound();
        const netoIds = new Set(
            category ? collectDescendantGrandchildrenIds(allCats, category.id) : [],
        );
        inicial = {
            category,
            banner,
            todasCategorias: allCats,
            products: all.filter((p) => p.category_id && netoIds.has(p.category_id)),
        };
    }

    // key: ao trocar de categoria pelo menu, a vitrine recomeca com os dados novos.
    return <CategoriaVitrine key={slug} slug={slug} inicial={inicial} />;
}
