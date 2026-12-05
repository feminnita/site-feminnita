// ENSAIO dos e-mails de marketing: lista quem receberia o aviso de reposicao e
// o aviso de lancamento AGORA, sem enviar nada e sem gravar nada no banco.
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
    console.log('\n=== AVISO DE LANÇAMENTO ===');
    const produtos = await Repo.lancamentosRecentes(D.DIAS_DE_LANCAMENTO);
    if (!produtos.length) console.log('Nenhum lançamento nos últimos 7 dias: o e-mail NÃO sairia.');
    for (const p of produtos) console.log(`- ${p.nome} (entrou ${new Date(p.criadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })})`);
    console.log(`Já pode sair agora (lote parado há ${D.HORAS_DE_CALMARIA} h e entre ${D.HORA_INICIO}h e ${D.HORA_FIM}h)? ${D.lancamentoDevido(produtos, agora) ? 'SIM' : 'não'}`);
    const envLan = produtos.length
        ? D.planejarLancamentos(
              produtos,
              await Repo.clientesCompradoras(),
              migrada ? await Repo.lancamentosJaAvisados(produtos.map((p) => p.productId)) : [],
              migrada ? await Repo.receberamLancamentoDesde(D.HORAS_ENTRE_LANCAMENTOS) : [],
              false,
          )
        : [];
    for (const e of envLan) console.log(`  -> ${pessoa(e.cliente)}: ${e.produtos.length} produto(s)`);
    const reaisLan = envLan.filter((e) => !D.ehContaTeste(e.cliente.nome)).length;
    console.log(`Receberiam: ${envLan.length} (clientes reais: ${reaisLan}).`);

    console.log('\nNada foi enviado e nada foi gravado.');
}

main()
    .then(() => process.exit(0))
    .catch((e) => {
        console.error(e);
        process.exit(1);
    });
