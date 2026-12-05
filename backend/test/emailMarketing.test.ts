// node --import tsx --test test/emailMarketing.test.ts
// Sem banco e sem Resend: as dependencias sao mocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    lerConfig,
    ehContaTeste,
    lancamentoDevido,
    planejarLancamentos,
    continuaMesmaOnda,
    planejarReposicao,
    rodarReposicao,
    rodarLancamentos,
    linkDoProduto,
    type Compra,
    type CorMarcada,
    type DependenciasMarketing,
    type Config,
} from '../src/domain/EmailMarketing';

const CHRIS = { customerId: 'c-chris', nome: 'chris felicia', email: 'teste1@exemplo.com' };
const MARIA = { customerId: 'c-maria', nome: 'Maria Revendedora', email: 'maria@exemplo.com' };

const BLUSA: CorMarcada = { productId: 'p-blusa', nome: 'Blusa Gola Boba', slug: 'blusa-gola-boba', cor: 'Lilás', foto: null };
const compra = (c: typeof CHRIS, productId: string, corDoSku: string | null, corDoItem: string | null = corDoSku): Compra => ({
    ...c, productId, corDoSku, corDoItem,
});

// ---------------------------------------------------------------- config

test('sem chave, chave torta ou ligado como texto: tudo desligado e preso ao teste', () => {
    for (const v of [undefined, null, {}, 'sim', { reposicao: { ligado: 'true' }, lancamentos: { ligado: 1 } }]) {
        const c = lerConfig(v);
        assert.equal(c.reposicao.ligado, false);
        assert.equal(c.lancamentos.ligado, false);
        assert.equal(c.soContasTeste, true);
    }
});

test('versao semanal antiga na chave: dia e hora sao ignorados', () => {
    const c = lerConfig({ lancamentos: { ligado: true, dia_semana: 1, hora: 9 } });
    assert.deepEqual(c.lancamentos, { ligado: true });
});

test('so as tres contas de teste, sem acento e sem maiuscula', () => {
    assert.equal(ehContaTeste('CHRISTIANE PILLER JESUS'), true);
    assert.equal(ehContaTeste('  Ysadora  Schuenckel '), true);
    assert.equal(ehContaTeste('Chris Felicia'), true);
    assert.equal(ehContaTeste('Chris'), false);
    assert.equal(ehContaTeste('Maria Revendedora'), false);
    assert.equal(ehContaTeste(null), false);
});

// ---------------------------------------------------------------- horario

const TOP = { productId: 'p1', nome: 'Top Ibiza', slug: 'top-ibiza', foto: null, criadoEm: '2026-12-07T10:00:00Z' };
const SHORT = { productId: 'p2', nome: 'Short Doll', slug: 'short-doll', foto: null, criadoEm: '2026-12-07T10:30:00Z' };

test('lancamento: espera 2 h sem produto novo e so entre 8h e 20h de Brasilia', () => {
    // SHORT entrou 10:30 UTC (7h30 de Brasilia); o lote fecha 12:30 UTC.
    assert.equal(lancamentoDevido([TOP, SHORT], new Date('2026-12-07T12:29:00Z')), false);
    assert.equal(lancamentoDevido([TOP, SHORT], new Date('2026-12-07T12:30:00Z')), true); // 9h30
    assert.equal(lancamentoDevido([TOP, SHORT], new Date('2026-12-07T22:59:00Z')), true); // 19h59
    assert.equal(lancamentoDevido([TOP, SHORT], new Date('2026-12-07T23:00:00Z')), false); // 20h: fim do horario
    assert.equal(lancamentoDevido([TOP, SHORT], new Date('2026-12-08T10:59:00Z')), false); // 7h59 do dia seguinte
    assert.equal(lancamentoDevido([TOP, SHORT], new Date('2026-12-08T11:00:00Z')), true); // 8h
    assert.equal(lancamentoDevido([], new Date('2026-12-07T15:00:00Z')), false);
});

test('lancamento: so o que a cliente ainda nao recebeu, e nada para quem recebeu ha pouco', () => {
    const envios = planejarLancamentos(
        [TOP, SHORT],
        [MARIA, CHRIS, { customerId: 'c-ana', nome: 'Ana', email: 'ana@exemplo.com' }],
        [{ customerId: 'c-maria', productId: 'p1' }],
        ['c-ana'],
        false,
    );
    assert.deepEqual(envios.map((e) => [e.cliente.customerId, e.produtos.map((p) => p.productId)]), [
        ['c-maria', ['p2']],
        ['c-chris', ['p1', 'p2']],
    ]);
    const tudoAvisado = planejarLancamentos([TOP], [MARIA], [{ customerId: 'c-maria', productId: 'p1' }], [], false);
    assert.deepEqual(tudoAvisado, []);
});

test('onda de reposicao: some por menos de 3 dias e a mesma', () => {
    const agora = new Date('2026-12-05T12:00:00Z');
    assert.equal(continuaMesmaOnda(new Date('2026-12-05T11:00:00Z'), agora), true);
    assert.equal(continuaMesmaOnda(new Date('2026-12-02T13:00:00Z'), agora), true);
    assert.equal(continuaMesmaOnda(new Date('2026-12-02T11:00:00Z'), agora), false);
    assert.equal(continuaMesmaOnda(null, agora), false);
});

test('link do produto ja abre na cor', () => {
    assert.equal(linkDoProduto('https://www.armmis.com.br/', 'blusa-gola-boba', 'Lilás'),
        'https://www.armmis.com.br/produto/blusa-gola-boba?cor=Lil%C3%A1s');
    assert.equal(linkDoProduto('https://www.armmis.com.br', 'top'), 'https://www.armmis.com.br/produto/top');
});

// ---------------------------------------------------------------- quem recebe a reposicao

test('reposicao: so quem comprou o produto NAQUELA cor (sem acento)', () => {
    const envios = planejarReposicao(
        [{ ...BLUSA, ondaId: 'onda1' }],
        [
            compra(MARIA, 'p-blusa', 'Lilas'), // mesma cor, sem acento
            compra(CHRIS, 'p-blusa', 'Preto'), // outra cor: nao
            compra({ ...CHRIS, customerId: 'c-ana', nome: 'Ana' }, 'p-outro', 'Lilás'), // outro produto: nao
        ],
        [],
        false,
    );
    assert.deepEqual(envios.map((e) => e.customerId), ['c-maria']);
});

test('reposicao: sem cor na variacao, usa a cor gravada no pedido', () => {
    const envios = planejarReposicao([{ ...BLUSA, ondaId: 'onda1' }], [compra(MARIA, 'p-blusa', null, 'LILÁS')], [], false);
    assert.equal(envios.length, 1);
});

test('reposicao: nunca a mesma onda duas vezes; duas cores viram um e-mail so', () => {
    const preto = { ...BLUSA, cor: 'Preto', ondaId: 'onda2' };
    const compras = [compra(MARIA, 'p-blusa', 'Lilás'), compra(MARIA, 'p-blusa', 'Preto'), compra(MARIA, 'p-blusa', 'Lilás')];
    const juntas = planejarReposicao([{ ...BLUSA, ondaId: 'onda1' }, preto], compras, [], false);
    assert.equal(juntas.length, 1);
    assert.deepEqual(juntas[0].itens.map((i) => i.cor), ['Lilás', 'Preto']);

    const depois = planejarReposicao([{ ...BLUSA, ondaId: 'onda1' }, preto], compras, [{ ondaId: 'onda1', customerId: 'c-maria' }], false);
    assert.deepEqual(depois[0].itens.map((i) => i.cor), ['Preto']);
});

test('reposicao: com so_contas_teste, cliente real fica de fora', () => {
    const envios = planejarReposicao([{ ...BLUSA, ondaId: 'o' }], [compra(MARIA, 'p-blusa', 'Lilás'), compra(CHRIS, 'p-blusa', 'Lilás')], [], true);
    assert.deepEqual(envios.map((e) => e.customerId), ['c-chris']);
});

// ---------------------------------------------------------------- rodadas

function mocks(over: Partial<DependenciasMarketing> = {}) {
    const enviados: string[] = [];
    const registrados: string[] = [];
    const deps: DependenciasMarketing = {
        lerConfig: async () => lerConfig({}),
        agora: () => new Date('2026-12-07T13:00:00Z'), // 10h de Brasilia, lote parado ha 3 h
        coresMarcadas: async () => [BLUSA],
        ondaDaCor: async () => 'onda1',
        comprasDosProdutos: async () => [compra(MARIA, 'p-blusa', 'Lilás'), compra(CHRIS, 'p-blusa', 'Lilás')],
        jaAvisadasNasOndas: async () => [],
        enviarReposicao: async (e) => { enviados.push(`rep:${e.customerId}`); return 'tokentokentokentoken'; },
        registrarReposicao: async (e) => { registrados.push(`rep:${e.customerId}`); },
        lancamentosRecentes: async () => [TOP],
        clientesCompradoras: async () => [MARIA, CHRIS],
        lancamentosJaAvisados: async () => [],
        receberamLancamentoDesde: async () => [],
        enviarLancamentos: async (c) => { enviados.push(`lan:${c.customerId}`); return 'tokentokentokentoken'; },
        registrarLancamentos: async (c) => { registrados.push(`lan:${c.customerId}`); },
        esperar: async () => undefined,
        ...over,
    };
    return { deps, enviados, registrados };
}

const ligado = (soTeste: boolean): Config => lerConfig({
    reposicao: { ligado: true }, lancamentos: { ligado: true }, so_contas_teste: soTeste,
});

test('desligado: nao le produto, nao envia nada', async () => {
    const { deps, enviados } = mocks({ coresMarcadas: async () => { throw new Error('nao devia ler'); } });
    assert.equal(await rodarReposicao(deps, lerConfig({})), 0);
    assert.equal(await rodarLancamentos(deps, lerConfig({})), 0);
    assert.deepEqual(enviados, []);
});

test('ligado em teste: so a conta de teste recebe', async () => {
    const { deps, enviados, registrados } = mocks();
    assert.equal(await rodarReposicao(deps, ligado(true)), 1);
    assert.equal(await rodarLancamentos(deps, ligado(true)), 1);
    assert.deepEqual(enviados, ['rep:c-chris', 'lan:c-chris']);
    assert.deepEqual(registrados, ['rep:c-chris', 'lan:c-chris']);
});

test('falha no Resend: nao marca como avisada (entra na proxima rodada)', async () => {
    const { deps, registrados } = mocks({ enviarReposicao: async () => null, enviarLancamentos: async () => null });
    assert.equal(await rodarReposicao(deps, ligado(false)), 0);
    assert.equal(await rodarLancamentos(deps, ligado(false)), 0);
    assert.deepEqual(registrados, []);
});

test('sem lancamento novo: nao manda', async () => {
    const { deps, enviados } = mocks({ lancamentosRecentes: async () => [] });
    assert.equal(await rodarLancamentos(deps, ligado(false)), 0);
    assert.deepEqual(enviados, []);
});

test('lote ainda chegando (produto novo ha menos de 2 h): espera', async () => {
    const { deps, enviados } = mocks({ lancamentosRecentes: async () => [TOP, { ...SHORT, criadoEm: '2026-12-07T12:00:00Z' }] });
    assert.equal(await rodarLancamentos(deps, ligado(false)), 0);
    assert.deepEqual(enviados, []);
});

test('lancamento: grava um registro por produto avisado', async () => {
    const gravados: string[] = [];
    const { deps } = mocks({
        lancamentosRecentes: async () => [TOP, SHORT],
        clientesCompradoras: async () => [MARIA],
        registrarLancamentos: async (c, ids) => { gravados.push(`${c.customerId}:${ids.join(',')}`); },
    });
    assert.equal(await rodarLancamentos(deps, ligado(false)), 1);
    assert.deepEqual(gravados, ['c-maria:p1,p2']);
});

// ---------------------------------------------------------------- e-mail montado

test('e-mail de reposicao: texto, foto, link na cor e descadastro', async () => {
    for (const [k, v] of Object.entries({
        DATABASE_URL: 'postgres://x:y@localhost:1/x', CLIENT_URL: 'https://www.armmis.com.br', RESEND_API_KEY: 'x', MAIL_FROM: 'x',
        ASAAS_BASE_URL: 'x', ASAAS_API_KEY: 'x', ASAAS_WEBHOOK_TOKEN: 'x', ME_BASE_URL: 'x', ME_TOKEN: 'x', STORE_CEP: 'x',
        FEMINNITA_NAME: 'x', FEMINNITA_EMAIL: 'x', FEMINNITA_PHONE: 'x', FEMINNITA_DOCUMENT: 'x', FEMINNITA_ADDRESS: 'x',
        FEMINNITA_NUMBER: 'x', FEMINNITA_DISTRICT: 'x', FEMINNITA_CITY: 'x', FEMINNITA_STATE: 'x',
    })) process.env[k] ||= v;
    const { montarReposicao, montarLancamentos } = await import('../src/integrations/resend/Marketing');

    const r = montarReposicao(
        { ...MARIA, itens: [{ ...BLUSA, foto: 'https://pub-x.r2.dev/blusa.jpg', ondaId: 'o' }] },
        'https://www.armmis.com.br', 'TOKEN_DE_TESTE_123456',
    );
    assert.equal(r.assunto, 'Chegou reposição de Blusa Gola Boba na cor Lilás');
    assert.match(r.html, /Chegou reposição de Blusa Gola Boba na cor Lilás/);
    assert.match(r.html, /\/produto\/blusa-gola-boba\?cor=Lil%C3%A1s/);
    assert.match(r.html, /_next\/image\?url=https%3A%2F%2Fpub-x\.r2\.dev%2Fblusa\.jpg/);
    assert.match(r.html, /\/descadastro\?t=TOKEN_DE_TESTE_123456/);

    const l = montarLancamentos(MARIA, [TOP], 'https://www.armmis.com.br', 'TOKEN_DE_TESTE_123456');
    assert.equal(l.assunto, 'Lançamento na Armmís: Top Ibiza');
    assert.match(l.html, /Chegou novidade/);
    assert.match(l.html, /\/produto\/top-ibiza/);
    assert.match(l.html, /\/descadastro\?t=TOKEN_DE_TESTE_123456/);
});
