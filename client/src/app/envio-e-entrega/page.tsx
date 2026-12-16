import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Envio e Entrega",
  description:
    "Como funciona o envio e a entrega dos pedidos Armmís — frete por CEP, Correios e transportadora.",
};

export default function EnvioEEntregaPage() {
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
            Envio e Entrega
          </h2>

          <div className="space-y-6 text-base leading-relaxed text-gray-700">
            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Varejo e atacado
              </h3>
              <p>
                Compre a partir de 1 peça. Abaixo de <strong>R$ 199</strong> vale
                o preço de varejo; de R$ 199 para cima, somando as peças pelo
                preço de atacado, todo o pedido sai no preço de atacado.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Formas de envio
              </h3>
              <p>
                Enviamos para todo o Brasil por <strong>Correios</strong> e por{" "}
                <strong>transportadora</strong>. A opção disponível depende do
                CEP de entrega.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Frete
              </h3>
              <p>
                O valor do frete é <strong>calculado por CEP</strong>. Ao informar
                o seu CEP no checkout, o sistema mostra as opções de envio, o
                custo e o <strong>prazo estimado de entrega</strong> antes de você
                confirmar o pedido.
              </p>
              <p className="mt-2">
                O frete é pago pela cliente em <strong>qualquer valor de pedido</strong>,
                inclusive a partir de R$ 199. Não trabalhamos com frete grátis.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Prazo de entrega
              </h3>
              <p>
                Depois que o pagamento é confirmado, postamos o seu pedido em{" "}
                <strong>até 1 dia útil</strong>. O prazo que aparece quando você
                calcula o CEP é <strong>só o do transporte</strong>, contado a
                partir da postagem. O prazo total é 1 dia útil de postagem mais o
                transporte.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Retirada grátis em Nova Friburgo – RJ
              </h3>
              <p>
                Se preferir, retire o pedido sem custo na nossa fábrica:{" "}
                <strong>Avenida Hamburgo, 323 — Mury, Nova Friburgo – RJ</strong>,
                de segunda a quinta, das 8h às 17h, e na sexta, das 8h às 12h. Escolha &quot;Retirar na
                fábrica&quot; no checkout e avise pelo WhatsApp o horário em que
                vai buscar. Na retirada o pedido não é enviado: você busca
                pessoalmente.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Desconto no Pix
              </h3>
              <p>
                No Pix você tem <strong>5% de desconto sobre o valor das peças</strong>.
                O desconto não vale sobre o frete.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Ao receber
              </h3>
              <p>
                Confira a mercadoria assim que receber. Havendo divergência de
                quantidade, tamanho ou cor, avise em até 3 dias úteis com foto da
                embalagem e das peças. Veja mais em{" "}
                <Link
                  href="/trocas-e-devolucoes"
                  className="text-[#000000] hover:underline"
                >
                  Devoluções
                </Link>
                .
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Dúvidas sobre o seu envio
              </h3>
              <p>
                Fale com o atendimento pelo WhatsApp{" "}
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
                .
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
