import type { Metadata } from "next";
import { MarkerListing } from "../../components/catalog/MarkerListing";

// 16/12: sem isto a pagina herdava o canonical e o title da home e dizia ao
// Google que era copia da pagina inicial.
export const metadata: Metadata = {
  title: "Mais Vendidos",
  description:
    "Os mais vendidos da Armmís: pijamas e moda íntima direto da fábrica. Compre a partir de 1 peça; a partir de R$ 199, preço de atacado.",
  alternates: { canonical: "/mais-vendidos" },
};

export default function MaisVendidosPage() {
  return <MarkerListing flag="is_bestseller" title="Mais Vendidos" />;
}
