import { sql, type SQL } from 'drizzle-orm';
import { db } from '../config/db';
import * as SiteSettingsRepository from './SiteSettings.Repository';
import {
    CHAVE_CONFIG,
    chaveCor,
    continuaMesmaOnda,
    lerConfig,
    referenciaLancamento,
    type Cliente,
    type Compra,
    type Config,
    type CorMarcada,
    type EnvioReposicao,
    type Lancamento,
} from '../domain/EmailMarketing';

// Tabelas emails_marketing e reposicao_ondas: backend/scripts/0029_emails_de_marketing.sql.
// Ficam FORA do schema drizzle de proposito (como cancel_reason): um
// `drizzle-kit push` nao deve criar nem apagar nada aqui.

const lista = (valores: string[]): SQL => sql.join(valores.map((v) => sql`${v}`), sql`, `);

// Quem pediu para sair nao recebe nada de marketing. Mesma regra do carrinho
// abandonado (AbandonedCart.Repository).
const naoSaiu = (email: SQL) => sql`not exists (
    select 1 from newsletter_subscribers n
    where lower(n.email) = lower(${email}) and n.unsubscribed_at is not null
)`;

// A migracao 0029 ja rodou? (O ensaio roda antes dela.)
export async function tabelasCriadas(): Promise<boolean> {
    const r = await db.execute(sql`
        select to_regclass('public.emails_marketing') is not null
           and to_regclass('public.reposicao_ondas') is not null as "ok"
    `);
    return Boolean((r.rows[0] as { ok: boolean }).ok);
}

export async function config(): Promise<Config> {
    const row = await SiteSettingsRepository.findByKey(CHAVE_CONFIG);
    return lerConfig(row?.value);
}

// Cores com a etiqueta "Chegou reposicao" no ar agora (painel, PR #83).
export async function coresMarcadas(): Promise<CorMarcada[]> {
    const r = await db.execute(sql`
        select p.id as "productId", p.name as "nome", p.slug, rc as "cor",
               coalesce(
                 (select pci.images->>0 from product_color_images pci
                    join products_colors pc on pc.id = pci.color_id
                   where pci.product_id = p.id and lower(pc.name) = lower(rc)
                   limit 1),
                 p.images->>0
               ) as "foto"
        from products p, unnest(p.reposicao_cores) rc
        where p.active and p.reposicao_ate > now()
    `);
    return r.rows as unknown as CorMarcada[];
}

// Onda = uma reposicao daquela cor. Continua a mesma enquanto a etiqueta segue
// no ar (ou some por menos de 3 dias); depois disso, marcar de novo e reposicao
// nova e quem comprou volta a ser avisada.
export async function ondaDaCor(productId: string, cor: string): Promise<string> {
    const chave = chaveCor(cor);
    const r = await db.execute(sql`
        select id, vista_em as "vistaEm" from reposicao_ondas
        where product_id = ${productId} and cor = ${chave}
        order by vista_em desc limit 1
    `);
    const ultima = r.rows[0] as { id: string; vistaEm: Date | string } | undefined;
    if (ultima && continuaMesmaOnda(new Date(ultima.vistaEm), new Date())) {
        await db.execute(sql`update reposicao_ondas set vista_em = now() where id = ${ultima.id}`);
        return ultima.id;
    }
    const nova = await db.execute(sql`
        insert into reposicao_ondas (product_id, cor, cor_nome) values (${productId}, ${chave}, ${cor})
        returning id
    `);
    return (nova.rows[0] as { id: string }).id;
}

// Versao so de leitura, para o ensaio: a onda que esta valendo, ou null se a
// proxima rodada abriria uma nova (ninguem avisado ainda).
export async function ondaAtualSemGravar(productId: string, cor: string): Promise<string | null> {
    const r = await db.execute(sql`
        select id, vista_em as "vistaEm" from reposicao_ondas
        where product_id = ${productId} and cor = ${chaveCor(cor)}
        order by vista_em desc limit 1
    `);
    const ultima = r.rows[0] as { id: string; vistaEm: Date | string } | undefined;
    return ultima && continuaMesmaOnda(new Date(ultima.vistaEm), new Date()) ? ultima.id : null;
}

// Itens de pedido PAGO destes produtos, com a cor da variacao comprada.
export async function comprasDosProdutos(productIds: string[]): Promise<Compra[]> {
    if (!productIds.length) return [];
    const r = await db.execute(sql`
        select distinct o.customer_id as "customerId", cu.name as "nome", cu.email,
               oi.product_id as "productId", pc.name as "corDoSku", oi.color as "corDoItem"
        from order_items oi
        join orders o on o.id = oi.order_id
        join customers cu on cu.id = o.customer_id
        left join products_skus s on s.id = oi.sku_id
        left join products_colors pc on pc.id = s.color_id
        where o.payment_status in ('paid', 'refunded')
          and oi.product_id in (${lista(productIds)})
          and cu.email is not null
          and ${naoSaiu(sql`cu.email`)}
    `);
    return r.rows as unknown as Compra[];
}

export async function jaAvisadasNasOndas(ondaIds: string[]) {
    if (!ondaIds.length) return [];
    const r = await db.execute(sql`
        select referencia as "ondaId", customer_id as "customerId" from emails_marketing
        where tipo = 'reposicao' and referencia in (${lista(ondaIds)})
    `);
    return r.rows as unknown as { ondaId: string; customerId: string }[];
}

export async function registrarReposicao(envio: EnvioReposicao, token: string) {
    for (const item of envio.itens) {
        await db.execute(sql`
            insert into emails_marketing (tipo, referencia, customer_id, email, token)
            values ('reposicao', ${item.ondaId}, ${envio.customerId}, ${envio.email}, ${token})
            on conflict (tipo, referencia, customer_id) do nothing
        `);
    }
}

// Produto marcado como Lancamento (o mesmo filtro da pagina /lancamentos:
// is_new e ativo) que entrou na loja nos ultimos `dias` dias.
export async function lancamentosRecentes(dias: number): Promise<Lancamento[]> {
    const r = await db.execute(sql`
        select id as "productId", name as "nome", slug, images->>0 as "foto", created_at as "criadoEm"
        from products
        where is_new and active and created_at > now() - (${dias} || ' days')::interval
        order by created_at desc
        limit 12
    `);
    return r.rows as unknown as Lancamento[];
}

// Quem ja comprou (pago) e nao saiu da lista.
export async function clientesCompradoras(): Promise<Cliente[]> {
    const r = await db.execute(sql`
        select cu.id as "customerId", cu.name as "nome", cu.email
        from customers cu
        where cu.email is not null
          and exists (select 1 from orders o where o.customer_id = cu.id
                        and o.payment_status in ('paid', 'refunded'))
          and ${naoSaiu(sql`cu.email`)}
        order by cu.created_at
    `);
    return r.rows as unknown as Cliente[];
}

// Quem ja recebeu o aviso de cada produto (uma linha por produto avisado).
export async function lancamentosJaAvisados(productIds: string[]) {
    if (!productIds.length) return [];
    const refs = productIds.map(referenciaLancamento);
    const r = await db.execute(sql`
        select customer_id as "customerId", substring(referencia from 9) as "productId"
        from emails_marketing
        where tipo = 'lancamentos' and referencia in (${lista(refs)})
    `);
    return r.rows as unknown as { customerId: string; productId: string }[];
}

export async function receberamLancamentoDesde(horas: number): Promise<string[]> {
    const r = await db.execute(sql`
        select distinct customer_id as "customerId" from emails_marketing
        where tipo = 'lancamentos' and enviado_em > now() - (${horas} || ' hours')::interval
    `);
    return (r.rows as { customerId: string }[]).map((x) => x.customerId);
}

export async function registrarLancamentos(cliente: Cliente, productIds: string[], token: string) {
    for (const id of productIds) {
        await db.execute(sql`
            insert into emails_marketing (tipo, referencia, customer_id, email, token)
            values ('lancamentos', ${referenciaLancamento(id)}, ${cliente.customerId}, ${cliente.email}, ${token})
            on conflict (tipo, referencia, customer_id) do nothing
        `);
    }
}

// Link de descadastro: o token acha o e-mail e grava a saida na mesma lista
// que o carrinho abandonado ja respeita. A linha FICA (como no descadastro da
// newsletter): apagar faria a pessoa voltar a receber.
export async function descadastrarPorToken(token: string): Promise<string | null> {
    const r = await db.execute(sql`select email from emails_marketing where token = ${token} limit 1`);
    const email = (r.rows[0] as { email: string } | undefined)?.email;
    if (!email) return null;
    await db.execute(sql`
        insert into newsletter_subscribers (email, source, unsubscribed_at)
        values (${email.trim().toLowerCase()}, 'descadastro', now())
        on conflict (email) do update
          set unsubscribed_at = coalesce(newsletter_subscribers.unsubscribed_at, now())
    `);
    return email;
}
