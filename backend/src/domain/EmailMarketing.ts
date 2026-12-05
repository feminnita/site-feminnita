/**
 * E-mails de marketing para quem JA COMPROU: aviso de reposicao e aviso de
 * lancamento. O objetivo e a revendedora voltar porque gostou, sem pagar anuncio.
 *
 * Nenhum dos dois depende de dia marcado (decisao da dona, 05/12/2026): saem
 * sozinhos quando o sistema ve a novidade — a cor marcada "Chegou reposicao" no
 * painel, ou o produto novo marcado como Lancamento.
 *
 * Regras que valem para os dois:
 *  - so recebe quem tem pedido PAGO (payment_status paid ou refunded);
 *  - quem pediu para sair (newsletter_subscribers.unsubscribed_at) nao recebe
 *    mais nada de marketing — a lista ja vem filtrada do banco;
 *  - nada sai com a chave desligada (site_settings "email_marketing"), e a
 *    chave nasce desligada e presa as contas de teste;
 *  - o registro de "avisada" so e gravado DEPOIS que o Resend aceitou: se o
 *    envio falhar, ela entra na proxima rodada em vez de sumir da fila;
 *  - cada e-mail leva um token proprio de descadastro.
 *
 * As dependencias chegam por parametro para o teste rodar sem banco e sem Resend.
 */

export const CHAVE_CONFIG = 'email_marketing';

// As unicas contas que podem receber e-mail em teste (Chris, 05/12/2026).
// Comparadas pelo NOME do cadastro, sem acento e sem diferenca de maiuscula.
export const CONTAS_TESTE = ['chris felicia', 'christiane piller jesus', 'ysadora schuenckel'];

// Uma marcacao de "Chegou reposicao" que some e volta em ate 3 dias e a mesma
// reposicao: a dona tirou e recolocou a etiqueta, ou o botao de outra cor do
// produto renovou o prazo. Quem ja foi avisada nao recebe de novo.
export const DIAS_PARA_NOVA_REPOSICAO = 3;

// Lancamento "novo": produto marcado como Lancamento (o mesmo marcador da
// pagina /lancamentos) criado nos ultimos 7 dias. Mais velho que isso nao e
// novidade e nao vai no e-mail, nem para quem ainda nao recebeu.
export const DIAS_DE_LANCAMENTO = 7;

// Cadastro costuma vir em lote (varios produtos seguidos). O e-mail espera 2 h
// sem produto novo para levar o lote inteiro num e-mail so, em vez de um por peca.
export const HORAS_DE_CALMARIA = 2;

// So manda entre 8h e 20h de Brasilia: e-mail de madrugada afunda na caixa.
export const HORA_INICIO = 8;
export const HORA_FIM = 20;

// A mesma cliente nao recebe dois e-mails de lancamento em menos de 20 h: o que
// entrar depois vai no proximo.
export const HORAS_ENTRE_LANCAMENTOS = 20;

export type Config = {
    reposicao: { ligado: boolean };
    lancamentos: { ligado: boolean };
    // true = so as contas de teste recebem, mesmo com o envio ligado.
    soContasTeste: boolean;
};

// Le a configuracao gravada no painel/banco. Qualquer coisa fora do esperado
// vira DESLIGADO: e-mail para cliente real so sai com a chave escrita certa.
export function lerConfig(valor: unknown): Config {
    const v = (valor && typeof valor === 'object' ? valor : {}) as Record<string, any>;
    const rep = (v.reposicao && typeof v.reposicao === 'object' ? v.reposicao : {}) as Record<string, unknown>;
    const lan = (v.lancamentos && typeof v.lancamentos === 'object' ? v.lancamentos : {}) as Record<string, unknown>;
    return {
        reposicao: { ligado: rep.ligado === true },
        // dia_semana/hora da versao semanal, se ainda estiverem na chave, sao ignorados.
        lancamentos: { ligado: lan.ligado === true },
        soContasTeste: v.so_contas_teste !== false,
    };
}

export function semAcento(s: string | null | undefined): string {
    return String(s ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, ' ');
}

// Mesma regra do site (normalizeColorKey): "Lilás" e "lilas" sao a mesma cor.
export const chaveCor = semAcento;

export function ehContaTeste(nome: string | null | undefined): boolean {
    return CONTAS_TESTE.includes(semAcento(nome));
}

// Dia da semana, hora e data no horario de Brasilia.
export function agoraEmBrasilia(agora: Date): { diaSemana: number; hora: number; data: string } {
    const partes = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Sao_Paulo',
            weekday: 'short',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            hourCycle: 'h23',
        })
            .formatToParts(agora)
            .map((p) => [p.type, p.value]),
    );
    const dias = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
        diaSemana: dias.indexOf(partes.weekday),
        hora: Number(partes.hour),
        data: `${partes.year}-${partes.month}-${partes.day}`,
    };
}

export function dentroDoHorario(agora: Date): boolean {
    const { hora } = agoraEmBrasilia(agora);
    return hora >= HORA_INICIO && hora < HORA_FIM;
}

// Ja pode mandar o aviso de lancamento? Dentro do horario e com o lote fechado:
// o produto mais novo entrou ha pelo menos HORAS_DE_CALMARIA.
export function lancamentoDevido(produtos: Lancamento[], agora: Date): boolean {
    if (!produtos.length || !dentroDoHorario(agora)) return false;
    const maisNovo = Math.max(...produtos.map((p) => new Date(p.criadoEm).getTime()));
    return agora.getTime() - maisNovo >= HORAS_DE_CALMARIA * 3_600_000;
}

// Referencia gravada em emails_marketing: uma linha por produto avisado.
export const referenciaLancamento = (productId: string) => `produto:${productId}`;

export function continuaMesmaOnda(vistaEm: Date | null | undefined, agora: Date): boolean {
    if (!vistaEm) return false;
    return agora.getTime() - new Date(vistaEm).getTime() < DIAS_PARA_NOVA_REPOSICAO * 86_400_000;
}

export function linkDoProduto(clientUrl: string, slug: string, cor?: string | null): string {
    const base = `${clientUrl.replace(/\/$/, '')}/produto/${encodeURIComponent(slug)}`;
    return cor ? `${base}?cor=${encodeURIComponent(cor)}` : base;
}

export function linkDescadastro(clientUrl: string, token: string): string {
    return `${clientUrl.replace(/\/$/, '')}/descadastro?t=${encodeURIComponent(token)}`;
}

// ---------------------------------------------------------------- reposicao

export type CorMarcada = {
    productId: string;
    nome: string;
    slug: string;
    cor: string; // como esta no cadastro (vai no link ?cor=)
    foto: string | null;
};

export type Compra = {
    customerId: string;
    nome: string;
    email: string;
    productId: string;
    corDoSku: string | null; // cor da variacao comprada (products_colors)
    corDoItem: string | null; // cor gravada no item do pedido
};

export type Cliente = { customerId: string; nome: string; email: string };
export type AvisoReposicao = CorMarcada & { ondaId: string };
export type EnvioReposicao = Cliente & { itens: AvisoReposicao[] };

// Quem recebe o que. Criterio (05/12/2026): cliente com pedido pago que
// comprou AQUELE produto NAQUELA cor — a cor sai da variacao comprada
// (sku -> products_colors) e, se faltar, da cor gravada no item do pedido;
// comparada sem acento ("Lilás" = "Lilas"). Quem comprou o produto em outra
// cor NAO recebe: o aviso e da cor que voltou.
//
// Uma cliente com varias cores/produtos voltando recebe UM e-mail com todos,
// e nunca a mesma onda duas vezes.
export function planejarReposicao(
    marcadas: (CorMarcada & { ondaId: string | null })[],
    compras: Compra[],
    jaAvisadas: { ondaId: string; customerId: string }[],
    soContasTeste: boolean,
): EnvioReposicao[] {
    const avisada = new Set(jaAvisadas.map((a) => `${a.ondaId}|${a.customerId}`));
    const porCliente = new Map<string, EnvioReposicao>();

    for (const m of marcadas) {
        const chave = chaveCor(m.cor);
        const ondaId = m.ondaId ?? `nova:${m.productId}:${chave}`;
        for (const c of compras) {
            if (c.productId !== m.productId) continue;
            const corComprada = c.corDoSku || c.corDoItem;
            if (!corComprada || chaveCor(corComprada) !== chave) continue;
            if (soContasTeste && !ehContaTeste(c.nome)) continue;
            if (avisada.has(`${ondaId}|${c.customerId}`)) continue;

            let envio = porCliente.get(c.customerId);
            if (!envio) {
                envio = { customerId: c.customerId, nome: c.nome, email: c.email, itens: [] };
                porCliente.set(c.customerId, envio);
            }
            if (!envio.itens.some((i) => i.ondaId === ondaId)) envio.itens.push({ ...m, ondaId });
        }
    }
    return [...porCliente.values()];
}

// ---------------------------------------------------------------- lancamentos

export type Lancamento = {
    productId: string;
    nome: string;
    slug: string;
    foto: string | null;
    criadoEm: Date | string;
};
export type EnvioLancamento = { cliente: Cliente; produtos: Lancamento[] };

// Cada cliente recebe so os lancamentos que ainda nao recebeu, todos juntos num
// e-mail; quem recebeu aviso de lancamento nas ultimas horas espera o proximo.
export function planejarLancamentos(
    produtos: Lancamento[],
    clientes: Cliente[],
    jaAvisados: { customerId: string; productId: string }[],
    receberamHaPouco: string[],
    soContasTeste: boolean,
): EnvioLancamento[] {
    const avisado = new Set(jaAvisados.map((a) => `${a.customerId}|${a.productId}`));
    const recente = new Set(receberamHaPouco);
    const envios: EnvioLancamento[] = [];
    for (const cliente of clientes) {
        if (soContasTeste && !ehContaTeste(cliente.nome)) continue;
        if (recente.has(cliente.customerId)) continue;
        const novos = produtos.filter((p) => !avisado.has(`${cliente.customerId}|${p.productId}`));
        if (novos.length) envios.push({ cliente, produtos: novos });
    }
    return envios;
}

// ---------------------------------------------------------------- orquestracao

export type DependenciasMarketing = {
    lerConfig: () => Promise<Config>;
    agora: () => Date;
    // Reposicao
    coresMarcadas: () => Promise<CorMarcada[]>;
    // Devolve o id da onda desta cor (cria uma nova se a ultima ja esfriou).
    ondaDaCor: (productId: string, cor: string) => Promise<string>;
    comprasDosProdutos: (productIds: string[]) => Promise<Compra[]>;
    jaAvisadasNasOndas: (ondaIds: string[]) => Promise<{ ondaId: string; customerId: string }[]>;
    enviarReposicao: (envio: EnvioReposicao) => Promise<string | null>; // token se o Resend aceitou
    registrarReposicao: (envio: EnvioReposicao, token: string) => Promise<void>;
    // Lancamentos
    lancamentosRecentes: (dias: number) => Promise<Lancamento[]>;
    clientesCompradoras: () => Promise<Cliente[]>;
    lancamentosJaAvisados: (productIds: string[]) => Promise<{ customerId: string; productId: string }[]>;
    receberamLancamentoDesde: (horas: number) => Promise<string[]>;
    enviarLancamentos: (cliente: Cliente, produtos: Lancamento[]) => Promise<string | null>;
    registrarLancamentos: (cliente: Cliente, productIds: string[], token: string) => Promise<void>;
    esperar?: (ms: number) => Promise<void>;
    log?: (...args: unknown[]) => void;
};

// No maximo 40 e-mails por rodada (de hora em hora), 2s entre um e outro — o
// mesmo cuidado do carrinho abandonado: volume repentino de dominio novo e o
// caminho mais rapido para o spam. O que sobrar vai na rodada seguinte.
export const MAXIMO_POR_RODADA = 40;
export const INTERVALO_ENTRE_ENVIOS_MS = 2000;

export async function rodarReposicao(deps: DependenciasMarketing, config: Config): Promise<number> {
    if (!config.reposicao.ligado) return 0;
    const marcadas = await deps.coresMarcadas();
    if (!marcadas.length) return 0;

    const comOnda: AvisoReposicao[] = [];
    for (const m of marcadas) comOnda.push({ ...m, ondaId: await deps.ondaDaCor(m.productId, m.cor) });

    const compras = await deps.comprasDosProdutos([...new Set(marcadas.map((m) => m.productId))]);
    const jaAvisadas = await deps.jaAvisadasNasOndas(comOnda.map((m) => m.ondaId));
    const envios = planejarReposicao(comOnda, compras, jaAvisadas, config.soContasTeste).slice(0, MAXIMO_POR_RODADA);

    let enviados = 0;
    for (const envio of envios) {
        const token = await deps.enviarReposicao(envio);
        if (!token) continue;
        await deps.registrarReposicao(envio, token);
        enviados++;
        await (deps.esperar ?? padraoEsperar)(INTERVALO_ENTRE_ENVIOS_MS);
    }
    return enviados;
}

export async function rodarLancamentos(deps: DependenciasMarketing, config: Config): Promise<number> {
    if (!config.lancamentos.ligado) return 0;
    // Sem lancamento novo, nao manda nada (nem "sem novidades").
    const produtos = await deps.lancamentosRecentes(DIAS_DE_LANCAMENTO);
    if (!lancamentoDevido(produtos, deps.agora())) return 0;

    const envios = planejarLancamentos(
        produtos,
        await deps.clientesCompradoras(),
        await deps.lancamentosJaAvisados(produtos.map((p) => p.productId)),
        await deps.receberamLancamentoDesde(HORAS_ENTRE_LANCAMENTOS),
        config.soContasTeste,
    ).slice(0, MAXIMO_POR_RODADA);

    let enviados = 0;
    for (const { cliente, produtos: dela } of envios) {
        const token = await deps.enviarLancamentos(cliente, dela);
        if (!token) continue;
        await deps.registrarLancamentos(cliente, dela.map((p) => p.productId), token);
        enviados++;
        await (deps.esperar ?? padraoEsperar)(INTERVALO_ENTRE_ENVIOS_MS);
    }
    return enviados;
}

const padraoEsperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
