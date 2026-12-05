import * as EmailClient from '../resend/Clients';
import { emailLayout } from './layout';
import { env } from '../../config/env';
import type { OrderEmailData } from './types';
import * as SiteSettingsRepository from '../../repository/SiteSettings.Repository';
import * as OrderRepository from '../../repository/Order.Repository';
import { prazoPorExtenso } from '../../domain/CupomDoCarrinho';

/**
 * Romaneio: a copia do que a cliente comprou, item a item.
 *
 * As revendedoras usam isto para saber o preco de cada peca na hora de cobrar
 * a cliente delas. Ate 06/10/2026 os e-mails so traziam numero e total, e elas
 * pediam o romaneio a Chris por WhatsApp. Vai no "Recebemos seu pedido" (PIX e
 * boleto, na hora da compra) e no "Pagamento confirmado" (todo mundo, inclusive
 * cartao, que nao recebe o primeiro). Se a leitura falhar, o e-mail sai sem a
 * tabela — o pior e-mail e o que nao sai.
 */
export async function romaneio(orderNumber: string): Promise<string> {
    try {
        const achado = await OrderRepository.findOrderWithItemsByNumber(orderNumber);
        if (!achado || achado.items.length === 0) return '';
        const { order, items } = achado;
        const celula = 'padding:8px 6px;border-bottom:1px solid #eeeeee;font-size:13px;color:#18181b;vertical-align:top';
        // Foto pelo otimizador do site: o original no R2 tem ~2 MB, e 24 itens
        // dariam ~47 MB de e-mail. Reduzida a 128px fica com ~4 KB e sai em JPEG
        // para quem nao aceita webp (Outlook). So nome nao basta para a
        // revendedora reconhecer a peca — por isso foto e codigo do SKU.
        const foto = (url: string | null) =>
            url && /^https:\/\//.test(url)
                ? `<img src="${escapeHtml(`${env.clientUrl}/_next/image?url=${encodeURIComponent(url)}&w=128&q=75`)}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;object-fit:cover;border-radius:8px;border:0">`
                : '';
        const linhas = items.map((i) => {
            const variacao = [i.color, i.size ? `Tam. ${i.size}` : ''].filter(Boolean).join(' · ');
            const img = foto(i.productImage);
            return `<tr>
                <td style="${celula}">
                  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                    ${img ? `<td style="padding:0 10px 0 0;vertical-align:top">${img}</td>` : ''}
                    <td style="vertical-align:top;font-size:13px;color:#18181b">
                      ${escapeHtml(i.productName)}
                      ${i.reference ? `<br><span style="font-family:monospace;font-size:12px;font-weight:bold;color:#8C2F39">Ref: ${escapeHtml(i.reference)}</span>` : ''}
                      ${variacao ? `<br><span style="color:#71717a;font-size:12px">${escapeHtml(variacao)}</span>` : ''}
                    </td>
                  </tr></table>
                </td>
                <td style="${celula};text-align:center">${i.quantity}</td>
                <td style="${celula};text-align:right;white-space:nowrap">${formatBRL(i.unitPrice)}</td>
                <td style="${celula};text-align:right;white-space:nowrap">${formatBRL(i.totalPrice)}</td>
            </tr>`;
        }).join('');
        const pecas = items.reduce((s, i) => s + i.quantity, 0);
        const desconto = Number(order.discount ?? 0);
        const linhaTotal = (rotulo: string, valor: string, forte = false) =>
            `<tr><td colspan="3" style="padding:6px;font-size:13px;color:${forte ? '#18181b' : '#71717a'};text-align:right;${forte ? 'font-weight:bold' : ''}">${rotulo}</td>
                 <td style="padding:6px;font-size:13px;text-align:right;white-space:nowrap;${forte ? 'font-weight:bold;color:#8C2F39' : 'color:#18181b'}">${valor}</td></tr>`;
        return `<p style="margin:24px 0 8px;font-size:15px;font-weight:bold;color:#18181b">Romaneio do pedido ${escapeHtml(order.orderNumber)}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
              <tr>
                <th style="padding:6px;font-size:12px;color:#71717a;text-align:left;border-bottom:2px solid #e4e4e7">Produto</th>
                <th style="padding:6px;font-size:12px;color:#71717a;text-align:center;border-bottom:2px solid #e4e4e7">Qtd</th>
                <th style="padding:6px;font-size:12px;color:#71717a;text-align:right;border-bottom:2px solid #e4e4e7">Unit.</th>
                <th style="padding:6px;font-size:12px;color:#71717a;text-align:right;border-bottom:2px solid #e4e4e7">Total</th>
              </tr>
              ${linhas}
              ${linhaTotal(`Subtotal (${pecas} ${pecas === 1 ? 'peça' : 'peças'})`, formatBRL(order.subtotal))}
              ${desconto > 0 ? linhaTotal('Desconto', `− ${formatBRL(String(desconto))}`) : ''}
              ${linhaTotal(`Frete${order.shippingMethod ? ` (${escapeHtml(order.shippingMethod)})` : ''}`, formatBRL(String(order.shippingCost ?? 0)))}
              ${linhaTotal('Total', formatBRL(order.total), true)}
            </table>`;
    } catch (error) {
        console.error(`Romaneio fora do e-mail (${orderNumber}):`, error);
        return '';
    }
}

/**
 * Convite do Grupo VIP, para quem JA comprou.
 *
 * Ate 06/10/2026 o convite ficava no popup que abre 12s depois da cliente
 * chegar, com o titulo "As promocoes saem no grupo antes do site" — tirava do
 * site quem ainda estava escolhendo. Depois de pago, o convite nao custa venda
 * e traz a cliente de volta. O link e o mesmo do site_settings (grupo_vip):
 * venceu, troca la e vale aqui tambem. Se a leitura falhar, o e-mail sai sem o
 * bloco — nunca deixa de sair por causa dele.
 */
async function blocoGrupoVip(): Promise<string> {
    try {
        const row = await SiteSettingsRepository.findByKey('grupo_vip');
        const url = String((row?.value as { url?: string } | undefined)?.url ?? '');
        if (!/^https:\/\/chat\.whatsapp\.com\//.test(url)) return '';
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                   style="margin:20px 0 0;background:#EEF9F2;border-radius:12px">
              <tr><td style="padding:16px 18px;font-size:14px;color:#18181b">
                <strong>Grupo VIP de revendedoras 💚</strong><br>
                <span style="color:#52525b">Novidades e promoções de atacado no nosso grupo do WhatsApp.</span><br>
                <a href="${escapeHtml(url)}" style="display:inline-block;margin-top:10px;color:#128C4A;font-weight:bold;text-decoration:none">Entrar no Grupo VIP →</a>
              </td></tr>
            </table>`;
    } catch (error) {
        console.error('Grupo VIP fora do e-mail (falha ao ler site_settings):', error);
        return '';
    }
}

function formatBRL(value: string): string {
    return `R$ ${Number(value).toFixed(2).replace('.', ',')}`;
}

// Aceita nulo de proposito. Em 27/09/2026 um item de carrinho sem `size`
// derrubou o e-mail inteiro com "Cannot read properties of undefined", e o job
// so marca como enviado quando o envio da certo — entao a cliente ficava presa
// na fila, selecionada de hora em hora, sem nunca receber nada. Campo faltando
// tem que virar texto vazio, nao excecao: o pior e-mail e o que nao sai.
export function escapeHtml(value: string | null | undefined): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// Destaque do número do pedido e do total. São os dois dados que a cliente
// procura quando abre o e-mail — soltos no meio do texto, ela tem que caçar.
function resumoDoPedido(numero: string, total: string): string {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                   style="margin:20px 0;background:#FAF6F2;border-radius:12px">
              <tr>
                <td style="padding:16px 18px;font-size:14px;color:#71717a">Pedido</td>
                <td style="padding:16px 18px;font-size:14px;color:#18181b;font-weight:bold;text-align:right">${numero}</td>
              </tr>
              <tr>
                <td style="padding:0 18px 16px;font-size:14px;color:#71717a">Total</td>
                <td style="padding:0 18px 16px;font-size:16px;color:#8C2F39;font-weight:bold;text-align:right">${formatBRL(total)}</td>
              </tr>
            </table>`;
}

export async function sendOrderReceived(data: OrderEmailData) {
    try {
        const tabela = await romaneio(data.orderNumber);
        await EmailClient.sendEmail({
            to: data.customerEmail,
            subject: `🧾 Recebemos seu pedido ${data.orderNumber}`,
            html: emailLayout({
                preheader: `Pedido ${data.orderNumber} recebido — falta só o pagamento.`,
                titulo: 'Recebemos seu pedido',
                corpo: `
      <p style="margin:0 0 6px">Oi, ${escapeHtml(data.customerName)}! 💛</p>
      <p style="margin:0">Seu pedido chegou aqui e está esperando o pagamento.</p>
      ${resumoDoPedido(data.orderNumber, data.total)}
      <p style="margin:0;font-size:14px;color:#71717a">
        Assim que o pagamento cair, a gente te avisa por aqui. ✅
      </p>
      ${tabela}`,
                botao: { texto: 'Ver meu pedido', url: `${env.clientUrl}/minha-conta` },
            }),
        })
    } catch (error) {
        console.error(`E-mail "pedido recebido" falhou (${data.orderNumber}): `, error)
    }
}

export async function sendPaymentConfirmed(data: OrderEmailData) {
    try {
        const tabela = await romaneio(data.orderNumber);
        const grupoVip = await blocoGrupoVip();
        await EmailClient.sendEmail({
            to: data.customerEmail,
            subject: `✅ Pagamento confirmado — ${data.orderNumber}`,
            html: emailLayout({
                preheader: `Pagamento do pedido ${data.orderNumber} confirmado. Já estamos separando.`,
                titulo: 'Pagamento confirmado!',
                corpo: `
      <p style="margin:0 0 6px">Oba, ${escapeHtml(data.customerName)}! 🎉</p>
      <p style="margin:0">O pagamento caiu e já estamos separando suas peças.</p>
      ${resumoDoPedido(data.orderNumber, data.total)}
      <p style="margin:0;font-size:14px;color:#71717a">
        📦 Assim que despachar, você recebe o código de rastreio por aqui.
      </p>
      ${tabela}
      ${grupoVip}`,
                botao: { texto: 'Acompanhar pedido', url: `${env.clientUrl}/minha-conta` },
            }),
        });
    } catch (error) {
        console.error(`E-mail "pagamento confirmado" falhou (${data.orderNumber}):`, error);
    }
}

export async function sendOrderShipped(data: OrderEmailData & { trackingCode?: string | null }) {
    try {
        await EmailClient.sendEmail({
            to: data.customerEmail,
            subject: `🚚 Seu pedido ${data.orderNumber} está a caminho`,
            html: emailLayout({
                preheader: data.trackingCode
                    ? `Pedido ${data.orderNumber} despachado. Rastreio: ${data.trackingCode}`
                    : `Pedido ${data.orderNumber} despachado.`,
                titulo: 'Seu pedido saiu para entrega',
                corpo: `
      <p style="margin:0 0 6px">Boa notícia, ${escapeHtml(data.customerName)}! 🚚</p>
      <p style="margin:0 0 4px">O pedido <strong>${data.orderNumber}</strong> já está a caminho.</p>
      ${data.trackingCode
                        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                                  style="margin:20px 0;background:#FAF6F2;border-radius:12px">
                             <tr><td style="padding:16px 18px;text-align:center">
                               <div style="font-size:13px;color:#71717a;margin-bottom:6px">Código de rastreio</div>
                               <div style="font-size:18px;color:#18181b;font-weight:bold;letter-spacing:1px">${escapeHtml(data.trackingCode)}</div>
                             </td></tr>
                           </table>`
                        : '<p style="margin:16px 0 0;font-size:14px;color:#71717a">O código de rastreio aparece na sua conta assim que a transportadora liberar.</p>'
                    }`,
                botao: { texto: 'Acompanhar entrega', url: `${env.clientUrl}/minha-conta` },
            }),
        });
    } catch (error) {
        console.error(`E-mail "pedido a caminho" falhou (${data.orderNumber}):`, error);
    }
}

export async function sendWelcome(data: { customerName: string; customerEmail: string }) {
    try {
        await EmailClient.sendEmail({
            to: data.customerEmail,
            subject: '💛 Bem-vinda à Armmís!',
            html: emailLayout({
                preheader: 'Sua conta está pronta. Pedido mínimo de R$ 199, no atacado.',
                titulo: 'Que bom ter você com a gente',
                corpo: `
      <p style="margin:0 0 6px">Oi, ${escapeHtml(data.customerName)}! 💛</p>
      <p style="margin:0 0 18px">Sua conta na Armmís está criada e pronta para usar.</p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="background:#FAF6F2;border-radius:12px">
        <tr><td style="padding:18px">
          <p style="margin:0 0 12px;font-size:14px;color:#3f3f46">
            🛍️ <strong>Pedido mínimo de R$ 199</strong> — trabalhamos no atacado.
          </p>
          <p style="margin:0 0 12px;font-size:14px;color:#3f3f46">
            💳 <strong>Pagamento</strong> no Pix ou cartão de crédito.
          </p>
          <p style="margin:0;font-size:14px;color:#3f3f46">
            💬 <strong>Atendimento</strong> de segunda a sexta, das 8h às 17h.
          </p>
        </td></tr>
      </table>`,
                botao: { texto: 'Ver as peças', url: `${env.clientUrl}/produtos` },
                rodapeExtra: 'Qualquer dúvida, é só chamar. A gente responde rápido. 😊',
            }),
        });
    } catch (error) {
        console.error(`E-mail de boas-vindas falhou (${data.customerEmail}):`, error);
    }
}

export async function sendPasswordReset(data: { customerName: string; customerEmail: string; resetUrl: string }) {
    try {
        await EmailClient.sendEmail({
            to: data.customerEmail,
            // Sem emoji no assunto: e-mail de senha precisa parecer oficial, não
            // promocional. Emoji aqui atrapalha a confiança e ajuda a cair no spam.
            subject: 'Redefinir sua senha — Armmís',
            html: emailLayout({
                preheader: 'Link para criar uma nova senha. Vale por 30 minutos.',
                titulo: 'Criar uma nova senha',
                corpo: `
      <p style="margin:0 0 6px">Oi, ${escapeHtml(data.customerName)}!</p>
      <p style="margin:0">
        Recebemos um pedido para redefinir a senha da sua conta.
        O botão abaixo vale por <strong>30 minutos</strong>.
      </p>`,
                botao: { texto: 'Criar nova senha', url: data.resetUrl },
                rodapeExtra: 'Se não foi você quem pediu, ignore este e-mail — sua senha continua a mesma.',
            }),
        });
    } catch (error) {
        console.error(`E-mail de reset falhou (${data.customerEmail}):`, error);
    }
}

// Lembrete de carrinho abandonado. Tom de recado, nao de cobranca: a pessoa nao
// deve nada, so parou no meio.
//
// Quem ja e cliente recebe so o recado: desconto para quem ja ia comprar so
// tira margem. Quem NUNCA comprou recebe 5% (desde 15/10/2026, decisao da
// Chris): sem desconto, de 29 lembretes so 1 voltou. O prazo do e-mail e o do
// cupom no banco — o checkout recusa depois dele, entao a promessa e real.
export async function sendAbandonedCart(data: {
    customerName: string;
    customerEmail: string;
    items: { name: string; size: string; color?: string; quantity: number }[];
    cartUrl: string;
    desconto?: { codigo: string; percentual: number; ate: Date };
    // Gerou pedido e o pagamento nao foi concluido (cartao recusado, Pix ou
    // boleto vencido): o texto fala disso em vez de "parou no meio do caminho".
    pagamentoNaoConcluido?: boolean;
}): Promise<boolean> {
    try {
        const pecas = data.items.reduce((t, i) => t + (i.quantity || 0), 0);
        const naoPago = !!data.pagamentoNaoConcluido;
        const d = data.desconto;
        const prazo = d ? prazoPorExtenso(d.ate) : '';

        const linhas = data.items
            .slice(0, 8)
            .map(
                (i) => `<tr>
                    <td style="padding:11px 0;border-bottom:1px solid #f4f4f5;font-size:14px;color:#3f3f46">
                      <strong style="color:#18181b">${escapeHtml(i.name)}</strong><br>
                      <span style="font-size:13px;color:#71717a">${escapeHtml(i.size)}${i.color ? ' · ' + escapeHtml(i.color) : ''}</span>
                    </td>
                    <td style="padding:11px 0;border-bottom:1px solid #f4f4f5;font-size:14px;color:#71717a;text-align:right;white-space:nowrap">
                      ${i.quantity}x
                    </td>
                  </tr>`,
            )
            .join('');

        const aMais =
            data.items.length > 8
                ? `<tr><td colspan="2" style="padding:11px 0;font-size:13px;color:#71717a">e mais ${data.items.length - 8} item(ns)…</td></tr>`
                : '';

        const presente = d
            ? `
      <div style="background:#FAF6F2;border:1px dashed #8C2F39;border-radius:12px;padding:20px 16px;text-align:center;margin:0 0 22px">
        <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8C2F39;font-weight:700">Presente de primeira compra</div>
        <div style="font-size:40px;font-weight:800;color:#8C2F39;line-height:1.1;margin:6px 0">${d.percentual}% OFF</div>
        <div style="font-size:15px;color:#3f3f46">+ 5% pagando no Pix = <strong>${d.percentual + 5}% de desconto nas peças</strong></div>
        <div style="font-size:13px;color:#71717a;margin-top:12px;line-height:1.5">
          Entra sozinho no checkout — é só finalizar.<br>
          Vale até <strong style="color:#18181b">${prazo}</strong> · código <strong style="color:#18181b">${d.codigo}</strong>
        </div>
      </div>`
            : '';

        const corpo = `
      <p style="margin:0 0 6px">Oi, ${escapeHtml(data.customerName)}! 💛</p>
      <p style="margin:0 0 20px">
        ${naoPago
            ? 'O pagamento do seu pedido não foi concluído (o Pix ou o boleto venceu, ou o cartão não passou), mas as suas peças continuam guardadas.'
            : `Você escolheu ${pecas === 1 ? 'uma peça' : `${pecas} peças`} e parou no meio do caminho.`}
        ${d
            ? 'Como é a sua primeira compra com a gente, separamos um desconto para você finalizar:'
            : 'Guardamos tudo para você — está aqui, do jeitinho que ficou:'}
      </p>
      ${presente}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:4px">
        ${linhas}${aMais}
      </table>

      <p style="margin:22px 0 0;font-size:14px;color:#71717a">
        🚚 Enviamos para todo o Brasil · pedido mínimo de R$ 199
      </p>`;

        await EmailClient.sendEmail({
            to: data.customerEmail,
            subject: d
                ? `💛 Seu carrinho ganhou ${d.percentual}% OFF (no Pix são ${d.percentual + 5}%)`
                : naoPago
                    ? '🛍️ Seu pagamento não foi concluído — suas peças continuam no carrinho'
                    : '🛍️ Suas peças ainda estão no carrinho',
            html: emailLayout({
                preheader: d
                    ? `Desconto de primeira compra para finalizar suas peças. Vale só até ${prazo}.`
                    : `${pecas === 1 ? 'Uma peça guardada' : `${pecas} peças guardadas`} esperando você finalizar.`,
                titulo: d ? `Ganhou ${d.percentual}% para finalizar` : 'Seu carrinho está te esperando',
                corpo,
                botao: {
                    texto: d ? `Finalizar com ${d.percentual}% OFF` : 'Voltar para o carrinho',
                    url: data.cartUrl,
                },
                rodapeExtra: d
                    ? 'Desconto de primeira compra, válido uma vez, no pedido mínimo de R$ 199. Já finalizou? Pode ignorar este e-mail. 😊'
                    : 'Já finalizou? Pode ignorar este e-mail. 😊',
            }),
        });
        return true;
    } catch (error) {
        console.error(`E-mail de carrinho abandonado falhou (${data.customerEmail}):`, error);
        return false;
    }
}
