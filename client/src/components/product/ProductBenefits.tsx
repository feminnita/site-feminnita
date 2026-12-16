import { ShieldAlert, Truck } from "lucide-react";

// 16/12 (Chris): "Não existe troca, existe devolução, no atacado só por defeito,
// no varejo defeito e desistência".
export function ProductBenefits() {
    return (
        <div className="space-y-4 border-t pt-6">
            <div className="flex items-start gap-3">
                <Truck className="mt-1 text-green-600" size={20} />
                <div>
                    <p className="font-medium">Frete calculado por CEP</p>
                    <p className="text-sm text-gray-600">Correios e transportadora</p>
                </div>
            </div>

            <div className="flex items-start gap-3">
                <ShieldAlert className="mt-1 text-amber-600" size={20} />
                <div>
                    <p className="font-medium">Não fazemos troca, só devolução</p>
                    <p className="text-sm text-gray-600">
                        Atacado (a partir de R$ 199, para revenda): devolução só por defeito
                        de fabricação. Varejo: por defeito ou desistência em até 7 dias após o
                        recebimento. Peça sem uso, com etiqueta; frete de volta por nossa conta.
                    </p>
                </div>
            </div>
        </div>
    );
}
