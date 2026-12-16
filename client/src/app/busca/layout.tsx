import { CatalogoDaPagina } from "../../components/catalog/CatalogoDaPagina";
import { fetchProductsServer } from "../../services/productsService";

// 16/12: a busca filtra o catalogo inteiro no navegador e so pedia ele a API
// depois que a pagina abria — 1 a 4 s de esqueleto. O servidor manda o catalogo
// junto com a pagina (refeito a cada 60 s).
export const revalidate = 60;

export default async function BuscaLayout({ children }: { children: React.ReactNode }) {
    const catalogo = await fetchProductsServer();
    return (
        <>
            <CatalogoDaPagina catalogo={catalogo} />
            {children}
        </>
    );
}
