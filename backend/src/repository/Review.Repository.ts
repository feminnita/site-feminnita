import { sql } from 'drizzle-orm';
import { db } from '../config/db';

// 16/12 (Chris): avaliações REAIS da Shopee e do TikTok (tabela product_reviews).
// O texto é o que a cliente escreveu; o nome é o que o marketplace mostra.
export type ReviewRow = {
    author: string;
    rating: number;
    comment: string;
    review_date: string | null;
    channel: string;
    photo_url: string | null;
    product_code: string;
};

const linhas = (r: unknown): ReviewRow[] => ((r as { rows?: ReviewRow[] }).rows ?? []) as ReviewRow[];

export async function findByProductCode(code: string, limite = 10): Promise<ReviewRow[]> {
    if (!code) return [];
    return linhas(await db.execute(sql`
        select author, rating, comment, to_char(review_date, 'YYYY-MM-DD') as review_date,
               channel, photo_url, product_code
        from product_reviews
        where active and product_code = ${code}
        order by rating desc, (photo_url is not null) desc, review_date desc nulls last
        limit ${limite}
    `));
}

export async function findFeatured(limite = 9): Promise<ReviewRow[]> {
    return linhas(await db.execute(sql`
        select r.author, r.rating, r.comment, to_char(r.review_date, 'YYYY-MM-DD') as review_date,
               r.channel, r.photo_url, r.product_code
        from product_reviews r
        where r.active and r.featured
        order by r.review_date desc nulls last
        limit ${limite}
    `));
}
