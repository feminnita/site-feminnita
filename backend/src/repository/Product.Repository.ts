import { and, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../config/db';
import { products, categories, productsSkus, productsColors, productColorImages } from '../db/schema';

export function findActiveProducts(options: { featured?: boolean; categorySlug?: string; flag?: 'is_new' | 'is_bestseller' | 'is_outlet'; limit?: number; q?: string }) {
    const conditions: SQL<unknown>[] = [eq(products.active, true)];
    if (options.featured) conditions.push(eq(products.featured, true));
    // Marcadores (flags) do produto: Lançamento / Mais Vendido / Outlet. Substituem as
    // categorias homônimas (agora desativadas) como fonte das fileiras da home e das
    // páginas /lancamentos, /mais-vendidos, /outlet.
    if (options.flag === 'is_new') conditions.push(eq(products.isNew, true));
    else if (options.flag === 'is_bestseller') conditions.push(eq(products.isBestseller, true));
    else if (options.flag === 'is_outlet') conditions.push(eq(products.isOutlet, true));
    // Categoria via LIGAÇÃO M:N (product_categories): um produto pode estar em várias
    // categorias. O backfill copiou o category_id antigo pra ligação, então filtrar pela
    // ligação retorna tanto os antigos quanto os novos. (Antes: eq(products.categoryId).)
    if (options.categorySlug) {
        conditions.push(sql`EXISTS (
            SELECT 1 FROM product_categories pc
            JOIN categories c ON c.id = pc.category_id
            WHERE pc.product_id = ${products.id} AND c.slug = ${options.categorySlug}
        )`);
    }

    // Busca livre: casa em NOME, SKU (code) e CATEGORIA.
    const term = options.q?.trim();
    if (term) {
        const like = `%${term}%`;
        const search = or(
            ilike(products.name, like),
            ilike(products.code, like),
            ilike(categories.name, like),
        );
        if (search) conditions.push(search);
    }

    let query = db
        .select({ product: products, categoryName: categories.name, categorySlug: categories.slug })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(...conditions))
        .orderBy(desc(products.createdAt))
        .$dynamic();

    if (options.limit) query = query.limit(options.limit);
    return query;
}

export function findActiveProductByIdOrSlug(idOrSlug: string) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    return db
        .select({ product: products, categoryName: categories.name, categorySlug: categories.slug })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(eq(products.active, true), eq(isUuid ? products.id : products.slug, idOrSlug)))
        .limit(1);
}

// `minStock` e a margem de seguranca por variacao. O estoque do Bling alimenta
// site, Shopee, Mercado Livre e Amazon ao mesmo tempo: entre uma sincronizacao e
// outra, uma venda em outro canal derruba o saldo e a loja continuaria oferecendo
// — e cancelamento custa mais caro que venda perdida.
export function findSkuVariantsByProductIds(productIds: string[]) {
    return db
        .select({ productId: productsSkus.productId, size: productsSkus.size, color: productsColors.name, stockQty: productsSkus.stockQty, reservedQty: productsSkus.reservedQty, minStock: productsSkus.minStock })
        .from(productsSkus)
        .leftJoin(productsColors, eq(productsSkus.colorId, productsColors.id))
        // Variacao DESATIVADA no painel nao aparece na loja. A lixeira do painel
        // desativa (em vez de apagar) a variacao que ja teve pedido, e a loja
        // continuava mostrando a cor como "esgotada" na pagina do produto.
        // Caso real 16/11: 10 cores zeradas do 59000.
        .where(and(inArray(productsSkus.productId, productIds), sql`${productsSkus.active} is distinct from false`))
        // 17/12: ordem FIXA (ordem de cadastro). Sem ela o banco devolvia as cores
        // numa ordem na vitrine e noutra na página do produto (97900: vitrine
        // ONÇACINZA primeiro, página MARINHOFOLHAS) — a página abria noutra cor e a
        // foto que o card pré-carrega não era a que a página mostrava.
        .orderBy(productsSkus.createdAt, productsSkus.id);
}

export function findColorImagesByProductIds(productIds: string[]) {
    return db
        .select({ productId: productColorImages.productId, color: productsColors.name, images: productColorImages.images })
        .from(productColorImages)
        .leftJoin(productsColors, eq(productColorImages.colorId, productsColors.id))
        .where(
            and(
                inArray(productColorImages.productId, productIds),
                // SÓ galeria de cor que ainda TEM variação no produto. Sobram linhas
                // de cores que não existem mais na grade (grafia trocada, cor
                // removida): a loja lia essas órfãs e, como a regra da galeria dá
                // preferência à cor com 2+ fotos, a página do produto mostrava foto
                // velha enquanto a vitrine mostrava a capa nova. Caso real: 31700,
                // com "Marinho" (5 fotos de 25/08, órfã) ganhando de "MARINHO"
                // (1 foto de hoje, a que tem variação).
                sql`exists (
                    select 1 from products_skus s
                    where s.product_id = ${productColorImages.productId}
                      and s.color_id = ${productColorImages.colorId}
                )`,
            ),
        );
}

export function findSkuStockByProductId(productId: string) {
    return db
        .select({
            size: productsSkus.size,
            color: productsColors.name,
            stockQty: productsSkus.stockQty,
            reservedQty: productsSkus.reservedQty,
            minStock: productsSkus.minStock,
        })
        .from(productsSkus)
        .leftJoin(productsColors, eq(productsSkus.colorId, productsColors.id))
        .where(eq(productsSkus.productId, productId));
}

// Todos os slugs de categoria do produto via ligação M:N (product_categories) —
// MESMA fonte que o filtro da vitrine usa (findActiveProducts). Serve para resolver
// a herança da tabela de medidas por categoria.
export async function findCategorySlugsByProductId(productId: string): Promise<string[]> {
    const result = await db.execute(sql`
        SELECT c.slug
        FROM product_categories pc
        JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = ${productId}
    `);
    return (result.rows as Array<{ slug: string }>).map((r) => r.slug).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Preco de varejo (coluna products.retail_price)
//
// A coluna NAO esta no schema do drizzle de proposito (mesmo motivo do
// cancel_reason em Order.Repository): o drizzle lista todas as colunas do
// schema em todo select de products; se o codigo subisse antes da migracao,
// a vitrine e o checkout parariam. Lida por SQL direto, sem a coluna o pior
// caso e "nenhum produto tem varejo" — e a loja cobra o atacado como hoje.
// Migracao: backend/scripts/0029_preco_de_varejo.sql
// ---------------------------------------------------------------------------

/** productId -> retail_price (texto numerico, como o drizzle devolve numeric). Nunca lanca. */
export async function findRetailPrices(productIds: string[]): Promise<Map<string, string | null>> {
    const precos = new Map<string, string | null>();
    if (productIds.length === 0) return precos;
    try {
        const ids = sql.join(productIds.map((id) => sql`${id}::uuid`), sql`, `);
        const { rows } = await db.execute(sql`SELECT id, retail_price FROM products WHERE id IN (${ids})`);
        for (const row of rows as Array<{ id: string; retail_price: string | null }>) {
            precos.set(row.id, row.retail_price == null ? null : String(row.retail_price));
        }
    } catch (erro) {
        console.error('Nao consegui ler retail_price (migracao 0029 aplicada?):', erro);
    }
    return precos;
}

export function incrementViewCount(id: string) {
    return db
        .update(products)
        .set({ viewCount: sql`${products.viewCount} + 1` })
        .where(eq(products.id, id));
}