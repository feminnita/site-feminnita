"use client";

import type { QuantitySelectorProps } from "../../types/product/products";
import { Minus, Plus } from "lucide-react";

export function QuantitySelector({
    quantity,
    onChange,
    max,
}: QuantitySelectorProps) {
    // 16/12 (auditoria): nunca passa do estoque do tamanho+cor escolhidos.
    const limite = max != null && max > 0 ? max : null;
    const noLimite = limite !== null && quantity >= limite;
    const ajusta = (n: number) => onChange(Math.max(1, limite !== null ? Math.min(n, limite) : n));

    return (
        <div>
            <label className="mb-3 block text-sm font-medium">Quantidade</label>
            <div className="flex items-center gap-4">
                <button
                    type="button"
                    aria-label="Diminuir"
                    onClick={() => ajusta(quantity - 1)}
                    className="flex h-12 w-12 items-center justify-center rounded-lg border-2 hover:bg-gray-100"
                >
                    <Minus size={20} />
                </button>
                <input
                    type="number"
                    min="1"
                    max={limite ?? undefined}
                    value={quantity}
                    onChange={(e) => ajusta(Number.parseInt(e.target.value) || 1)}
                    className="h-12 w-20 rounded-lg border-2 text-center text-lg font-semibold"
                />
                <button
                    type="button"
                    aria-label="Aumentar"
                    onClick={() => !noLimite && ajusta(quantity + 1)}
                    disabled={noLimite}
                    className="flex h-12 w-12 items-center justify-center rounded-lg border-2 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    <Plus size={20} />
                </button>
            </div>
            {noLimite && (
                <p className="mt-2 text-sm text-gray-600">
                    Só {limite} disponíve{limite === 1 ? "l" : "is"} neste tamanho e cor.
                </p>
            )}
        </div>
    );
}
