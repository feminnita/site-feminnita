// ENSAIO dos e-mails de marketing: lista quem receberia o aviso de reposicao e
// as novidades da semana AGORA, sem enviar nada e sem gravar nada no banco.
//
//   cd backend && npx tsx scripts/ensaio_emails_marketing.ts
//
// So precisa de DATABASE_URL no .env. A chave do Resend e trocada por uma
// invalida aqui dentro: mesmo que alguem mude o codigo, este script nao
// consegue mandar e-mail.
import 'dotenv/config';

process.env.RESEND_API_KEY = 'ensaio-sem-envio';
process.env.CLIENT_URL ||= 'https://www.armmis.com.br';
for (const k of [
    'ASAAS_BASE_URL', 'ASAAS_API_KEY', 'ASAAS_WEBHOOK_TOKEN', 'MAIL_FROM', 'ME_BASE_URL', 'ME_TOKEN',
    'STORE_CEP', 'FEMINNITA_NAME', 'FEMINNITA_EMAIL', 'FEMINNITA_PHONE', 'FEMINNITA_DOCUMENT',
    'FEMINNITA_ADDRESS', 'FEMINNITA_NUMBER', 'FEMINNITA_DISTRICT', 'FEMINNITA_CITY', 'FEMINNITA_STATE',
]) process.env[k] ||= 'nao-usado-no-ensaio';

async function main() {
    const Repo = await import('../src/repository/EmailMarketing.Repository');
    const D = await import('../src/domain/EmailMarketing');

    const config = await Repo.config();
    const migrada = await Repo.tabelasCriadas();
    const agora = new Date();
    const pessoa = (c: { nome: string; email: string }) =>
        `${c.nome} <${c.email}>${D.ehContaTeste(c.nome) ? '  [CONTA DE TESTE]' : ''}`;

    console.log('Configuração (site_settings.email_marketing):', JSON.stringify(config));
    console.log(`Migração 0029 ${migrada ? 'já rodou' : 'AINDA NÃO rodou (ninguém conta como avisada)'}.`);

    // ------------------------------------------------ reposicao
    console.log('\n=== AVISO DE REPOSIÇÃO ===');
    const marcadas = await Repo.coresMarcadas();
    if (!marcadas.length) console.log('Nenhuma cor com "Chegou reposição" no ar agora.');
    const comOnda = [];
    for (const m of marcadas) comOnda.push({ ...m, ondaId: migrada ? await Repo.ondaAtualSemGravar(m.productId, m.cor) : null });
    const compras = await Repo.comprasDosProdutos([...new Set(marcadas.map((m) => m.productId))]);
    const ondasReais = comOnda.map((m) => m.ondaId).filter((x): x is string => !!x);
    const jaAvisadas = migrada ? await Repo.jaAvisadasNasOndas(ondasReais) : [];
    const envios = D.planejarReposicao(comOnda, compras, jaAvisadas, false);
    for (const m of marcadas) console.log(`- ${m.nome} · cor ${m.cor}`);
    for (const e of envios) console.log(`  -> ${pessoa(e)}: ${e.itens.map((i) => `${i.nome} (${i.cor})`).join('; ')}`);
    const reaisReposicao = envios.filter((e) => !D.ehContaTeste(e.nome)).length;
    console.log(`Receberiam agora: ${envios.length} (clientes reais: ${reaisReposicao}).`);

    // ------------------------------------------------ lancamentos
    console.log('\n=== NOVIDADES DA SEMANA ===');
    const { devido, referencia } = D.semanalDevido(config, agora);
    console.log(`Dia marcado: ${D.DIAS_DA_SEMANA[config.lancamentos.diaSemana]} a partir das ${config.lancamentos.hora}h (Brasília). Agora ${devido ? 'É' : 'não é'} a hora.`);
    const produtos = await Repo.lancamentosDaSemana(D.DIAS_DE_LANCAMENTO);
    if (!produtos.length) console.log('Nenhum lançamento novo nos últimos 7 dias: o e-mail NÃO sairia.');
    for (const p of produtos) console.log(`- ${p.nome}`);
    const clientes = produtos.length ? await Repo.clientesSemOEmailDaSemana(migrada ? referencia : null) : [];
    for (const c of clientes) console.log(`  -> ${pessoa(c)}`);
    const reaisSemana = clientes.filter((c) => !D.ehContaTeste(c.nome)).length;
    console.log(`Receberiam: ${clientes.length} (clientes reais: ${reaisSemana}).`);

    console.log('\nNada foi enviado e nada foi gravado.');
}

main()
    .then(() => process.exit(0))
    .catch((e) => {
        console.error(e);
        process.exit(1);
    });
