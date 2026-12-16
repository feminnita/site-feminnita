import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Montserrat } from "next/font/google";
import "./globals.css";
import Script from "next/script";
import ClientBody from "./ClientBody";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  // Só o blog usa esta fonte. Com preload, TODA página (inclusive a de produto
  // que abre pelo anúncio) baixava os arquivos dela disputando a rede com a foto
  // principal. Sem preload ela só é baixada onde aparece.
  preload: false,
});

export const metadata: Metadata = {
  // URL pública do site: resolve canonical e og:url para ABSOLUTOS. Vem da env
  // NEXT_PUBLIC_SITE_URL — hoje aponta pra Vercel; na virada muda pra
  // https://feminnita.com.br e todo canonical/og acompanha (1 valor só).
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://site-feminnita-alpha.vercel.app",
  ),
  title: {
    default: "Armmís | Blusas e Pijamas no Atacado",
    template: "%s | Armmís",
  },
  // 05/12: "antiga Feminnita" para quem procura a marca antiga no Google reconhecer o site.
  description:
    "Armmís (antiga Feminnita): blusas, pijamas e moda feminina no atacado, direto da fábrica. Compre a partir de 1 peça; a partir de R$ 199, preço de atacado. Para revendedoras e lojistas, com entrega para todo o Brasil.",
  keywords: [
    "feminnita",
    "feminnita atacado",
    "pijama atacado",
    "pijama feminino atacado",
    "moda íntima atacado",
    "camisola atacado",
    "pijama direto da fábrica",
    "atacado para revenda",
  ],
  authors: [{ name: "Armmís" }],
  // 16/12: o canonical "/" da home morava AQUI e toda pagina sem canonical
  // proprio (categorias, Outlet, Lancamentos, Ajuda...) herdava — dizia ao
  // Google "sou copia da home". Agora ele mora em app/page.tsx.
  openGraph: {
    title: "Armmís | Blusas e Pijamas no Atacado",
    description:
      "Blusas, pijamas e moda feminina, direto da fábrica. Compre a partir de 1 peça. A partir de R$ 199, preço de atacado.",
    type: "website",
    locale: "pt_BR",
    siteName: "Armmís",
    // O link da loja vai por WhatsApp pra revendedora o dia inteiro. Sem imagem,
    // chega como uma caixinha de texto cinza. A página de PRODUTO já manda a foto
    // do produto (generateMetadata em produto/[id]); esta é a capa de tudo que não
    // é produto: home, listagens, coleções. metadataBase resolve o caminho absoluto.
    images: [
      {
        url: "/og-armmis.png",
        width: 1200,
        height: 630,
        alt: "Armmís — pijamas e moda íntima no atacado, direto da fábrica",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Armmís | Blusas e Pijamas no Atacado",
    description:
      "Blusas, pijamas e moda feminina, direto da fábrica. Compre a partir de 1 peça. A partir de R$ 199, preço de atacado.",
    images: ["/og-armmis.png"],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon-180.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID;
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
const FB_PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID;
const TIKTOK_PIXEL_ID = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
const HOTJAR_ID = process.env.NEXT_PUBLIC_HOTJAR_ID;
// Microsoft Clarity (mapa de calor e gravação de sessão, gratuito). Projeto "Feminnita" da conta da Chris.
// 15/11/2026: o funil do Meta mostrou que 8 em cada 10 pessoas que põem no carrinho não começam a pagar,
// e o site estava sem nenhum mapa de calor no ar para ver onde elas desistem.
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || "xzbajvok21";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${montserrat.variable} ${cormorant.variable}`}
    >
      <head>
        {/* Google Tag Manager */}
        {GTM_ID && (
          <Script id="gtm" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
          </Script>
        )}

        {/* Google Analytics 4 */}
        {/* O gtag.js (179 KB) era carregado por <Script src>, que poe um
            <link rel="preload"> no topo do HTML: no 4G ele baixava junto com a
            foto principal do produto e a atrasava. Agora o proprio trecho
            inline injeta o gtag.js na mesma hora em que ja rodava (depois da
            pagina ficar interativa), igual ao pixel do Meta. Os eventos
            (page_view, view_item, add_to_cart...) ficam na fila do dataLayer e
            saem quando ele termina de baixar. */}
        {GA4_ID && (
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4_ID}',{page_path:window.location.pathname});var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA4_ID}';document.head.appendChild(s);`}
          </Script>
        )}

        {/* Facebook Pixel. 16/12: só no domínio de produção — localhost e as
            prévias da Vercel estavam mandando evento para o pixel da loja. */}
        {FB_PIXEL_ID && (
          <Script id="fb-pixel" strategy="afterInteractive">
            {`if(/(^|\\.)armmis\\.com\\.br$/.test(location.hostname))!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${FB_PIXEL_ID}');fbq('track','PageView');`}
          </Script>
        )}

        {/* TikTok Pixel */}
        {TIKTOK_PIXEL_ID && (
          <Script id="tiktok-pixel" strategy="afterInteractive">
            {`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${TIKTOK_PIXEL_ID}');ttq.page();}(window,document,'ttq');`}
          </Script>
        )}

        {/* Google Ads */}
        {GOOGLE_ADS_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`}
              strategy="afterInteractive"
            />
            <Script id="google-ads" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GOOGLE_ADS_ID}');`}
            </Script>
          </>
        )}


        {HOTJAR_ID && (
          <Script id="hotjar" strategy="afterInteractive">
            {`(function(h,o,t,j,a,r){h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};h._hjSettings={hjid:${HOTJAR_ID},hjsv:6};a=o.getElementsByTagName('head')[0];r=o.createElement('script');r.async=1;r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;a.appendChild(r);})(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');`}
          </Script>
        )}
        {CLARITY_ID && (
          <Script id="ms-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
          </Script>
        )}
      </head>
      <body suppressHydrationWarning className="font-sans antialiased">
        {GTM_ID && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}

        <ClientBody>{children}</ClientBody>
      </body>
    </html>
  );
}
