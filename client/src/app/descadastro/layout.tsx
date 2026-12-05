import type { Metadata } from "next";

// Página de link pessoal: fora do Google.
export const metadata: Metadata = {
    title: "Descadastro de e-mails",
    robots: { index: false, follow: false },
};

export default function DescadastroLayout({ children }: { children: React.ReactNode }) {
    return children;
}
