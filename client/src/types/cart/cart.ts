export type CartItem = {
    id: string;
    // Código do produto (ex. "97900"): é o id do catálogo da Meta/TikTok.
    code?: string;
    name: string;
    images: string[];
    // Preço de ATACADO de 1 peça (o carrinho guarda sempre o atacado).
    price: number;
    pixPrice: number;
    // Preço de VAREJO de 1 peça. Carrinho antigo não tem: vale o atacado.
    retailPrice?: number;
    quantity: number;
    selectedColor: string;
    selectedSize: string;
    category?: string;
    selected?: boolean;
};

export type CartValue = {
    items: CartItem[];
    count: number;
    subtotal: number;
    add: (item: CartItem) => void;
    addMany: (items: CartItem[]) => void;
    remove: (index: number) => void;
    setQuantity: (index: number, quantity: number) => void;
    clear: () => void;
    ready: boolean;
    toggleSelected: (index: number) => void;
    setAllSelected: (selected: boolean) => void;
    selectedItems: CartItem[];
    selectedCount: number;
    selectedSubtotal: number;
    // Soma pelo preço de ATACADO — é ela que decide varejo x atacado.
    wholesaleSubtotal: number;
    selectedWholesaleSubtotal: number;
    removeSelected: () => void;
    deselectVariants: (variants: { productId: string; size: string; color: string | null }[]) => void;
}

export type ServerCartItem = {
    productId: string;
    name?: string;
    size: string;
    color?: string;
    quantity: number;
    selected?: boolean;
};

export type ServerCartLine = ServerCartItem & {
    productName?: string;
    productImage?: string | null;
    unitPrice?: number;
    retailUnitPrice?: number;
    unavailable?: boolean;
}