/**
 * Nome da cor para MOSTRAR na tela (16/12, auditoria).
 *
 * O nome gravado vem do Bling ("ONÇACINZA", "Pretoavião", "OffWhite") e é a
 * chave que liga a cor ao estoque e às fotos — por isso não muda no banco.
 * Aqui ele só é separado em palavras conhecidas e escrito com a primeira letra
 * maiúscula: "ONÇACINZA" → "Onça Cinza", "Vermelhocompreto" → "Vermelho com Preto".
 * Se o nome não se divide inteiro em palavras conhecidas, fica como veio
 * (só com a caixa arrumada) — nunca se inventa um nome.
 */

// palavra (minúscula, como aparece colada) → como mostrar
const PALAVRAS: Record<string, string> = {
    abacaxi: "Abacaxi", abstrato: "Abstrato", agua: "Água", água: "Água", amarelo: "Amarelo",
    avião: "Avião", aviao: "Avião", azul: "Azul", balão: "Balão", bege: "Bege", beg: "Bege",
    biquíni: "Biquíni", borboleta: "Borboleta", br: "Branco", branco: "Branco", branca: "Branca",
    capivara: "Capivara", carneiro: "Carneiro", cereja: "Cereja", cinza: "Cinza", claro: "Claro",
    coala: "Coala", com: "com", cora: "Coração", coração: "Coração", coral: "Coral",
    esquilo: "Esquilo", espaço: "Espaço", estrela: "Estrela", flor: "Flor", floral: "Floral",
    flores: "Flores", folha: "Folha", folhas: "Folhas", frozen: "Frozen", gata: "Gata",
    jaipur: "Jaipur", laranja: "Laranja", letras: "Letras", li: "Lilás", lilas: "Lilás",
    lilás: "Lilás", limão: "Limão", love: "Love", manteiga: "Manteiga", marinho: "Marinho",
    marrom: "Marrom", militar: "Militar", mousse: "Mousse", nuvem: "Nuvem", off: "Off",
    onça: "Onça", onçinha: "Onçinha", ovelha: "Ovelha", panda: "Panda", pantera: "Pantera",
    pato: "Pato", pink: "Pink", poa: "Poá", poá: "Poá", pr: "Preto", preta: "Preta",
    preto: "Preto", romance: "Romance", rosa: "Rosa", royal: "Royal", rubi: "Rubi", rubro: "Rubro",
    salmao: "Salmão", salmão: "Salmão", terra: "Terra", tigre: "Tigre", tribal: "Tribal",
    tropical: "Tropical", tulipa: "Tulipa", urso: "Urso", verd: "Verde", verde: "Verde",
    verm: "Vermelho", vermelho: "Vermelho", vinho: "Vinho", white: "White", xadrez: "Xadrez",
};

// Divide `s` inteiro em palavras conhecidas, com o MENOR número de pedaços
// (assim "PRETO" fica "Preto", e não "Pr" + algo). null = não dá para dividir.
function dividir(s: string): string[] | null {
    const n = s.length;
    const melhor: (string[] | null)[] = Array(n + 1).fill(null);
    melhor[0] = [];
    for (let i = 0; i < n; i++) {
        const atual = melhor[i];
        if (!atual) continue;
        for (let j = i + 1; j <= n; j++) {
            const w = PALAVRAS[s.slice(i, j)];
            if (!w) continue;
            const cand = [...atual, w];
            if (!melhor[j] || cand.length < melhor[j]!.length) melhor[j] = cand;
        }
    }
    return melhor[n];
}

const caixa = (w: string) => (w ? w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1).toLocaleLowerCase("pt-BR") : w);

export function nomeCor(cor: string | null | undefined): string {
    if (!cor) return "";
    const partes = cor.trim().split(/[\s_]+/).filter(Boolean);
    const saida: string[] = [];
    for (const parte of partes) {
        // "PretoCoala" → ["Preto", "Coala"] antes de procurar no dicionário.
        const pedacos = parte.split(/(?<=[a-zà-ú])(?=[A-ZÀ-Ú])/);
        for (const p of pedacos) {
            const div = dividir(p.toLocaleLowerCase("pt-BR"));
            // Sem divisão (ex.: "Arco-íris"): fica como veio, só com a caixa arrumada.
            saida.push(...(div ?? [caixa(p)]));
        }
    }
    return saida.join(" ");
}

// 16/12 (auditoria): na busca por cor ("onça", "marrom"), o card já abre na
// foto da cor buscada. Devolve a cor do produto que mais casa com as palavras
// da busca (sem acento, contando o nome legível: "ONÇACINZA" = "onca cinza").
export function corDaBusca(cores: string[] | null | undefined, busca: string | null | undefined): string | undefined {
    if (!cores?.length || !busca?.trim()) return undefined;
    const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const palavras = sem(busca).split(/\s+/).filter((w) => w.length >= 3);
    let melhor: string | undefined;
    let pontos = 0;
    for (const c of cores) {
        const nome = `${sem(c)} ${sem(nomeCor(c))}`;
        const p = palavras.filter((w) => nome.includes(w)).length;
        if (p > pontos) { pontos = p; melhor = c; }
    }
    return melhor;
}
