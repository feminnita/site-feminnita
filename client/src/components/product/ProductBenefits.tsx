import { PackageCheck, ShieldAlert, Store, Truck } from "lucide-react";

// 15/12 (Chris): varejo (abaixo de R$ 199) tem os 7 dias do CDC art. 49;
// atacado (a partir de R$ 199, para revenda) não tem arrependimento — trocas só por
// divergência de pedido e defeito de fabricação.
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
                <PackageCheck className="mt-1 text-blue-600" size={20} />
                <div>
                    <p className="font-medium">Confira ao receber</p>
                    <p className="text-sm text-gray-600">
                        Erro no envio (quantidade, tamanho ou cor diferente do pedido):
                        avise em até 3 dias úteis, com foto da embalagem e das peças.
                        Não fazemos troca de tamanho ou cor por escolha.
                    </p>
                </div>
            </div>

            <div className="flex items-start gap-3">
                <ShieldAlert className="mt-1 text-amber-600" size={20} />
                <div>
                    <p className="font-medium">Defeito de fabricação</p>
                    <p className="text-sm text-gray-600">
                        Peça sem uso, com etiqueta, com foto. Peças usadas, lavadas ou
                        sem etiqueta não são trocadas.
                    </p>
                </div>
            </div>

            <div className="flex items-start gap-3">
                <Store className="mt-1 text-purple-600" size={20} />
                <div>
                    <p className="font-medium">Varejo e atacado</p>
                    <p className="text-sm text-gray-600">
                        Varejo: 7 dias para desistir após o recebimento. Atacado (a partir
                        de R$ 199, para revenda): sem troca por arrependimento.
                    </p>
                </div>
            </div>
        </div>
    );
}
