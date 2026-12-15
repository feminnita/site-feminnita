import { Request, Response } from 'express';
import * as OrdeRepository from '../repository/Order.Repository';
import * as SiteSettingsRepository from '../repository/SiteSettings.Repository';
import * as ProductRepository from '../repository/Product.Repository';
import * as OrderDomain from '../domain/Order.Domain';
import { pedidoMinimo } from '../service/Order.Service';
import * as MelhorEnvio from '../integrations/melhorEnvio/Service';
import type { ShippingConfig } from '../types/shipping';


export async function quote(req: Request, res: Response) {

    try {
        const { cep, items } = req.body as { cep?: string; items?: { productId: string; quantity: number }[] };

        if (!cep || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                error: 'Informe cep e items'
            });
        }

        const productIds = items.map((i) => i.productId);
        const [products, retailById, minimo] = await Promise.all([
            OrdeRepository.findProductsByIds(productIds),
            ProductRepository.findRetailPrices(productIds),
            pedidoMinimo(),
        ]);

        const productById = new Map(products.map((p) => [p.id, p]));

        // Varejo x atacado: o MESMO calculo do fechamento do pedido
        // (Order.Service). O subtotal segurado tem de ser o que vai ser cobrado,
        // senao o frete muda entre esta tela e o pedido.
        const precificado = OrderDomain.priceCartLines(
            items.map((item) => {
                const product = productById.get(item.productId);
                if (!product) throw new Error(`Product_NOT_FOUND: ${item.productId}`);
                return {
                    quantity: item.quantity,
                    wholesaleUnitCents: OrderDomain.resolveUnitPriceCents(product),
                    retailUnitCents: OrderDomain.resolveRetailUnitPriceCents({
                        ...product,
                        retailPrice: retailById.get(item.productId) ?? null,
                    }),
                };
            }),
            OrderDomain.toCents(minimo),
        );
        const subtotal = OrderDomain.calculateSubtotalCents(precificado.lines) / 100;

        const quotable = items.map((item) => {
            const product = productById.get(item.productId)!;

            return {
                weightKg: product.weightKg,
                pkgHeightCm: product.pkgHeightCm,
                pkgWidthCm: product.pkgWidthCm,
                pkgLengthCm: product.pkgLengthCm,
                quantity: item.quantity,

            };
        });

        // A transportadora é a parte que pode falhar: API fora do ar, token
        // vencido, CEP sem cobertura. Quando falhava, o erro subia e o checkout
        // ficava sem opção NENHUMA — levando junto a retirada na fábrica, que
        // não depende de transportadora alguma. Agora a falha dela custa só as
        // opções dela, e quem quer buscar na fábrica continua comprando.
        let options: Awaited<ReturnType<typeof MelhorEnvio.quoteShipping>> = [];
        try {
            // O valor do CARRINHO e o que se segura: e a mercadoria que vai na
            // caixa. O seguro entra no preco que a cliente ve, em vez de virar
            // diferenca paga pela Chris na hora da etiqueta.
            options = await MelhorEnvio.quoteShipping(cep, quotable, subtotal);
        } catch (erroDoFrete) {
            console.error('Cotação da transportadora falhou (seguindo com as demais opções):', erroDoFrete);
        }

        const configRow = await SiteSettingsRepository.findByKey('shipping_config');
        const config = (configRow?.value ?? {}) as ShippingConfig;
        const extraDays = Number(config.extraDays) || 0;

        if (extraDays > 0) {
            options = options.map((o) => ({
                ...o,
                deliveryDays: o.deliveryDays + extraDays,
            }));
        }

        // Frete gratis (quando configurado) e so do ATACADO: varejo sempre paga
        // frete (30/11/2026, Chris). No atacado a regra segue como era.
        const threshold = Number(config.freeShippingThreshold) || 0;
        if (precificado.mode === 'atacado' && threshold > 0 && subtotal >= threshold && options.length > 0) {
            const cheapest = options.reduce(
                (best, o, i) => (Number(o.price) < Number(options[best].price) ? i : best),
                0,
            );
            options = options.map((o, i) =>
                i === cheapest ? { ...o, price: '0.00' } : o,
            );
        }

        // Retirada na fábrica: quando ligada nas Configurações de Frete, entra como
        // uma opção a mais (custo R$ 0,00, sem transportadora) junto das cotações.
        // Adicionada DEPOIS da regra de frete grátis para não interferir no cálculo.
        const pickup = config.pickup;
        if (pickup?.enabled) {
            // Na FRENTE das transportadoras: e a unica gratis, e sair por
            // ultimo depois de sete precos e esconder o melhor negocio de
            // quem mora perto.
            options = [
                {
                    id: 0,
                    name: 'Retirar na fábrica',
                    company: 'Retirada',
                    price: '0.00',
                    deliveryDays: 0,
                    pickup: true,
                    address: pickup.address ?? '',
                    hours: pickup.hours ?? '',
                    note: pickup.note ?? '',
                } as never,
                ...options,
            ];
        }

        res.json(options);
    } catch (error) {
        console.error('Erro na cotação de frete: ', error);
        res.status(500).json({ error: 'Não foi possível cotar o frete agora' });
    }
}