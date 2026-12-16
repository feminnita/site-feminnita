import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Trocas e Devoluções",
  description:
    "Política de trocas e devoluções da Armmís — venda no atacado para revendedoras.",
};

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
            Trocas e Devoluções
          </h2>

          <div className="space-y-6 text-base leading-relaxed text-gray-700">
            <p>
              <strong>Compras no varejo</strong> (abaixo de R$ 199): você tem{" "}
              <strong>7 dias</strong>, a partir do recebimento, para desistir da
              compra, conforme o Código de Defesa do Consumidor (art. 49). A peça
              deve voltar <strong>sem uso e com a etiqueta</strong>.
            </p>
            <p>
              <strong>Compras no atacado</strong> (a partir de R$ 199, para
              revenda): <strong>não há direito de arrependimento</strong>, porque a
              compra é para revenda e não para uso próprio, e{" "}
              <strong>não é oferecida a devolução</strong> de mercadoria que não
              tenha sido vendida. Nesses casos, a troca segue as regras abaixo.
            </p>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Quando a troca é possível
              </h3>
              <p>A troca é aceita apenas em duas situações:</p>
              <ol className="mt-3 list-decimal space-y-3 pl-5">
                <li>
                  <strong>Erro no envio</strong> (chegou quantidade, tamanho ou cor
                  diferente do pedido): avise em até <strong>3 dias úteis</strong>{" "}
                  após o recebimento, enviando foto da embalagem e das peças.
                </li>
                <li>
                  <strong>Defeito de fabricação:</strong> a peça deve estar{" "}
                  <strong>sem uso, com etiqueta</strong>, acompanhada de foto que
                  mostre o defeito.
                </li>
              </ol>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                O que não é trocado
              </h3>
              <p>
                <strong>Não fazemos troca de tamanho ou de cor por escolha</strong>{" "}
                (por exemplo, a peça certa que não serviu ou a cor que não agradou).
                Peças <strong>usadas, lavadas ou sem etiqueta</strong> não são
                trocadas. No atacado, também não há troca por arrependimento nem
                devolução de mercadoria não vendida.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Frete
              </h3>
              <p>
                Nos casos de <strong>defeito de fabricação</strong> ou{" "}
                <strong>erro no envio</strong>, o frete de volta e o reenvio da
                peça são <strong>por nossa conta</strong>.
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
