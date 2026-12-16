"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useCart } from "../cart/useCart";
import { toast } from "sonner"
import { useColorSwatches } from "../../hooks/color/useColorSwatches";
import {
    fetchProduct,
    fetchProductStock,
    trackProductView,
} from "@/src/services/productsService";
import {
    trackAddToCartAnalytics,
    trackViewItemAnalytics,
} from "@/src/utils/analytics";
import { buildCartItem, getDisplayImages, normalizeColorKey } from "@/src/utils/product";
import { recordCartColor, recordColorClick } from "@/src/lib/colorAffinity";
import { registrar } from "@/src/lib/eventos";
import type { SkuStock, StoreProduct } from "@/src/types/product/products";

// Cor que a pagina abre: a do ?cor= (cards de cor da vitrine) ou a 1a do produto.
function corInicial(product: StoreProduct, pedida: string | null | undefined): string {
    const daUrl = pedida
        ? product.colors.find((c) => normalizeColorKey(c) === normalizeColorKey(pedida))
        : undefined;
    return daUrl || product.colors[0] || "";
}

export function useProductPage(
    idOverride?: string,
    initialProduct: StoreProduct | null = null,
    initialCor: string | null = null,
) {
    const params = useParams();
    const cart = useCart();
    const swatches = useColorSwatches();

    const [product, setProduct] = useState<StoreProduct | null>(initialProduct);
    const [loadingProduct, setLoadingProduct] = useState(false);
    const [skus, setSkus] = useState<SkuStock[]>([]);
    const [selectedImage, setSelectedImage] = useState(0);
    const [showVideo, setShowVideo] = useState(false);
    // A cor ja nasce escolhida quando o servidor mandou o produto. Antes nascia
    // vazia e so era escolhida depois do JavaScript carregar: o HTML vinha com a
    // capa do produto e, segundos depois, a foto grande trocava pela foto da 1a
    // cor (73 de 75 produtos). O celular baixava DUAS fotos grandes e a pagina so
    // "terminava" de aparecer na segunda.
    const [selectedColor, setSelectedColor] = useState(() =>
        initialProduct ? corInicial(initialProduct, initialCor) : "",
    );
    const [selectedSize, setSelectedSize] = useState("");
    const [quantity, setQuantity] = useState(1);
    const [isFavorite, setIsFavorite] = useState(false);
    const [stickyVisible, setStickyVisible] = useState(false);
    const mainCTARef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const idOrSlug =
            idOverride ?? (Array.isArray(params.id) ? params.id[0] : params.id);
        if (!idOrSlug) return;
        // O servidor ja mandou este produto junto com a pagina: nao busca de novo.
        if (
            initialProduct &&
            (initialProduct.slug === idOrSlug || String(initialProduct.id) === idOrSlug)
        ) {
            return;
        }
        setLoadingProduct(true);
        fetchProduct(idOrSlug).then((p) => {
            setProduct(p);
            setLoadingProduct(false);
        });
    }, [idOverride, params.id]);

    useEffect(() => {
        if (!product) return;
        fetchProductStock(product.id)
            .then(setSkus)
            .catch(() => setSkus([]));
    }, [product]);

    useEffect(() => {
        if (!mainCTARef.current) return;
        const obs = new IntersectionObserver(
            ([entry]) => setStickyVisible(!entry.isIntersecting),
            { threshold: 0 },
        );
        obs.observe(mainCTARef.current);
        return () => obs.disconnect();
    }, [product]);

    useEffect(() => {
        if (!product) return;
        // ?cor= vem dos cards de cor da vitrine. Lido de window (e nao pelo
        // useSearchParams) porque aqui ja estamos no navegador, e assim a
        // pagina nao passa a exigir um <Suspense> so por causa disto.
        const pedida = new URLSearchParams(window.location.search).get("cor");
        setSelectedColor(corInicial(product, pedida));
        trackProductView(product.id);
        // trackProductView incrementa o contador antigo do produto (numero sem
        // data e sem sessao). Este aqui grava o evento com data, sessao e
        // origem — e o que as telas de marketing conseguem ler.
        registrar("product_view", { productId: product.id });
        trackViewItemAnalytics(product);
    }, [product]);

    const selectColor = (color: string) => {
        setSelectedColor(color);
        setSelectedImage(0);
        recordColorClick(color); // sinal de afinidade de cor (sessão)
    };

    const selectImage = (index: number) => {
        setShowVideo(false);
        setSelectedImage(index);
    };

    const colorMatches = (skuColor: string | null | undefined, color: string) =>
        !color || !skuColor || skuColor.toLowerCase() === color.toLowerCase();

    // Cores com AO MENOS uma variação disponível. Cor cujas variações TODAS zeraram
    // não aparece. Sem SKUs carregados (loading/produto em recadastro) => mostra todas.
    const availableColors = !product
        ? []
        : skus.length === 0
            ? product.colors
            : product.colors.filter((c) =>
                  skus.some((s) => s.availableQty > 0 && colorMatches(s.color, c)),
              );

    // Tamanhos exibidos para a cor selecionada. Dois casos que a cliente lê diferente:
    //  - SKU existe mas está SEM ESTOQUE (availableQty=0)  => SOME da lista.
    //  - NÃO há SKU pra esse par cor×tamanho               => segue RISCADO (via SizeSelector).
    // Mantém disponíveis (clicáveis) + os sem SKU (riscados); remove os zerados.
    const visibleSizes = !product
        ? []
        : skus.length === 0
            ? product.sizes
            : product.sizes.filter((sz) => {
                  const sku = skus.find(
                      (s) => s.size === sz && colorMatches(s.color, selectedColor),
                  );
                  return !(sku && sku.availableQty <= 0);
              });

    // Se a cor selecionada ficou sem estoque (saiu de availableColors), pula pra
    // primeira cor disponível — nunca deixa preso numa cor sem tamanho pra comprar.
    useEffect(() => {
        if (!product || skus.length === 0) return;
        if (availableColors.length > 0 && !availableColors.includes(selectedColor)) {
            setSelectedColor(availableColors[0]);
            setSelectedImage(0);
        }
    }, [product, skus, availableColors, selectedColor]);

    const availableFor = (size: string, color: string): number | null => {
        if (skus.length === 0) return null;

        const sku = skus.find((s) => {
            const sizeMatch = s.size === size;
            const colorMatch =
                !color || !s.color || s.color.toLowerCase() === color.toLowerCase();
            return sizeMatch && colorMatch;
        });

        return sku ? sku.availableQty : 0;
    };

    const handleAddToCart = () => {
        if (!product) return;
        if (!selectedSize) {
            // O botao NAO fica mais desligado sem tamanho. No celular o botao fixo
            // "Escolha o tamanho" e a unica coisa clicavel na primeira tela, e os
            // tamanhos ficam uma tela e meia abaixo: a cliente tocava, nada
            // acontecia e ela ia embora (Clarity, 14-16/11: 52 visitas na 59000,
            // 8 toques no botao morto, nenhum carrinho). Agora o toque leva ate
            // os tamanhos.
            document
                .getElementById("seletor-tamanho")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            toast.warning("Selecione um tamanho");
            return;
        }

        const available = availableFor(selectedSize, selectedColor);
        if (available !== null && available === 0) {
            toast.error("Este tamanho está esgotado");
            return;
        }
        if (available !== null && quantity > available) {
            toast.error(`Só ${available} unidade${available > 1 ? "s" : ""} disponível${available > 1 ? "eis" : ""}`);
            return;
        }

        cart.add(buildCartItem({ product, selectedSize, selectedColor, quantity }));
        recordCartColor(selectedColor); // sinal de afinidade de cor (sessão)
        trackAddToCartAnalytics(product, quantity);
        // Tambem no registro da propria loja: a Meta e o GA4 contam a visitante
        // anonima, mas so eles. Sem esta linha o painel enxerga zero carrinho
        // quando ninguem faz login — e foi o que aconteceu: 4 abandonos na Meta,
        // nenhum no painel.
        registrar("add_to_cart", { productId: product.id });
        toast.success(`${quantity}x adicionado ao carrinho!`);
    };

    // 16/12 (auditoria): o "+" passava do estoque e só travava ao adicionar.
    // Limite = estoque do tamanho+cor escolhidos (null = sem variação / sem tamanho).
    const maxQty = selectedSize ? availableFor(selectedSize, selectedColor) : null;
    useEffect(() => {
        if (maxQty !== null && maxQty > 0 && quantity > maxQty) setQuantity(maxQty);
    }, [maxQty, quantity]);

    const displayImages = product ? getDisplayImages(product, selectedColor) : [];

    // Esgotado (link direto/Google) vale SÓ quando o produto TEM variações e TODAS
    // estão zeradas. Produto em recadastro (nenhuma variação => skus vazio) NÃO é
    // esgotado. A página segue visível (fotos/descrição), mas o CTA de comprar é
    // trocado por um aviso — nunca um botão de compra quebrado.
    const soldOut =
        !!product && skus.length > 0 && skus.every((s) => s.availableQty <= 0);

    return {
        product,
        loadingProduct,
        soldOut,
        availableColors,
        visibleSizes,
        skus,
        swatches,
        selectedImage,
        showVideo,
        setShowVideo,
        selectImage,
        selectedColor,
        selectColor,
        selectedSize,
        setSelectedSize,
        quantity,
        setQuantity,
        maxQty,
        isFavorite,
        setIsFavorite,
        stickyVisible,
        mainCTARef,
        displayImages,
        handleAddToCart,
    };
}
