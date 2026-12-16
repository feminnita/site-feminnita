import * as ProductRepository from '../repository/Product.Repository';
import * as SiteSettingsRepository from '../repository/SiteSettings.Repository';
import * as ReviewRepository from '../repository/Review.Repository';
import { PIX_DISCOUNT_RATE, resolveUnitPriceCents, toCents } from '../domain/Order.Domain';
import { sortSizes } from '../utils/sizes';
import { resolveSizeChart, type SizeChartsSetting } from './SizeChart.Service';
import type { StoreProduct } from './types';

type ProductRow = Awaited<ReturnType<typeof ProductRepository.findActiveProducts>>[number];

// Trava de segurança (rede da Chris): um produto cujo PREÇO DE VENDA EFETIVO ≤ 0
// NUNCA pode ser servido como visível/comprável na vitrine — não importa a origem
// do dado (inclusive o que entra pelo sync do Bling, que não passa por cadastro aqui).
// É filtro de LEITURA (serializer): não altera nada no banco, só deixa de expor o
// produto quebrado. O preço efetivo é o MESMO que o checkout cobra (resolveUnitPriceCents):
// salePrice quando válido (>0 e < base), senão basePrice. ≤ 0 => produto indisponível.
function hasValidSalePrice(product: { basePrice: string; salePrice: string | null; saleStart?: Date | string | null; saleEnd?: Date | string | null }): boolean {
    return resolveUnitPriceCents(product) > 0;
}

// Promo ATIVA agora = o preço efetivo cobrado é menor que o base, ou seja, salePrice
// é válido E está dentro da janela (resolveUnitPriceCents já aplica a janela). Base
// do filtro de Outlet: só entra na vitrine de Outlet quem tem promo válida no momento.
function isPromoActive(product: { basePrice: string; salePrice: string | null; saleStart?: Date | string | null; saleEnd?: Date | string | null }): boolean {
    return resolveUnitPriceCents(product) < toCents(product.basePrice);
}
type VariantRow = Awaited<ReturnType<typeof ProductRepository.findSkuVariantsByProductIds>>[number];
type ColorImageRow = Awaited<ReturnType<typeof ProductRepository.findColorImagesByProductIds>>[number];

function mapProduct(row: ProductRow, variants: VariantRow[], colorImageRows: ColorImageRow[], retailById: Map<string, string | null>): StoreProduct {
    const p = row.product;
    const pvs = variants.filter((v) => v.productId === p.id);
    const colors = [...new Set(pvs.map((v) => v.color).filter(Boolean))] as string[];
    const sizes = sortSizes([...new Set(pvs.map((v) => v.size).filter(Boolean))] as string[]);

    // Estoque do produto = soma do disponível das variações (fonte de verdade).
    // products.stock é campo denormalizado que não é recalculado no cadastro — não usar.
    // Disponivel = saldo - reservado - MARGEM. A margem (minStock, definida por
    // variacao no painel) existe porque o mesmo estoque do Bling atende site,
    // Shopee, Mercado Livre e Amazon: entre duas sincronizacoes uma venda em
    // outro canal derruba o saldo, e a loja venderia o que ja nao existe.
    const stock = pvs.reduce(
        (sum, v) => sum + Math.max(0, (v.stockQty ?? 0) - (v.reservedQty ?? 0) - (v.minStock ?? 0)),
        0,
    );

    // O que a VITRINE pode anunciar: so cor e tamanho que existem de verdade.
    //
    // O card mostrava a lista do CADASTRO — todas as cores e todos os tamanhos.
    // No 61000 isso virou promessa falsa: o card anunciava 4 estampas e
    // P·M·G·GG, a cliente clicava e encontrava 2 estampas e P·M·G, porque
    // Preto e Satin estao zerados e o Bege nao tem GG.
    //
    // Nao filtro `colors`/`sizes` acima de proposito: a pagina do produto e a
    // tabela de medidas dependem da lista completa. Aqui vai um par novo, que
    // so a vitrine consome.
    const disponivel = (v: VariantRow) =>
        Math.max(0, (v.stockQty ?? 0) - (v.reservedQty ?? 0) - (v.minStock ?? 0)) > 0;
    const comEstoque = pvs.filter(disponivel);
    const availableColors = [...new Set(comEstoque.map((v) => v.color).filter(Boolean))] as string[];
    const availableSizes = sortSizes(
        [...new Set(comEstoque.map((v) => v.size).filter(Boolean))] as string[],
    );

    const colorImages: Record<string, string[]> = {};
    for (const imageRow of colorImageRows.filter((c) => c.productId === p.id)) {
        if (imageRow.color) colorImages[imageRow.color] = Array.isArray(imageRow.images) ? imageRow.images : [];
    }

    const price = Number(p.basePrice) || 0;
    const pixPrice = p.pixPrice ? Number(p.pixPrice) : +(price * (1 - PIX_DISCOUNT_RATE)).toFixed(2);
    const installments = price >= 50 ? 3 : 1;

    return {
        id: p.id, code: p.code ?? '', name: p.name, slug: p.slug, description: p.description ?? '',
        price, pixPrice, salePrice: p.salePrice ? Number(p.salePrice) : null,
        saleStart: p.saleStart ? new Date(p.saleStart).toISOString() : null,
        saleEnd: p.saleEnd ? new Date(p.saleEnd).toISOString() : null,
        retailPrice: Number(retailById.get(p.id)) > 0 ? Number(retailById.get(p.id)) : null,
        promo: p.promoProgAplicada
            ? { selo: (p.promoProgSelo || '').trim() || 'Oferta especial', fim: p.promoProgFim ? new Date(p.promoProgFim).toISOString() : null }
            : null,
        reposicao: p.reposicaoAte && new Date(p.reposicaoAte).getTime() > Date.now()
            ? { ate: new Date(p.reposicaoAte).toISOString(), cores: Array.isArray(p.reposicaoCores) ? p.reposicaoCores : [] }
            : null,
        installments, installmentPrice: +(price / installments).toFixed(2),
        images: Array.isArray(p.images) ? p.images : [],
        colorImages, videoUrl: p.videoUrl ?? null,
        colors, sizes,
        availableColors, availableSizes,
        category: row.categoryName ?? '', category_id: p.categoryId ?? null,
        featured: p.featured ?? false, isNew: p.isNew ?? false, isBestseller: p.isBestseller ?? false,
        isOutlet: p.isOutlet ?? false,
        active: p.active ?? true, stock, view_count: p.viewCount ?? 0,
        // Avaliações: infra de reviews ainda não existe (fonte é decisão pendente da
        // dona). Retornamos vazio por enquanto — o display no site some quando vazio.
        reviews: [],
        // SEO por produto: a dona pode deixar em branco no cadastro. O fallback (nome
        // e descrição) é resolvido no front (generateMetadata) — aqui só expomos o dado.
        metaTitle: p.metaTitle ?? null,
        metaDescription: p.metaDescription ?? null,
    };
}

export async function listProducts(options: { featured?: boolean; categorySlug?: string; flag?: 'is_new' | 'is_bestseller' | 'is_outlet'; limit?: number; q?: string }) {
    const rows = (await ProductRepository.findActiveProducts(options))
        .filter((r) => hasValidSalePrice(r.product))
        // Outlet: além do marcador is_outlet (já filtrado no repositório), exige promo
        // VÁLIDA na janela agora. Produto marcado Outlet sem promo ativa não entra na
        // vitrine de Outlet — mas segue normalmente nas outras (preço cheio).
        .filter((r) => options.flag !== 'is_outlet' || isPromoActive(r.product));
    if (rows.length === 0) return [];

    const ids = rows.map((r) => r.product.id);
    const [variants, colorImageRows, retailById] = await Promise.all([
        ProductRepository.findSkuVariantsByProductIds(ids),
        ProductRepository.findColorImagesByProductIds(ids),
        ProductRepository.findRetailPrices(ids),
    ]);

    // Regra de vitrine (refinada pela dona): o que some é a VARIAÇÃO, não o produto.
    // Um produto só sai da grade quando TEM variações E TODAS estão zeradas (não
    // sobra nada pra comprar). Produto SEM nenhuma variação cadastrada (em recadastro)
    // NÃO é esgotado — permanece visível. Regra: manter se (nenhuma variante) OU
    // (algum disponível > 0); esconder só se (tem variantes E todas zeradas).
    // Filtro de LEITURA — não altera o banco; volta sozinho quando entrar estoque.
    const productsWithVariants = new Set(variants.map((v) => v.productId));
    return rows
        .map((row) => mapProduct(row, variants, colorImageRows, retailById))
        .filter((product) => !productsWithVariants.has(product.id) || product.stock > 0);
}

export async function getProduct(idOrSlug: string) {
    const [row] = await ProductRepository.findActiveProductByIdOrSlug(idOrSlug);
    if (!row || !hasValidSalePrice(row.product)) throw new Error('PRODUCT_NOT_FOUND');

    const [variants, colorImageRows, categorySlugs, sizeChartsSetting, retailById] = await Promise.all([
        ProductRepository.findSkuVariantsByProductIds([row.product.id]),
        ProductRepository.findColorImagesByProductIds([row.product.id]),
        ProductRepository.findCategorySlugsByProductId(row.product.id),
        SiteSettingsRepository.findByKey('size_charts'),
        ProductRepository.findRetailPrices([row.product.id]),
    ]);

    const mapped = mapProduct(row, variants, colorImageRows, retailById);

    // Categorias do produto: ligação M:N (mesma fonte da vitrine) + a categoria
    // legada do próprio produto, para máxima consistência na herança.
    const allSlugs = [...categorySlugs, ...(row.categorySlug ? [row.categorySlug] : [])];
    const sizeChart = resolveSizeChart({
        productChart: row.product.sizeChart,
        charts: (sizeChartsSetting?.value as SizeChartsSetting) ?? {},
        categorySlugs: allSlugs,
        sizes: mapped.sizes,
    });

    // 16/12 (Chris): avaliações reais daquele modelo (Shopee/TikTok). Sem nenhuma,
    // segue vazio e o bloco some na página — nada de estrela sem avaliação.
    const reviews = mapped.code ? (await ReviewRepository.findByProductCode(mapped.code).catch(() => [])).map(toReview) : [];

    return { ...mapped, sizeChart, reviews };
}

function toReview(r: ReviewRepository.ReviewRow) {
    return {
        author: r.author,
        date: r.review_date ?? '',
        rating: Number(r.rating),
        comment: r.comment,
        channel: r.channel,
        photo: r.photo_url,
    };
}

// Depoimentos da home: só os marcados como destaque (featured) na tabela.
export async function featuredReviews() {
    const rows = await ReviewRepository.findFeatured().catch(() => []);
    return rows.map((r) => ({ ...toReview(r), productCode: r.product_code }));
}

export async function getProductStock(idOrSlug: string) {
    const [row] = await ProductRepository.findActiveProductByIdOrSlug(idOrSlug);
    if (!row || !hasValidSalePrice(row.product)) throw new Error('PRODUCT_NOT_FOUND');

    const skus = await ProductRepository.findSkuStockByProductId(row.product.id);

    return skus.map((sku) => {
        // Mesma margem do calculo do produto: o que a loja mostra como
        // disponivel ja desconta o minimo guardado para os outros canais.
        const availableQty = Math.max(
            0,
            (sku.stockQty ?? 0) - (sku.reservedQty ?? 0) - (sku.minStock ?? 0),
        );
        const stockStatus =
            availableQty === 0 ? 'out_of_stock'
                : availableQty <= 3 ? 'low_stock'
                    : 'in_stock';

        return {
            size: sku.size,
            color: sku.color,
            availableQty,
            stockStatus
        };
    });
}

export async function registerView(idOrSlug: string) {
    const [row] = await ProductRepository.findActiveProductByIdOrSlug(idOrSlug);
    if (!row || !hasValidSalePrice(row.product)) throw new Error('PRODUCT_NOT_FOUND');

    await ProductRepository.incrementViewCount(row.product.id);
}