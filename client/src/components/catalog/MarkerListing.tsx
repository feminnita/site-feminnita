"use client";

import { Header } from "../layout/Header";
import { ProductCard } from "../product/ProductCard";
import { PRODUCT_GRID } from "../product/productGrid";
import { fetchProducts } from "../../services/productsService";
import { getCategoryBanner } from "../../services/bannersService";
import { CategoryBanner } from "../category/CategoryBanner";
import type { CategoryBanner as CategoryBannerType } from "../../types/banners/banners";
import type { StoreProduct } from "../../types/product/products";
import { useEffect, useState } from "react";
import { FilterBar } from "./FilterBar";
import { ProductGridSelecton } from "../product/ProductCardSelecton";
import { useFiltrosDaVitrine } from "../../hooks/product/useFiltrosDaVitrine";
import { RegraAtacado } from "@/src/components/product/RegraAtacado";

// Página de listagem por MARCADOR (flag). Mesma casca da listagem de categoria,
// mas a fonte é a flag do produto (is_new / is_bestseller / is_outlet) em vez da
// ligação de categoria — as categorias homônimas foram desativadas.
// Estas paginas nao sao categoria, mas ganham banner pelo MESMO cadastro das
// categorias — o painel ja tem ali o campo de imagem desktop E mobile, com
// titulo e chamada. Criar um cadastro separado so para elas seria mais um lugar
// para a Chris procurar, e mais um para esquecer de atualizar.
const BANNER_DA_PAGINA: Record<string, string> = {
  is_outlet: "outlet",
  is_new: "lancamentos",
  is_bestseller: "mais-vendidos",
};

export function MarkerListing({
  flag,
  title,
}: {
  flag: "is_new" | "is_bestseller" | "is_outlet";
  title: string;
}) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [banner, setBanner] = useState<CategoryBannerType | null>(null);
  const [loading, setLoading] = useState(true);
  const filtros = useFiltrosDaVitrine(products);

  useEffect(() => {
    let vivo = true;
    getCategoryBanner(BANNER_DA_PAGINA[flag])
      .then((b) => vivo && setBanner(b))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [flag]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchProducts({ flag })
      .then((rows) => {
        if (alive) setProducts(rows);
      })
      .catch(() => {
        if (alive) setProducts([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [flag]);

  return (
    <div className="min-h-screen bg-white">
      <Header />

      {banner && <CategoryBanner banner={banner} />}

      <div className="container mx-auto px-4 py-8">
        <h1 className="mb-2 text-4xl font-light">{title}</h1>
        <RegraAtacado />

        {/* 16/12: carregando mostra o esqueleto com o título, como /produtos.
            Antes era a tela inteira só com uma rodinha. */}
        {loading ? (
          <ProductGridSelecton count={6} />
        ) : products.length > 0 ? (
          <>
            <FilterBar {...filtros.barra} />
            {filtros.filtrados.length > 0 ? (
              <div className={PRODUCT_GRID}>
                {filtros.filtrados.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center text-gray-400">
                <p className="text-xl">Nenhum produto com esses filtros</p>
                <button
                  onClick={filtros.clearAll}
                  className="mt-4 rounded-xl bg-[#000000] px-6 py-2.5 text-sm text-white transition-colors hover:bg-[#262626]"
                >
                  Limpar filtros
                </button>
              </div>
            )}
          </>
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
