// 17/12 (auditoria, item 5): na página do produto a foto principal aparecia em
// branco no primeiro instante, até a foto grande chegar. Agora uma miniatura de
// 64 px (≈1 KB) vem DENTRO do HTML e aparece borrada na hora; a foto grande
// entra por cima quando chega.
//
// Roda só no servidor. A miniatura sai do próprio otimizador de imagens do site
// e fica no cache por 1 ano (a URL de cada foto no R2 nunca muda de conteúdo).
// Se algo falhar, a foto fica sem prévia, como antes — nunca trava a página.
const SITE = "https://www.armmis.com.br";

async function umaBorrada(url: string): Promise<string | null> {
    try {
        const r = await fetch(`${SITE}/_next/image?url=${encodeURIComponent(url)}&w=64&q=75`, {
            headers: { Accept: "image/webp" },
            next: { revalidate: 31536000 },
            signal: AbortSignal.timeout(1500),
        });
        if (!r.ok) return null;
        const tipo = r.headers.get("content-type") || "image/webp";
        if (!tipo.startsWith("image/")) return null;
        const b64 = Buffer.from(await r.arrayBuffer()).toString("base64");
        return `data:${tipo};base64,${b64}`;
    } catch {
        return null;
    }
}

// Primeira foto do produto e a primeira de cada cor (as que podem abrir a página).
export async function fotosBorradas(
    images: string[] = [],
    colorImages: Record<string, string[]> = {},
): Promise<Record<string, string>> {
    const urls = [...new Set([images[0], ...Object.values(colorImages).map((l) => l?.[0])].filter(Boolean) as string[])].slice(0, 20);
    const pares = await Promise.all(urls.map(async (u) => [u, await umaBorrada(u)] as const));
    return Object.fromEntries(pares.filter(([, b]) => b)) as Record<string, string>;
}
