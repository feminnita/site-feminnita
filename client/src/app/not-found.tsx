"use client";

// 05/12/2026: endereço antigo (da Feminnita/Tray) que não existe mais caía na
// página de erro padrão do Next, em inglês. Cliente antiga achava que o site
// tinha caído ("o site voltou? ainda são vocês?"). Agora explica a troca de
// marca e oferece busca + atalhos. Continua respondendo 404 para o Google.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Header } from "../components/layout/Header";

// "/produto/pijama-feminino-diana" -> "pijama feminino diana"
function palavrasDoEndereco(caminho: string | null): string {
    if (!caminho) return "";
    const ultimo = caminho.split("/").filter(Boolean).pop() || "";
    return decodeURIComponent(ultimo)
        .replace(/\.(php|html?)$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\d+\b/g, "")
        .split(/\s+/)
        // a busca exige TODAS as palavras: 3 primeiras que dizem algo bastam
        // ("short doll plus"), o endereço inteiro quase nunca bate.
        .filter((w) => w.length > 2 && !["com", "para", "dos", "das"].includes(w.toLowerCase()))
        .slice(0, 3)
        .join(" ");
}

const ATALHOS = [
    { href: "/categoria/blusa", label: "Blusas" },
    { href: "/lancamentos", label: "Lançamentos" },
    { href: "/mais-vendidos", label: "Mais vendidos" },
    { href: "/produtos", label: "Todos os produtos" },
];

export default function NaoEncontrada() {
    const router = useRouter();
    const caminho = usePathname();
    const [busca, setBusca] = useState(() => palavrasDoEndereco(caminho));

    return (
        <div className="min-h-screen bg-white">
            <Header />
            <div className="container mx-auto max-w-xl px-4 py-12 text-center">
                <h1 className="mb-3 text-2xl font-light">
                    Essa página mudou de lugar
                </h1>
                <p className="mb-8 text-gray-600">
                    A Feminnita agora é <strong>Armmís</strong>: mesma loja, mesmo
                    atendimento, de cara nova. Procure a peça abaixo ou escolha um
                    atalho.
                </p>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        const q = busca.trim();
                        router.push(q ? `/busca?q=${encodeURIComponent(q)}` : "/produtos");
                    }}
                    className="mb-8 flex items-center gap-2 rounded-full border border-gray-300 px-4 py-1"
                >
                    <input
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        type="search"
                        placeholder="O que você está procurando?"
                        className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
                    />
                    <button
                        type="submit"
                        aria-label="Buscar"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-white"
                    >
                        <Search size={16} />
                    </button>
                </form>
                <div className="flex flex-wrap justify-center gap-3">
                    {ATALHOS.map((a) => (
                        <Link
                            key={a.href}
                            href={a.href}
                            className="rounded-full border border-black px-5 py-2 text-sm hover:bg-black hover:text-white"
                        >
                            {a.label}
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}
