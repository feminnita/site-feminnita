import * as Repo from '../repository/EmailMarketing.Repository';
import * as Marketing from '../integrations/resend/Marketing';
import { rodarLancamentos, rodarReposicao, type DependenciasMarketing } from '../domain/EmailMarketing';

// Aviso de reposicao e de lancamento para quem ja comprou (sem dia marcado).
//
// Roda de hora em hora, como o carrinho abandonado. Com a chave
// site_settings "email_marketing" desligada (o padrao), a rodada so le a
// chave e para — nem toca nas tabelas novas, entao o servidor pode subir antes
// da migracao 0029 sem erro.
const RODAR_A_CADA_MS = 60 * 60 * 1000;
const ESPERA_DA_PRIMEIRA_RODADA_MS = 3 * 60 * 1000;

export const dependencias: DependenciasMarketing = {
    lerConfig: Repo.config,
    agora: () => new Date(),
    coresMarcadas: Repo.coresMarcadas,
    ondaDaCor: Repo.ondaDaCor,
    comprasDosProdutos: Repo.comprasDosProdutos,
    jaAvisadasNasOndas: Repo.jaAvisadasNasOndas,
    enviarReposicao: Marketing.enviarReposicao,
    registrarReposicao: Repo.registrarReposicao,
    lancamentosRecentes: Repo.lancamentosRecentes,
    clientesCompradoras: Repo.clientesCompradoras,
    lancamentosJaAvisados: Repo.lancamentosJaAvisados,
    receberamLancamentoDesde: Repo.receberamLancamentoDesde,
    enviarLancamentos: Marketing.enviarLancamentos,
    registrarLancamentos: Repo.registrarLancamentos,
};

export async function rodarEmailsDeMarketing() {
    const config = await dependencias.lerConfig();
    if (!config.reposicao.ligado && !config.lancamentos.ligado) return;
    const teste = config.soContasTeste ? ' (só contas de teste)' : '';

    const reposicao = await rodarReposicao(dependencias, config);
    if (reposicao) console.log(`E-mail de reposição: ${reposicao} enviado(s)${teste}.`);

    const lancamentos = await rodarLancamentos(dependencias, config);
    if (lancamentos) console.log(`E-mail de lançamento: ${lancamentos} enviado(s)${teste}.`);
}

export function startEmailMarketingJob() {
    const rodar = async () => {
        try {
            await rodarEmailsDeMarketing();
        } catch (error) {
            console.error('Erro no job de e-mails de marketing:', error);
        }
    };
    setTimeout(rodar, ESPERA_DA_PRIMEIRA_RODADA_MS);
    setInterval(rodar, RODAR_A_CADA_MS);
}
