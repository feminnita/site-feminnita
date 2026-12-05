// PROVA de ponta a ponta dos e-mails de marketing com os dados reais, SEM
// gravar nada no banco:
//  - tudo numa conexao so, dentro de uma transacao que termina em ROLLBACK;
//  - as tabelas que a prova escreve (products, site_settings,
//    newsletter_subscribers) viram copias TEMPORARIAS da sessao, que no
//    Postgres ficam na frente das reais (pg_temp vem antes no search_path);
//  - a migracao 0029 roda com CREATE TEMP TABLE, e a prova confere que as
//    tabelas novas cairam no schema temporario antes de seguir.
// Roda o job de verdade (repositorio real), o descadastro, e desfaz tudo.
// Nenhum e-mail sai: o envio e trocado por um falso que so devolve o token.
//
//   PROVA_DATABASE_URL=<url> npx tsx _prova_emails_marketing.ts
import { readFileSync } from 'fs';

const url = process.env.PROVA_DATABASE_URL;
if (!url) throw new Error('Defina PROVA_DATABASE_URL.');
process.env.DATABASE_URL = url;
process.env.RESEND_API_KEY = 'prova-sem-envio';
process.env.CLIENT_URL = 'https://www.armmis.com.br';
for (const k of ['ASAAS_BASE_URL', 'ASAAS_API_KEY', 'ASAAS_WEBHOOK_TOKEN', 'MAIL_FROM', 'ME_BASE_URL', 'ME_TOKEN', 'STORE_CEP',
    'FEMINNITA_NAME', 'FEMINNITA_EMAIL', 'FEMINNITA_PHONE', 'FEMINNITA_DOCUMENT', 'FEMINNITA_ADDRESS', 'FEMINNITA_NUMBER',
    'FEMINNITA_DISTRICT', 'FEMINNITA_CITY', 'FEMINNITA_STATE']) process.env[k] ||= 'x';

async function main() {
    const pg = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const schema = await import('./src/db/schema');
    const { db } = await import('./src/config/db');
    const Repo = await import('./src/repository/EmailMarketing.Repository');
    const D = await import('./src/domain/EmailMarketing');
    const { montarReposicao, montarLancamentos } = await import('./src/integrations/resend/Marketing');

    const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
    await client.connect();
    const tx = drizzle(client, { schema });
    // Todo o repositorio passa a falar com ESTA conexao, dentro da transacao.
    (db as any).execute = tx.execute.bind(tx);
    (db as any).query = tx.query;

    const q = (s: string, p: unknown[] = []) => client.query(s, p);
    const ok = (cond: boolean, msg: string) => { console.log(`${cond ? 'OK  ' : 'FALHOU'} ${msg}`); if (!cond) process.exitCode = 1; };

    await q('begin');
    try {
        for (const t of ['products', 'site_settings', 'newsletter_subscribers']) {
            await q(`create temp table ${t} as select * from public.${t}`);
        }
        await q(`alter table pg_temp.site_settings add unique (key)`);
        await q(`alter table pg_temp.newsletter_subscribers add unique (email)`);
        await q(`alter table pg_temp.newsletter_subscribers alter column id set default gen_random_uuid(), alter column created_at set default now(), alter column source set default 'popup'`);
        await q(`alter table pg_temp.site_settings alter column id set default gen_random_uuid()`);
        const migracao = readFileSync('scripts/0029_emails_de_marketing.sql', 'utf8')
            .replace(/CREATE TABLE IF NOT EXISTS/g, 'CREATE TEMP TABLE IF NOT EXISTS');
        await q(migracao);
        const onde = (await q(`
            select c.relname, n.nspname = (select nspname from pg_namespace where oid = pg_my_temp_schema()) as temporaria
            from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where c.relname in ('emails_marketing','reposicao_ondas','products','site_settings','newsletter_subscribers')
              and c.relkind = 'r' and n.oid = pg_my_temp_schema()`)).rows;
        ok(onde.length === 5 && onde.every((r: any) => r.temporaria), 'as 5 tabelas que a prova escreve sao temporarias da sessao');
        if (onde.length !== 5) throw new Error('Copia temporaria incompleta: parando antes de escrever.');
        ok((await q(`select count(*)::int n from public.site_settings where key = 'email_marketing'`)).rows[0].n === 0, 'site_settings real intocado');
        ok((await q(`select count(*)::int n from site_settings where key = 'email_marketing'`)).rows[0].n === 1, 'migracao grava a chave email_marketing (na copia)');
        ok(JSON.stringify(await Repo.config()) === JSON.stringify(D.lerConfig({})), 'chave nasce desligada, segunda 9h, so contas de teste');

        // Produto com mais compradoras pagas numa cor.
        const alvo = (await q(`
            select oi.product_id, pc.name cor, count(distinct o.customer_id) n
            from order_items oi join orders o on o.id = oi.order_id
            join products_skus s on s.id = oi.sku_id join products_colors pc on pc.id = s.color_id
            join products p on p.id = oi.product_id and p.active
            where o.payment_status in ('paid','refunded')
            group by 1, 2 order by n desc limit 1`)).rows[0];
        ok(!!alvo, `alvo: produto ${alvo?.product_id} cor ${alvo?.cor} (${alvo?.n} compradoras)`);
        await q(`update products set reposicao_ate = now() + interval '7 days', reposicao_cores = array[$2::text] where id = $1`, [alvo.product_id, alvo.cor]);

        const enviados: string[] = [];
        const html: string[] = [];
        const deps = {
            ...(await import('./src/jobs/emailMarketing.Job')).dependencias,
            agora: () => new Date('2026-12-07T13:00:00Z'), // segunda, 10h de Brasilia
            esperar: async () => undefined,
            enviarReposicao: async (e: any) => { const tk = `tokenprova${String(enviados.length).padStart(10, '0')}`; html.push(montarReposicao(e, 'https://www.armmis.com.br', tk).html); enviados.push(`rep:${e.customerId}`); return tk; },
            enviarLancamentos: async (c: any, ps: any[]) => { const tk = `tokenprova${String(enviados.length).padStart(10, '0')}`; html.push(montarLancamentos(c, ps, 'https://www.armmis.com.br', tk).html); enviados.push(`lan:${c.customerId}`); return tk; },
        };

        const desligado = D.lerConfig({});
        ok(await D.rodarReposicao(deps, desligado) === 0 && await D.rodarLancamentos(deps, desligado) === 0, 'desligado: nada');

        const valendo = D.lerConfig({ reposicao: { ligado: true }, lancamentos: { ligado: true }, so_contas_teste: false });
        const r1 = await D.rodarReposicao(deps, valendo);
        ok(r1 > 0 && r1 <= Math.min(Number(alvo.n), D.MAXIMO_POR_RODADA), `reposicao 1a rodada: ${r1} e-mail(s)`);
        let r2 = 0;
        for (let i = 0; i < 5; i++) r2 += await D.rodarReposicao(deps, valendo); // esvazia o que passou do limite por rodada
        const total = r1 + r2;
        ok(total === Number(alvo.n), `reposicao: cada compradora da cor exatamente 1 vez (${total} de ${alvo.n})`);
        ok(await D.rodarReposicao(deps, valendo) === 0, 'reposicao: rodada seguinte nao repete');
        const ondas = (await q(`select count(*)::int n from reposicao_ondas`)).rows[0].n;
        ok(ondas === 1, `uma onda so para a cor (${ondas})`);

        const novos = (await q(`select count(*)::int n from products where is_new and active and created_at > now() - interval '7 days'`)).rows[0].n;
        let l = 0;
        for (let i = 0; i < 5; i++) l += await D.rodarLancamentos(deps, valendo);
        const pagantes = (await q(`select count(distinct customer_id)::int n from orders where payment_status in ('paid','refunded')`)).rows[0].n;
        ok(novos === 0 ? l === 0 : l === pagantes, `lancamentos: ${novos} produto(s) novo(s) -> ${l} e-mail(s) para ${pagantes} pagantes`);
        ok(await D.rodarLancamentos(deps, valendo) === 0, 'lancamentos: nao repete na mesma semana');

        // Descadastro pelo token de um e-mail enviado.
        const linha = (await q(`select token, email, customer_id from emails_marketing order by enviado_em limit 1`)).rows[0];
        ok(!!(await Repo.descadastrarPorToken(linha.token)), 'descadastro pelo token');
        ok((await Repo.descadastrarPorToken('tokenqueNaoExiste000000')) === null, 'token desconhecido: recusado');
        const fora = (await Repo.clientesSemOEmailDaSemana('semana-2026-12-14')).every((c) => c.customerId !== linha.customer_id);
        ok(fora, 'quem saiu nao entra na semana seguinte');
        const foraRep = (await Repo.comprasDosProdutos([alvo.product_id])).every((c) => c.customerId !== linha.customer_id);
        ok(foraRep, 'quem saiu nao entra em reposicao');

        ok(html.every((h) => h.includes('/descadastro?t=tokenprova')), 'todo e-mail montado tem link de descadastro');
        console.log(`(e-mails simulados: ${enviados.length}; nenhum enviado de verdade)`);
        if (process.env.PROVA_HTML) {
            const { writeFileSync } = await import('fs');
            writeFileSync(`${process.env.PROVA_HTML}/reposicao.html`, html.find((_, i) => enviados[i].startsWith('rep'))!);
            const iL = enviados.findIndex((e) => e.startsWith('lan'));
            if (iL >= 0) writeFileSync(`${process.env.PROVA_HTML}/lancamentos.html`, html[iL]);
        }
    } finally {
        await q('rollback');
        await client.end();
        console.log('ROLLBACK: nada ficou gravado.');
    }
}

main().then(() => process.exit(process.exitCode ?? 0)).catch((e) => { console.error(e); process.exit(1); });
