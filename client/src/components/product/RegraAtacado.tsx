import { MIN_ORDER_LABEL } from "@/src/lib/minOrder";

// 16/12 (Chris): "Atacado a partir de R$ 199" saiu de cada card (poluía a grade)
// e aparece UMA vez, no topo da grade.
export function RegraAtacado() {
    return (
        <p className="mb-4 text-sm text-gray-600">
            Compre a partir de 1 peça · pedido a partir de <strong className="font-semibold text-gray-900">{MIN_ORDER_LABEL}</strong>, preço de atacado
        </p>
    );
}
