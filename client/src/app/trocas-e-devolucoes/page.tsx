import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Devoluções",
  description:
    "Política de devolução da Armmís — atacado só por defeito; varejo por defeito ou desistência.",
};

// 16/12 Chris: "Não existe troca, existe devolução, no atacado só por defeito,
// no varejo defeito e desistência".
export default function TrocasEDevolucoesPage() {
  return (
    <div className="min-h-screen bg-[#F5F5F5] px-4 py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <Link href="/">
            <h1 className="text-3xl font-bold tracking-widest text-[#1A1A1A]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-armmis.png" alt="Armmís" width={980} height={219} className="mx-auto h-8 w-auto" />
            </h1>
          </Link>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
          <h2 className="mb-6 border-b border-gray-100 pb-4 text-2xl font-light text-[#1A1A1A]">
            Devoluções
          </h2>

          <div className="space-y-6 text-base leading-relaxed text-gray-700">
            <p>
              <strong>Não fazemos troca.</strong> Quando a peça volta, é uma{" "}
              <strong>devolução</strong>, e o valor dela é devolvido.
            </p>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Compras no atacado (a partir de R$ 199, para revenda)
              </h3>
              <p>
                {/* 16/12 Chris: "normalmente são 7 dias contado do recebimento". */}
                Devolução <strong>somente por defeito de fabricação</strong>, avisado em
                até <strong>7 dias depois do recebimento</strong>. Não há
                devolução por desistência nem de mercadoria que não foi vendida.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Compras no varejo (abaixo de R$ 199)
              </h3>
              <ol className="mt-1 list-decimal space-y-3 pl-5">
                <li>
                  <strong>Defeito de fabricação.</strong>
                </li>
                <li>
                  <strong>Desistência:</strong> até <strong>7 dias</strong> depois do
                  recebimento, conforme o Código de Defesa do Consumidor (art. 49).
                </li>
              </ol>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Condições
              </h3>
              <p>
                A peça deve voltar <strong>sem uso, sem lavar e com a etiqueta</strong>.
                No caso de defeito, envie uma foto que mostre o defeito.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Frete
              </h3>
              <p>
                O frete de volta da devolução é <strong>por nossa conta</strong>.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Reembolso
              </h3>
              <p>
                {/* 16/12 Chris: "o prazo de reembolso é após o retorno do produto 2 dias depois". */}
                O dinheiro é devolvido em até <strong>2 dias depois que a peça
                chega de volta</strong>, na mesma forma de pagamento da compra.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Como solicitar
              </h3>
              <p>
                Fale com o nosso atendimento pelo WhatsApp{" "}
                <a
                  href="https://wa.me/5522992810707"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#000000] hover:underline"
                >
                  (22) 99281-0707
                </a>{" "}
                ou pelo e-mail{" "}
                <a
                  href="mailto:armmismoda@gmail.com"
                  className="text-[#000000] hover:underline"
                >
                  armmismoda@gmail.com
                </a>
                . Atendimento de segunda a quinta, das 8h às 17h, e sexta, das 8h
                às 16h.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center">
          <Link href="/" className="text-sm text-gray-400 hover:text-gray-600">
            ← Voltar para a loja
          </Link>
        </p>
      </div>
    </div>
  );
}
