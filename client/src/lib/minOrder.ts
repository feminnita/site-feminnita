// A partir de quanto (somando pelo preço de atacado) o carrinho sai no ATACADO;
// abaixo sai no varejo (30/11/2026 — deixou de ser pedido mínimo). Tem de ser o
// mesmo site_settings.min_order que o servidor lê (padrão 199). Hoje é uma
// constante fixa; idealmente vira um setting lido da API.
export const MIN_ORDER = 199;

const BRL = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
});

// Formata em Real no padrão pt-BR: 1234.5 => "R$ 1.234,50".
export function formatBRL(value: number): string {
    return BRL.format(Number.isFinite(value) ? value : 0);
}

// "R$ 199" (sem os centavos zerados) — o texto curto que vai no card e no produto.
export const MIN_ORDER_LABEL = formatBRL(MIN_ORDER).replace(/,00$/, "");
