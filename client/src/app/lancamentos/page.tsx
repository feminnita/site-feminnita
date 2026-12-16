import type { Metadata } from "next";
import { MarkerListing } from "../../components/catalog/MarkerListing";

// 16/12: sem isto a pagina herdava o canonical e o title da home e dizia ao
// Google que era copia da pagina inicial.
export const metadata: Metadata = {
  title: "Lançamentos",
  description:
    "Lançamentos Armmís: as novidades em pijamas e moda íntima, direto da fábrica. Compre a partir de 1 peça; a partir de R$ 199, preço de atacado.",
  alternates: { canonical: "/lancamentos" },
};

export default function LancamentosPage() {
  return <MarkerListing flag="is_new" title="Lançamentos" />;
}
