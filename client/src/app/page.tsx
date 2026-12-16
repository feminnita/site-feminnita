import type { Metadata } from "next";
import { Header } from "../components/layout/Header";
import { HeroCarousel } from "../components/home/HeroCarousel";
import { Vitrine } from "../components/home/Vitrine";
import { Depoimentos, DepoimentosCurtos, type Depoimento } from "../components/home/Depoimentos";
import { apiGet } from "../services/api";
// import { Newsletter } from "../components/Newsletter";
import { ProductRowCarousel } from "../components/home/ProductRowCarousel";
import { getHomeBanners } from "../services/bannersService";
import { fetchProducts } from "../services/productsService";
import type { StoreProduct } from "../types/product/products";
import Link from "next/link";
import { bannerOtimizado } from "../utils/bannerOtimizado";
import {
  JsonLd,
  organizationSchema,
  webSiteSchema,
} from "../components/common/JsonLd";

// Mesma fonte de verdade do metadataBase no layout: na virada do dominio muda
// a env e o schema acompanha junto, sem ficar um apontando pra Vercel e o outro
// pra feminnita.com.br.
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://site-feminnita-alpha.vercel.app";

// home renderizada por request: reflete Hero/Banners/títulos na hora, sem esperar publish
export const dynamic = "force-dynamic";

// A home e o endereco oficial dela mesma (utm de campanha, barra final, www x
// sem www). Ate 16/12 isto ficava no layout raiz e vazava para todas as paginas.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Só entra na vitrine produto ATIVO e COM FOTO — evita o quadrado bege da home.
function hasPhoto(p: StoreProduct): boolean {
  return p.active !== false && Array.isArray(p.images) && p.images.length > 0;
}

async function getHomeProducts() {
  // Cada fileira sai de um MARCADOR (flag) do produto: is_new / is_bestseller /
  // is_outlet. As categorias homônimas foram desativadas — a fileira nasce e some
  // sozinha conforme a cliente marca a flag, sem depender de home_section_categories.
  // 07/11 Chris: "a vitrine toda até embaixo, só blusa" — as fileiras da home só
  // mostram produtos da categoria blusa. As páginas /lancamentos, /mais-vendidos e
  // /outlet do menu continuam com todos os marcados.
  const fromFlag = async (
    flag: "is_new" | "is_bestseller" | "is_outlet",
  ): Promise<StoreProduct[]> => {
    const products = await fetchProducts({ flag, category_slug: "blusa", limit: 30 });
    // Era 5 (o que cabia numa linha da grade). Agora a fileira rola, então cabe
    // tudo o que estiver marcado — teto de 20 pra a home não ficar pesada.
    return products.filter(hasPhoto).slice(0, 20);
  };

  const [novidades, destaques, outlet] = await Promise.all([
    fromFlag("is_new"),
    fromFlag("is_bestseller"),
    fromFlag("is_outlet"),
  ]);

  return { novidades, destaques, outlet };
}

export default async function Home() {
  const [{ novidades, destaques, outlet }, homeBanners, depoimentos] =
    await Promise.all([
      getHomeProducts(),
      getHomeBanners(),
      // 16/12: avaliações reais marcadas como destaque. Falhou = home sem a seção.
      apiGet<Depoimento[]>("/api/store/products/avaliacoes/destaque").then((d) => d ?? []).catch(() => [] as Depoimento[]),
    ]);

  const { slides, intermediateBanner, videoSection, imageGrid, sections } =
    homeBanners;

  // Outlet: maior desconto REAL (base→sale) entre os produtos exibidos.
  // 0 = nenhum desconto calculável → subtítulo é omitido (não inventa "até X% OFF").
  const outletMaxOff = outlet.reduce((max, p) => {
    if (p.salePrice && p.price > 0 && p.salePrice < p.price) {
      return Math.max(max, (p.price - p.salePrice) / p.price);
    }
    return max;
  }, 0);
  const outletOffPct = Math.round(outletMaxOff * 100);

  const bannerInterDesk = intermediateBanner
    ? bannerOtimizado(intermediateBanner.src, "100vw")
    : null;

  return (
    <div className="min-h-screen">
      {/* Quem e a marca e como buscar nela. A pagina de produto ja se identificava;
          a home nao se identificava para ninguem. */}
      <JsonLd data={organizationSchema(SITE_URL)} />
      <JsonLd data={webSiteSchema(SITE_URL)} />
      <Header />
      <HeroCarousel slides={slides} />
      {/* 16/12 (Chris): perto do banner dos R$ 199, onde a revendedora nova decide. */}
      <DepoimentosCurtos itens={depoimentos} />
      {/* Newsletter */}
      {/* <Newsletter /> */}

      {/* Lançamentos — omite a seção se não sobrar produto com foto */}
      {novidades.length > 0 && (
        <section className="container mx-auto px-4 py-16">
          <h2 className="mb-12 text-center text-3xl font-light">{sections.lancamentos}</h2>
          <ProductRowCarousel products={novidades} />
        </section>
      )}

      {/* Banner Intermediário — clicável, com overlay editável no painel */}
      {intermediateBanner && (
        <section className="w-full bg-gray-200">
          <Link
            href={
              intermediateBanner.href && intermediateBanner.href !== "/blusas"
                ? intermediateBanner.href
                : "/categoria/blusa"
            }
            className="group relative block cursor-pointer overflow-hidden"
          >
            <picture>
              <source
                media="(min-width: 768px)"
                srcSet={bannerInterDesk?.srcSet ?? bannerInterDesk?.src}
                sizes={bannerInterDesk?.sizes}
              />
              <img
                {...bannerOtimizado(
                  intermediateBanner.srcMobile || intermediateBanner.src,
                  "100vw",
                )}
                loading="lazy"
                alt={intermediateBanner.alt}
                className="block h-auto w-full transition-transform duration-500 group-hover:scale-105"
              />
            </picture>
            {/* gradiente direcional só na base (mesma regra do hero) — sem véu chapado, preserva a arte */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
            {/* texto ancorado embaixo à esquerda, não centralizado por cima das modelos */}
            <div className="absolute inset-0 flex flex-col items-start justify-end gap-3 p-6 text-left md:p-10">
              <h2 className="text-3xl font-semibold tracking-wide text-white drop-shadow md:text-4xl">
                {intermediateBanner.title || "BLUSAS FEMININAS"}
              </h2>
              <p className="max-w-xl text-sm text-white/90 drop-shadow md:text-lg">
                {intermediateBanner.subtitle ||
                  "Direto da fábrica · a partir de 1 peça · a partir de R$ 199, preço de atacado"}
              </p>
              <span className="mt-1 inline-block rounded-full bg-[#000000] px-8 py-3 text-sm font-semibold text-white shadow-lg transition-colors group-hover:bg-[#262626] md:text-base">
                {intermediateBanner.ctaText || "VER BLUSAS →"}
              </span>
            </div>
          </Link>
        </section>
      )}

      {/* Mais Vendidos — omite a seção se não sobrar produto com foto */}
      {destaques.length > 0 && (
        <section className="container mx-auto px-4 py-16">
          <h2 className="mb-12 text-center text-3xl font-light">{sections.maisVendidos}</h2>
          <ProductRowCarousel products={destaques} />
        </section>
      )}

      {/* Grid de Imagens — faixa de borda a borda.
          aspect-[3/4] = proporção da origem: object-cover não corta cabeça.
          gap-0 + sem rounded = coladas. Colunas DERIVADAS da quantidade ativa:
          desktop = N (teto 6); mobile = 2, e se ímpar a última ocupa as duas. */}
      {imageGrid.images.length > 0 && (
        <section className="w-full py-8">
          <div
            className={`grid grid-cols-2 gap-0 ${
              {
                1: "md:grid-cols-1",
                2: "md:grid-cols-2",
                3: "md:grid-cols-3",
                4: "md:grid-cols-4",
                5: "md:grid-cols-5",
                6: "md:grid-cols-6",
              }[Math.min(imageGrid.images.length, 6)] ?? "md:grid-cols-6"
            }`}
          >
            {imageGrid.images.map((img, i) => {
              const isLastOdd =
                imageGrid.images.length % 2 === 1 &&
                i === imageGrid.images.length - 1;
              // Desktop: 1 coluna por imagem (teto 6) -> fração da tela.
              const desk = bannerOtimizado(
                img.src,
                `${Math.ceil(100 / Math.min(imageGrid.images.length, 6))}vw`,
              );
              const cls = `group relative block aspect-[3/4] overflow-hidden ${
                isLastOdd ? "col-span-2 md:col-span-1" : ""
              }`;
              const inner = (
                <>
                  <picture>
                    <source
                      media="(min-width: 768px)"
                      srcSet={desk.srcSet ?? desk.src}
                      sizes={desk.sizes}
                    />
                    <img
                      {...bannerOtimizado(
                        img.srcMobile || img.src,
                        isLastOdd ? "100vw" : "50vw",
                      )}
                      loading="lazy"
                      alt={img.alt || img.title || ""}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </picture>
                  {/* scrim SÓ na base (~40%), não véu chapado — preserva a arte */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                  {/* título é elemento do DOM, NUNCA embutido na imagem; ancorado embaixo à esquerda */}
                  <div className="pointer-events-none absolute bottom-0 left-0 p-4 md:p-6">
                    {img.title && (
                      <span className="block text-lg font-bold uppercase tracking-wide text-white drop-shadow md:text-xl">
                        {img.title}
                      </span>
                    )}
                    {/* a compradora não sabe que o bloco direciona — sempre mostrar, abaixo do título */}
                    <span className="mt-1 block text-sm text-white/90 drop-shadow">
                      Clique aqui →
                    </span>
                  </div>
                </>
              );
              return img.href ? (
                <Link key={i} href={img.href} className={`${cls} cursor-pointer`}>
                  {inner}
                </Link>
              ) : (
                <div key={i} className={cls}>
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Outlet — renderiza com >= 1 produto (com foto); subtítulo = desconto REAL, senão omitido */}
      {outlet.length > 0 && (
        <section className="container mx-auto px-4 py-16">
          <div className="mb-12 text-center">
            <h2 className="mb-2 text-3xl font-light">{sections.outlet}</h2>
            {outletOffPct > 0 && (
              <p className="text-xl font-semibold text-red-600">
                até {outletOffPct}% OFF
              </p>
            )}
          </div>
          <ProductRowCarousel products={outlet} />
        </section>
      )}

      {/*VIDEO*/}
      {videoSection && <Vitrine videoSection={videoSection} />}

      {/* 16/12 (Chris): no lugar da grade do Instagram, depoimentos reais.
          O Instagram segue como link no rodapé. */}
      <Depoimentos itens={depoimentos} />

      {/* Footer agora é global (renderizado no ClientBody) — não duplicar aqui */}
    </div>
  );
}
