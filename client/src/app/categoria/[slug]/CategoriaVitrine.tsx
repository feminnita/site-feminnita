"use client";

import { Header } from "../../../components/layout/Header";
import { ProductCard } from "../../../components/product/ProductCard";
import { PRODUCT_GRID } from "../../../components/product/productGrid";
import { CategoryBanner } from "../../../components/category/CategoryBanner";
import { fetchProducts } from "../../../services/productsService";
import { fetchCategories } from "../../../services/categoriesService";
import { getCategoryBanner } from "../../../services/bannersService";
import { collectDescendantGrandchildrenIds } from "../../../utils/categories";
import { abrePorCor, abrirCoresEmCards } from "../../../utils/vitrine";
import type { CardDeVitrine } from "../../../utils/vitrine";
import type { CategoryRow } from "../../../types/categories/categories";
import type { CategoryBanner as CategoryBannerType } from "../../../types/banners/banners";
import type { StoreProduct } from "../../../types/product/products";
import { useEffect, useState } from "react";
import { FilterBar } from "../../../components/catalog/FilterBar";
import { ProductGridSelecton } from "../../../components/product/ProductCardSelecton";
import { useFiltrosDaVitrine } from "../../../hooks/product/useFiltrosDaVitrine";
import { RegraAtacado } from "@/src/components/product/RegraAtacado";

export type VitrineDaCategoria = {
    category: CategoryRow | null;
    products: StoreProduct[];
    todasCategorias: CategoryRow[];
    banner: CategoryBannerType | null;
};

// 16/12: `inicial` e o que o servidor ja buscou (page.tsx, cache de 60 s): a
// pagina chega com os produtos no HTML, sem esqueleto. Sem ele (API fora no
// servidor), busca aqui no navegador como antes.
export function CategoriaVitrine({
    slug,
    inicial,
}: {
    slug: string;
    inicial: VitrineDaCategoria | null;
}) {
    const [category, setCategory] = useState<CategoryRow | null>(inicial?.category ?? null);
    const [products, setProducts] = useState<StoreProduct[]>(inicial?.products ?? []);
    // Guardadas para agrupar a pagina por SETOR (as filhas da categoria aberta).
    const [todasCategorias, setTodasCategorias] = useState<CategoryRow[]>(
        inicial?.todasCategorias ?? [],
    );
    const [banner, setBanner] = useState<CategoryBannerType | null>(inicial?.banner ?? null);
    const [loading, setLoading] = useState(!inicial);
    const filtros = useFiltrosDaVitrine(products);
    // Daqui para baixo a pagina mostra so o que passou no filtro de tamanho,
    // preco e ordem. Sem filtro ligado e a mesma lista, na mesma ordem.
    const visiveis = filtros.filtrados;

    useEffect(() => {
        if (!slug || inicial) return;

        async function load() {
            setLoading(true);

            const [allCats, catBanner] = await Promise.all([
                fetchCategories(),
                getCategoryBanner(slug),
            ]);
            setBanner(catBanner);
            setTodasCategorias(allCats);
            const cat = allCats.find((c) => c.slug === slug) ?? null;
            setCategory(cat);

            if (cat) {
                const netoIds = new Set(
                    collectDescendantGrandchildrenIds(allCats, cat.id),
                );

                const all = await fetchProducts();
                setProducts(
                    all.filter((p) => p.category_id && netoIds.has(p.category_id)),
                );
            }

            setLoading(false);
        }

        load();
    }, [slug, inicial]);

    // 16/12: carregando mostra o esqueleto da grade, como /produtos. Antes era
    // a tela inteira so com uma rodinha.
    if (loading) {
        return (
            <div className="min-h-screen bg-white">
                <Header />
                <div className="container mx-auto px-4 py-8">
                    <div className="mb-8 h-10 w-48 animate-pulse rounded bg-gray-100" />
                    <ProductGridSelecton count={6} />
                </div>
            </div>
        );
    }

    if (!category) {
        return (
            <div className="min-h-screen">
                <Header />
                <div className="container mx-auto px-4 py-16 text-center">
                    <h1 className="mb-4 text-2xl">Categoria não encontrada</h1>
                    <a href="/" className="text-blue-600 underline">
                        Voltar para home
                    </a>
                </div>
            </div>
        );
    }

    // Abas escolhidas pela Chris abrem cada cor fotografada como um card. Vale
    // para a aba aberta E para cada secao dentro dela: a secao Robe dentro de
    // Feminino mostra as 5 estampas, igual a aba Robe aberta sozinha.
    const porCor = abrePorCor(category, todasCategorias);

    // Agrupa os produtos pelo SETOR a que pertencem — a filha da categoria
    // aberta que contem o produto (direto ou mais abaixo). Produto ligado na
    // propria categoria cai em "Outros", no fim: e melhor aparecer numa secao
    // generica do que sumir da pagina.
    const setores = (() => {
        if (!category) return [];
        const filhas = todasCategorias.filter((c) => c.parentId === category.id);
        if (!filhas.length) return [];

        const usados = new Set<string>();
        const lista = filhas
            .map((filha) => {
                const dentro = new Set(
                    collectDescendantGrandchildrenIds(todasCategorias, filha.id),
                );
                const itens = visiveis.filter(
                    (p) => p.category_id && dentro.has(p.category_id),
                );
                itens.forEach((p) => usados.add(p.id));
                // A secao Robe dentro de Feminino tem que se comportar como a
                // aba Robe aberta sozinha. Sem isso a cliente via 5 estampas
                // num lugar e 1 no outro, para a mesma mercadoria.
                return {
                    id: filha.id,
                    nome: filha.name,
                    itens,
                    aberta: abrePorCor(filha, todasCategorias),
                };
            })
            .filter((s) => s.itens.length > 0);

        const sobraram = visiveis.filter((p) => !usados.has(p.id));
        if (sobraram.length) {
            lista.push({
                id: "__outros",
                nome: "Outros",
                itens: sobraram,
                aberta: porCor,
            });
        }
        return lista;
    })();

    const montarCards = (
        lista: StoreProduct[],
        aberta = porCor,
    ): CardDeVitrine[] =>
        aberta
            ? abrirCoresEmCards(lista)
            : lista.map((p) => ({ chave: p.id, produto: p }));

    return (
        <div className="min-h-screen bg-white">
            <Header />

            {banner && <CategoryBanner banner={banner} />}

            <div className="container mx-auto px-4 py-8">
                <h1 className="mb-2 text-4xl font-light">{category.name}</h1>
                {category.description && (
                    <p className="mb-2 text-sm text-gray-500">{category.description}</p>
                )}
                <RegraAtacado />
                {products.length > 0 && <FilterBar {...filtros.barra} />}

                {visiveis.length > 0 ? (
                    setores.length > 1 ? (
                        // Uma secao por SETOR (as filhas da categoria aberta).
                        // Em Feminino sao 40+ produtos misturados: pijama curto,
                        // longo, plus size, blusa. Numa grade so, a cliente rola
                        // sem achar o que quer — separado, ela vai direto.
                        setores.map((setor) => (
                            <section key={setor.id} className="mb-14">
                                <div className="mb-6 flex items-baseline justify-between gap-4 border-b pb-2">
                                    <h2 className="text-2xl font-light">{setor.nome}</h2>
                                    <span className="shrink-0 text-sm text-gray-400">
                                        {setor.itens.length}{" "}
                                        {setor.itens.length === 1 ? "produto" : "produtos"}
                                    </span>
                                </div>
                                <div className={PRODUCT_GRID}>
                                    {montarCards(setor.itens, setor.aberta).map((card) => (
                                        <ProductCard
                                            key={card.chave}
                                            product={card.produto}
                                            corInicial={card.cor}
                                            corDoLink={card.cor}
                                        />
                                    ))}
                                </div>
                            </section>
                        ))
                    ) : (
                        <div className={PRODUCT_GRID}>
                            {montarCards(visiveis).map((card) => (
                                <ProductCard
                                    key={card.chave}
                                    product={card.produto}
                                    corInicial={card.cor}
                                    corDoLink={card.cor}
                                />
                            ))}
                        </div>
                    )
                ) : products.length > 0 ? (
                    <div className="py-16 text-center text-gray-400">
                        <p className="text-xl">Nenhum produto com esses filtros</p>
                        <button
                            onClick={filtros.clearAll}
                            className="mt-4 rounded-xl bg-[#000000] px-6 py-2.5 text-sm text-white transition-colors hover:bg-[#262626]"
                        >
                            Limpar filtros
                        </button>
                    </div>
                ) : (
                    <div className="py-16 text-center text-gray-400">
                        <p className="text-xl">Nenhum produto disponível no momento</p>
                        <p className="mt-2 text-sm">Volte em breve.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
