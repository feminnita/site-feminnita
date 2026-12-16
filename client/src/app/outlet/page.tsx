import type { Metadata } from "next";
import { MarkerListing } from "../../components/catalog/MarkerListing";

// 16/12: sem isto a pagina herdava o canonical e o title da home e dizia ao
// Google que era copia da pagina inicial.
export const metadata: Metadata = {
  title: "Outlet",
  description:
    "Outlet Armmís: pijamas e moda íntima com preço de saída, direto da fábrica. Compre a partir de 1 peça; acima de R$ 199, preço de atacado.",
  alternates: { canonical: "/outlet" },
};

export default function OutletPage() {
  return <MarkerListing flag="is_outlet" title="Outlet" />;
}
