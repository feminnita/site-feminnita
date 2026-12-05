"use client";

import { Header } from "@/src/components/layout/Header";
import { apiPost } from "@/src/services/api";
import Link from "next/link";
import { useEffect, useState } from "react";

// Link "Não quero mais receber novidades" dos e-mails de reposição e de
// lançamentos. Pede UM clique de confirmação em vez de descadastrar ao abrir:
// antivírus de e-mail costuma abrir os links sozinho, e isso tiraria da lista
// quem nunca pediu. Não afeta os e-mails do pedido (pagamento, envio).
export default function DescadastroPage() {
    const [token, setToken] = useState("");
    const [estado, setEstado] = useState<"pronto" | "enviando" | "feito" | "erro">("pronto");
    const [erro, setErro] = useState("");

    useEffect(() => {
        // Lido de window (e não pelo useSearchParams) para a página não exigir <Suspense>.
        setToken(new URLSearchParams(window.location.search).get("t") ?? "");
    }, []);

    const confirmar = async () => {
        setEstado("enviando");
        try {
            await apiPost("/api/store/newsletter/descadastro", { token });
            setEstado("feito");
        } catch (e) {
            setErro(e instanceof Error ? e.message : "Não foi possível cancelar agora.");
            setEstado("erro");
        }
    };

    return (
        <div className="min-h-screen bg-white">
            <Header />
            <main className="mx-auto max-w-md px-6 py-20 text-center">
                {estado === "feito" ? (
                    <>
                        <h1 className="mb-4 text-2xl font-light">Pronto, você saiu da lista</h1>
                        <p className="mb-8 text-gray-600">
                            Não vamos mais mandar e-mails de novidades. Os avisos dos seus pedidos (pagamento e envio) continuam chegando normalmente.
                        </p>
                        <Link href="/" className="text-sm font-semibold text-[#8C2F39] underline">
                            Voltar para a loja
                        </Link>
                    </>
                ) : (
                    <>
                        <h1 className="mb-4 text-2xl font-light">Não quer mais receber novidades?</h1>
                        <p className="mb-8 text-gray-600">
                            Você deixa de receber os e-mails de reposição e de lançamentos da Armmís.
                        </p>
                        {!token ? (
                            <p className="text-sm text-red-600">Link incompleto. Abra de novo pelo botão do e-mail.</p>
                        ) : (
                            <button
                                type="button"
                                onClick={confirmar}
                                disabled={estado === "enviando"}
                                className="rounded-xl bg-[#8C2F39] px-8 py-3 text-sm font-bold text-white disabled:opacity-60"
                            >
                                {estado === "enviando" ? "Cancelando…" : "Sim, não quero mais receber"}
                            </button>
                        )}
                        {estado === "erro" && <p className="mt-4 text-sm text-red-600">{erro}</p>}
                    </>
                )}
            </main>
        </div>
    );
}
