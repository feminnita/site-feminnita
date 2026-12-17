import type { RefObject } from "react";

export type ResolvedSizeChartRow = {
  label: string;
  equiv: string | null;
  values: (string | number)[];
};

export type ResolvedSizeChart = {
  source: "product" | "category";
  name: string;
  columns: string[];
  footer: string;
  rows: ResolvedSizeChartRow[];
  howToMeasureImage?: string;
};

export type Review = {
  author: string;
  date: string;
  rating: number;
  comment: string;
  // 16/12: origem da avaliação real ("Shopee" | "TikTok") e foto da cliente.
  channel?: string;
  photo?: string | null;
};

export type StoreProduct = {
  id: string;
  code: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  pixPrice: number;
  salePrice: number | null;
  saleStart: string | null;
  saleEnd: string | null;
  // Preço de varejo cadastrado (null/ausente = sem varejo: vale o atacado).
  retailPrice?: number | null;
  // Etiqueta da promoção especial (Black Friday, lançamento...) — só vem enquanto está no ar.
  promo?: { selo: string; fim: string | null } | null;
  // "Chegou reposição": só vem enquanto vale.
  reposicao?: { ate: string; cores: string[] } | null;
  installments: number;
  installmentPrice: number;
  images: string[];
  colorImages: Record<string, string[]>;
  videoUrl: string | null;
  colors: string[];
  sizes: string[];
  // Subconjunto com estoque de verdade. A VITRINE usa estes para nao
  // anunciar cor e tamanho que a cliente nao vai achar ao clicar.
  availableColors?: string[];
  availableSizes?: string[];
  category: string;
  category_id: string | null;
  featured: boolean;
  isNew: boolean;
  isBestseller: boolean;
  isOutlet: boolean;
  active: boolean;
  stock: number;
  view_count: number;
  reviews: Review[];
  metaTitle?: string | null;
  metaDescription?: string | null;
  sizeChart?: ResolvedSizeChart;
};

export type CartItemInput = {
  product: StoreProduct;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
};

export type ProductGalleryProps = {
  productName: string;
  images: string[];
  videoUrl: string | null;
  selectedImage: number;
  onSelectImage: (index: number) => void;
  showVideo: boolean;
  onShowVideo: () => void;
  embedUrl: string;
  /** miniatura borrada (data URL) por foto, vinda do servidor — 17/12 */
  borradas?: Record<string, string>;
};

export type ColorSelectorProps = {
  colors: string[];
  selectedColor: string;
  onSelect: (color: string) => void;
  colorImages?: Record<string, string[]>;
};

export type SizeSelectorProps = {
  productId: string;
  sizes: string[];
  selectedSize: string;
  selectedColor: string;
  skus: SkuStock[];
  onSelect: (size: string) => void;
};

export type QuantitySelectorProps = {
  quantity: number;
  onChange: (quantity: number) => void;
  /** Estoque do tamanho+cor escolhidos; null/undefined = sem limite conhecido. */
  max?: number | null;
};

export type ProductActionsProps = {
  ctaRef: RefObject<HTMLDivElement | null>;
  productId: string;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onAddToCart: () => void;
  disabled?: boolean;
};

export type StickyMobileCtaProps = {
  visible: boolean;
  productName: string;
  price: number;
  onAddToCart: () => void;
  disabled?: boolean;
};

export type PriceBlockProps = {
  price: number;
  salePrice: number | null;
  saleStart?: string | null;
  saleEnd?: string | null;
  retailPrice?: number | null;
  installments: number;
  installmentPrice: number;
  promo?: { selo: string; fim: string | null } | null;
  isOutlet?: boolean;
};

export type ProductDescriptionProps = {
  productName: string;
  description: string;
};

export type SkuStock = {
  size: string;
  color: string | null;
  availableQty: number;
  stockStatus: "in_stock" | "low_stock" | "out_of_stock";
};


export type SelectedProduct = {
  skus: SkuStock[];
  selectedSize: string;
  selectedColor?: string;
}