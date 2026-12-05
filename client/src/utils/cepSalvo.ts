// 02/12: o CEP digitado no carrinho para calcular o frete vai junto para o
// checkout, já preenchido. Fica só no navegador da cliente (sem login).
const CHAVE = "armmis:cep";

export function lerCepSalvo(): string {
    if (typeof window === "undefined") return "";
    try {
        const cep = (localStorage.getItem(CHAVE) || "").replace(/\D/g, "");
        return cep.length === 8 ? cep : "";
    } catch {
        return "";
    }
}

export function salvarCep(cep: string): void {
    if (typeof window === "undefined") return;
    try {
        const d = cep.replace(/\D/g, "");
        if (d.length === 8) localStorage.setItem(CHAVE, d);
    } catch {
        // navegador sem armazenamento: o checkout só não vem preenchido
    }
}
