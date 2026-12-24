import type { Metadata } from "next";
import { MarkerListing } from "../../components/catalog/MarkerListing";
import { fetchProductsServer } from "../../services/productsService";
import { getCategoryBanner } from "../../services/bannersService";

// 24/12: como o Outlet, a pagina sai do servidor ja com os produtos (refeita a
// cada 60 s). Antes o Google recebia a pagina sem nenhuma peca.
export const revalidate = 60;

// 16/12: sem isto a pagina herdava o canonical e o title da home e dizia ao
// Google que era copia da pagina inicial.
export const metadata: Metadata = {
  title: "Lançamentos",
  description:
    "Lançamentos Armmís: as novidades em pijamas e moda íntima, direto da fábrica. Compre a partir de 1 peça; a partir de R$ 199, preço de atacado.",
  alternates: { canonical: "/lancamentos" },
};

export default async function LancamentosPage() {
  const [products, banner] = await Promise.all([
    fetchProductsServer({ flag: "is_new" }),
    getCategoryBanner("lancamentos", 60),
  ]);
  return (
    <MarkerListing
      flag="is_new"
      title="Lançamentos"
      inicial={products ? { products, banner } : null}
    />
  );
}
