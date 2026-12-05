// node --import tsx --test test/emailMarketing.test.ts
// Sem banco e sem Resend: as dependencias sao mocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    lerConfig,
    ehContaTeste,
    semanalDevido,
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

test('padrao do semanal: segunda-feira as 9h', () => {
    const c = lerConfig({});
    assert.equal(c.lancamentos.diaSemana, 1);
    assert.equal(c.lancamentos.hora, 9);
    const d = lerConfig({ lancamentos: { ligado: true, dia_semana: 0, hora: 0 } });
    assert.equal(d.lancamentos.diaSemana, 0); // domingo e valido, nao cai no padrao
    assert.equal(d.lancamentos.hora, 0);
    assert.equal(lerConfig({ lancamentos: { dia_semana: 9, hora: 30 } }).lancamentos.diaSemana, 1);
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

test('semanal: no dia e a partir da hora de Brasilia', () => {
    const seg9h = lerConfig({ lancamentos: { ligado: true } });
    // 07/12/2026 e segunda. 12:00 UTC = 9h em Brasilia.
    assert.deepEqual(semanalDevido(seg9h, new Date('2026-12-07T12:00:00Z')), { devido: true, referencia: 'semana-2026-12-07' });
    assert.equal(semanalDevido(seg9h, new Date('2026-12-07T11:59:00Z')).devido, false); // 8h59
    assert.equal(semanalDevido(seg9h, new Date('2026-12-08T02:30:00Z')).devido, true); // 23h30 de segunda
    assert.equal(semanalDevido(seg9h, new Date('2026-12-08T03:00:00Z')).devido, false); // ja e terca
    assert.equal(semanalDevido(seg9h, new Date('2026-12-08T12:00:00Z')).devido, false);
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
        agora: () => new Date('2026-12-07T13:00:00Z'), // segunda, 10h
        coresMarcadas: async () => [BLUSA],
        ondaDaCor: async () => 'onda1',
        comprasDosProdutos: async () => [compra(MARIA, 'p-blusa', 'Lilás'), compra(CHRIS, 'p-blusa', 'Lilás')],
        jaAvisadasNasOndas: async () => [],
        enviarReposicao: async (e) => { enviados.push(`rep:${e.customerId}`); return 'tokentokentokentoken'; },
        registrarReposicao: async (e) => { registrados.push(`rep:${e.customerId}`); },
        lancamentosDaSemana: async () => [{ productId: 'p1', nome: 'Top Ibiza', slug: 'top-ibiza', foto: null }],
        clientesSemOEmailDaSemana: async () => [MARIA, CHRIS],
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

test('semana sem lancamento novo: nao manda', async () => {
    const { deps, enviados } = mocks({ lancamentosDaSemana: async () => [] });
    assert.equal(await rodarLancamentos(deps, ligado(false)), 0);
    assert.deepEqual(enviados, []);
});

test('fora do dia marcado: nao manda', async () => {
    const { deps, enviados } = mocks({ agora: () => new Date('2026-12-08T13:00:00Z') }); // terca
    assert.equal(await rodarLancamentos(deps, ligado(false)), 0);
    assert.deepEqual(enviados, []);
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

    const l = montarLancamentos(MARIA, [{ productId: 'p1', nome: 'Top Ibiza', slug: 'top-ibiza', foto: null }], 'https://www.armmis.com.br', 'TOKEN_DE_TESTE_123456');
    assert.match(l.html, /Novidades da semana/);
    assert.match(l.html, /\/produto\/top-ibiza/);
    assert.match(l.html, /\/descadastro\?t=TOKEN_DE_TESTE_123456/);
});
