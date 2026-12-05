import { randomBytes } from 'crypto';
import * as EmailClient from './Clients';
import { emailLayout } from './layout';
import { escapeHtml } from './Services';
import { env } from '../../config/env';
import {
    linkDescadastro,
    linkDoProduto,
    type Cliente,
    type EnvioReposicao,
    type Lancamento,
} from '../../domain/EmailMarketing';

// E-mails de marketing (reposicao e novidades da semana). Mesmo remetente e
// mesma moldura dos e-mails de pedido; a diferenca e o link de descadastro no
// rodape e no cabecalho List-Unsubscribe (o Gmail mostra "Cancelar inscricao").

export function novoToken(): string {
    return randomBytes(18).toString('base64url');
}

const primeiroNome = (nome: string) => (nome || '').trim().split(/\s+/)[0] || 'tudo bem';

// Foto pelo otimizador do site, como no romaneio: o original no R2 tem ~2 MB.
function foto(clientUrl: string, url: string | null, largura: number): string {
    if (!url || !/^https:\/\//.test(url)) return '';
    const src = `${clientUrl}/_next/image?url=${encodeURIComponent(url)}&w=384&q=75`;
    return `<img src="${escapeHtml(src)}" width="${largura}" alt="" style="display:block;width:${largura}px;max-width:100%;height:auto;border-radius:12px;border:0">`;
}

export function montarReposicao(envio: EnvioReposicao, clientUrl: string, token: string) {
    const um = envio.itens.length === 1 ? envio.itens[0] : null;
    const assunto = um
        ? `Chegou reposição de ${um.nome} na cor ${um.cor}`
        : `Chegou reposição de ${envio.itens.length} peças que você já comprou`;

    const cartoes = envio.itens
        .map((i) => {
            const link = linkDoProduto(clientUrl, i.slug, i.cor);
            const img = foto(clientUrl, i.foto, 220);
            return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:#FAF6F2;border-radius:14px">
              <tr><td align="center" style="padding:18px 16px">
                ${img ? `<a href="${escapeHtml(link)}">${img}</a>` : ''}
                <p style="margin:12px 0 4px;font-size:15px;color:#18181b;font-weight:bold">
                  Chegou reposição de ${escapeHtml(i.nome)} na cor ${escapeHtml(i.cor)}
                </p>
                <a href="${escapeHtml(link)}" style="font-size:14px;color:#8C2F39;font-weight:bold;text-decoration:none">Ver ${escapeHtml(i.cor)} no site →</a>
              </td></tr>
            </table>`;
        })
        .join('');

    const html = emailLayout({
        preheader: um
            ? `A cor ${um.cor} voltou ao estoque.`
            : 'Peças que você já comprou voltaram ao estoque.',
        titulo: 'Chegou reposição 💛',
        corpo: `
      <p style="margin:0 0 18px">Oi, ${escapeHtml(primeiroNome(envio.nome))}! Voltou ao estoque o que você já levou:</p>
      ${cartoes}`,
        botao: um ? { texto: `Ver ${um.cor}`, url: escapeHtml(linkDoProduto(clientUrl, um.slug, um.cor)) } : undefined,
        descadastroUrl: escapeHtml(linkDescadastro(clientUrl, token)),
    });
    return { assunto, html };
}

export function montarLancamentos(cliente: Cliente, produtos: Lancamento[], clientUrl: string, token: string) {
    const celula = (p: Lancamento) => {
        const link = linkDoProduto(clientUrl, p.slug);
        const img = foto(clientUrl, p.foto, 230);
        return `<td width="50%" valign="top" style="padding:8px">
          <a href="${escapeHtml(link)}" style="text-decoration:none">${img}</a>
          <p style="margin:8px 0 2px;font-size:14px;line-height:1.35;color:#18181b">${escapeHtml(p.nome)}</p>
          <a href="${escapeHtml(link)}" style="font-size:13px;color:#8C2F39;font-weight:bold;text-decoration:none">Ver →</a>
        </td>`;
    };
    const linhas: string[] = [];
    for (let i = 0; i < produtos.length; i += 2) {
        linhas.push(`<tr>${celula(produtos[i])}${produtos[i + 1] ? celula(produtos[i + 1]) : '<td width="50%"></td>'}</tr>`);
    }

    const assunto = produtos.length === 1
        ? `Novidade da semana: ${produtos[0].nome}`
        : `Novidades da semana: ${produtos.length} lançamentos na Armmís`;
    const html = emailLayout({
        preheader: `${produtos.length === 1 ? 'Chegou peça nova' : `${produtos.length} peças novas`} no atacado esta semana.`,
        titulo: 'Novidades da semana ✨',
        corpo: `
      <p style="margin:0 0 14px">Oi, ${escapeHtml(primeiroNome(cliente.nome))}! Olha o que entrou na loja nos últimos dias:</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${linhas.join('')}</table>`,
        botao: { texto: 'Ver todos os lançamentos', url: `${clientUrl}/lancamentos` },
        descadastroUrl: escapeHtml(linkDescadastro(clientUrl, token)),
    });
    return { assunto, html };
}

async function enviar(para: string, assunto: string, html: string, token: string, rotulo: string) {
    try {
        await EmailClient.sendEmail({
            to: para,
            subject: assunto,
            html,
            headers: { 'List-Unsubscribe': `<${linkDescadastro(env.clientUrl, token)}>` },
        });
        return token;
    } catch (error) {
        console.error(`E-mail de ${rotulo} falhou (${para}):`, error);
        return null;
    }
}

export async function enviarReposicao(envio: EnvioReposicao): Promise<string | null> {
    const token = novoToken();
    const { assunto, html } = montarReposicao(envio, env.clientUrl, token);
    return enviar(envio.email, assunto, html, token, 'reposição');
}

export async function enviarLancamentos(cliente: Cliente, produtos: Lancamento[]): Promise<string | null> {
    const token = novoToken();
    const { assunto, html } = montarLancamentos(cliente, produtos, env.clientUrl, token);
    return enviar(cliente.email, assunto, html, token, 'novidades da semana');
}
