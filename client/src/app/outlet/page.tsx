import type { Metadata } from "next";
import { MarkerListing } from "../../components/catalog/MarkerListing";
import { fetchProductsServer } from "../../services/productsService";
import { getCategoryBanner } from "../../services/bannersService";

// 16/12: a pagina sai do servidor ja com os produtos (refeita a cada 60 s). Antes
// abria vazia e so entao pedia a API — segundos de esqueleto cinza no celular.
export const revalidate = 60;

// 16/12: sem isto a pagina herdava o canonical e o title da home e dizia ao
// Google que era copia da pagina inicial.
export const metadata: Metadata = {
  title: "Outlet",
  description:
    "Outlet Armmís: pijamas e moda íntima com preço de saída, direto da fábrica. Compre a partir de 1 peça; a partir de R$ 199, preço de atacado.",
  alternates: { canonical: "/outlet" },
};

export default async function OutletPage() {
  const [products, banner] = await Promise.all([
    fetchProductsServer({ flag: "is_outlet" }),
    getCategoryBanner("outlet", 60),
  ]);
  return (
    <MarkerListing
      flag="is_outlet"
      title="Outlet"
      inicial={products ? { products, banner } : null}
    />
  );
}
