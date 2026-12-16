import type { Metadata } from "next";
import Link from "next/link";
import { TEXTO_PARCELAMENTO } from "@/src/lib/parcelamento";

export const metadata: Metadata = {
  title: "Central de Ajuda",
  description:
    "Central de Ajuda da Armmís — dúvidas frequentes, contato e links úteis.",
};

const links = [
  {
    href: "/como-comprar",
    title: "Como Comprar",
    desc: "Passo a passo do pedido, do carrinho ao pagamento.",
  },
  {
    href: "/envio-e-entrega",
    title: "Envio e Entrega",
    desc: "Frete por CEP, prazos, Correios e transportadora.",
  },
  {
    href: "/trocas-e-devolucoes",
    title: "Devoluções",
    desc: "Quando a devolução é possível e como solicitar.",
  },
  {
    href: "/politica-de-privacidade",
    title: "Política de Privacidade",
    desc: "Como tratamos os seus dados (LGPD).",
  },
  {
    href: "/termo-de-revenda",
    title: "Termo de Revenda",
    desc: "Condições para revenda dos produtos.",
  },
];

const faq = [
  {
    q: "Tem pedido mínimo?",
    a: "Não: você compra a partir de 1 peça. Abaixo de R$ 199 vale o preço de varejo; de R$ 199 para cima, somando as peças pelo preço de atacado, todas as peças do pedido saem no preço de atacado. O frete é calculado pelo seu CEP em qualquer valor de pedido.",
  },
  {
    q: "Quais formas de pagamento vocês aceitam?",
    a: `Pix, boleto bancário e cartão de crédito ${TEXTO_PARCELAMENTO}.`,
  },
  {
    q: "Como é calculado o frete?",
    a: "O frete é calculado por CEP no checkout e pago pela cliente em qualquer valor de pedido (não há frete grátis). Postamos em até 1 dia útil depois da confirmação do pagamento; o prazo mostrado no CEP é só o do transporte, contado a partir da postagem. Em Nova Friburgo – RJ dá para retirar grátis na fábrica, de segunda a quinta, das 8h às 17h, e na sexta, das 8h às 12h. No Pix, 5% de desconto sobre as peças (não sobre o frete).",
  },
  {
    q: "Posso devolver uma peça?",
    a: "Não fazemos troca, só devolução. No atacado (a partir de R$ 199, para revenda), a devolução é somente por defeito de fabricação, avisado em até 7 dias depois do recebimento. No varejo (abaixo de R$ 199), por defeito de fabricação ou por desistência em até 7 dias depois do recebimento, conforme o Código de Defesa do Consumidor (art. 49). A peça deve voltar sem uso e com a etiqueta, e o frete de volta é por nossa conta. O dinheiro é devolvido em até 2 dias depois que a peça chega de volta, na mesma forma de pagamento da compra.",
  },
];

export default function CentralDeAjudaPage() {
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
            Central de Ajuda
          </h2>

          <div className="space-y-8 text-base leading-relaxed text-gray-700">
            <div>
              <h3 className="mb-4 text-lg font-semibold text-[#1A1A1A]">
                Como podemos ajudar?
              </h3>
              <ul className="space-y-3">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="block rounded-lg border border-gray-100 p-4 transition-colors hover:border-[#000000]/40 hover:bg-[#F5F5F5]"
                    >
                      <span className="block font-semibold text-[#1A1A1A]">
                        {l.title}
                      </span>
                      <span className="block text-sm text-gray-600">
                        {l.desc}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-4 text-lg font-semibold text-[#1A1A1A]">
                Perguntas frequentes
              </h3>
              <div className="space-y-4">
                {faq.map((item) => (
                  <div key={item.q}>
                    <p className="font-medium text-[#1A1A1A]">{item.q}</p>
                    <p className="text-gray-600">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold text-[#1A1A1A]">
                Fale com a gente
              </h3>
              <ul className="space-y-1">
                <li>
                  WhatsApp:{" "}
                  <a
                    href="https://wa.me/5522992810707"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#000000] hover:underline"
                  >
                    (22) 99281-0707
                  </a>
                </li>
                <li>
                  E-mail:{" "}
                  <a
                    href="mailto:armmismoda@gmail.com"
                    className="text-[#000000] hover:underline"
                  >
                    armmismoda@gmail.com
                  </a>
                </li>
                <li>Segunda a quinta: 8h às 17h · Sexta: 8h às 16h</li>
              </ul>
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
