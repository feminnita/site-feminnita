// node --import tsx --test test/precoVarejoAtacado.test.ts
//
// Varejo x atacado (30/11/2026). Confere a regra do servidor (Order.Domain) e
// que a tela (client/src/utils/varejoAtacado.ts) faz exatamente a mesma conta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    priceCartLines,
    resolveRetailUnitPriceCents,
    resolveUnitPriceCents,
    resolvePriceMode,
    exigeTermoDeRevenda,
    calculateSubtotalCents,
    toCents,
} from '../src/domain/Order.Domain';
import * as Tela from '../../client/src/utils/varejoAtacado';

const MINIMO = toCents(199);

type Produto = {
    basePrice: string;
    salePrice: string | null;
    saleStart?: Date | string | null;
    saleEnd?: Date | string | null;
    retailPrice?: string | null;
};

// Monta o carrinho como o Order.Service monta e devolve o que seria cobrado.
function cobrar(linhas: { produto: Produto; quantidade: number }[]) {
    const r = priceCartLines(
        linhas.map(({ produto, quantidade }) => ({
            quantity: quantidade,
            wholesaleUnitCents: resolveUnitPriceCents(produto),
            retailUnitCents: resolveRetailUnitPriceCents(produto),
        })),
        MINIMO,
    );
    return { ...r, subtotalCents: calculateSubtotalCents(r.lines) };
}

// O mesmo carrinho na tela: CartItem guarda price = atacado e retailPrice = varejo.
function tela(linhas: { produto: Produto; quantidade: number }[]) {
    const itens = linhas.map(({ produto, quantidade }) => {
        const p = Tela.productPrices({
            price: Number(produto.basePrice),
            salePrice: produto.salePrice == null ? null : Number(produto.salePrice),
            saleStart: produto.saleStart == null ? null : new Date(produto.saleStart).toISOString(),
            saleEnd: produto.saleEnd == null ? null : new Date(produto.saleEnd).toISOString(),
            retailPrice: produto.retailPrice == null ? null : Number(produto.retailPrice),
        });
        return { price: p.atacado, retailPrice: p.varejo, quantity: quantidade };
    });
    return {
        mode: Tela.priceMode(itens),
        subtotalCents: Math.round(Tela.chargedSubtotal(itens) * 100),
        faltaCents: Math.round(Tela.missingForWholesale(itens) * 100),
    };
}

const BLUSA: Produto = { basePrice: '79.99', salePrice: '32.99', retailPrice: '49.99' };

test('6 pecas de 32,99 somam 197,94 no atacado: sai tudo no VAREJO (6 x 49,99)', () => {
    const r = cobrar([{ produto: BLUSA, quantidade: 6 }]);
    assert.equal(r.wholesaleSubtotalCents, 19794);
    assert.equal(r.mode, 'varejo');
    assert.equal(r.lines[0].unitPriceCents, 4999);
    assert.equal(r.subtotalCents, 29994);
    assert.equal(r.missingCents, 106); // faltam R$ 1,06
});

test('7 pecas somam 230,93: sai tudo no ATACADO', () => {
    const r = cobrar([{ produto: BLUSA, quantidade: 7 }]);
    assert.equal(r.mode, 'atacado');
    assert.equal(r.lines[0].unitPriceCents, 3299);
    assert.equal(r.subtotalCents, 23093);
    assert.equal(r.missingCents, 0);
});

test('limite exato: R$ 199,00 no atacado ja e atacado; R$ 198,99 e varejo', () => {
    assert.equal(resolvePriceMode(19900, MINIMO), 'atacado');
    assert.equal(resolvePriceMode(19899, MINIMO), 'varejo');

    const dezPor1990: Produto = { basePrice: '39.90', salePrice: '19.90', retailPrice: '29.90' };
    const r = cobrar([{ produto: dezPor1990, quantidade: 10 }]);
    assert.equal(r.wholesaleSubtotalCents, 19900);
    assert.equal(r.mode, 'atacado');
    assert.equal(r.subtotalCents, 19900);

    // Na tela, com a soma em ponto flutuante (10 x 19,90 = 198,99999...), tambem.
    assert.equal(tela([{ produto: dezPor1990, quantidade: 10 }]).mode, 'atacado');
    assert.equal(Tela.priceMode([{ price: 19.9, quantity: 10 }]), 'atacado');
    assert.equal(Tela.priceMode([{ price: 198.99, quantity: 1 }]), 'varejo');
});

test('quem decide e a soma pelo ATACADO, nao pelo varejo', () => {
    // 5 x 32,99 = 164,95 no atacado (varejo seria 249,95, acima de 199): varejo.
    const r = cobrar([{ produto: BLUSA, quantidade: 5 }]);
    assert.equal(r.mode, 'varejo');
    assert.equal(r.subtotalCents, 5 * 4999);
});

test('carrinho misto: todas as pecas mudam de preco juntas', () => {
    const shortDoll: Produto = { basePrice: '59.99', salePrice: null, retailPrice: '69.99' };
    const abaixo = cobrar([{ produto: BLUSA, quantidade: 2 }, { produto: shortDoll, quantidade: 2 }]);
    // atacado: 2 x 32,99 + 2 x 59,99 = 185,96 -> varejo
    assert.equal(abaixo.mode, 'varejo');
    assert.deepEqual(abaixo.lines.map((l) => l.unitPriceCents), [4999, 6999]);

    const acima = cobrar([{ produto: BLUSA, quantidade: 3 }, { produto: shortDoll, quantidade: 2 }]);
    // 3 x 32,99 + 2 x 59,99 = 218,95 -> atacado
    assert.equal(acima.mode, 'atacado');
    assert.deepEqual(acima.lines.map((l) => l.unitPriceCents), [3299, 5999]);
});

test('produto SEM retail_price: varejo usa o preco de atacado (nada quebra)', () => {
    const semVarejo: Produto = { basePrice: '59.99', salePrice: '39.99', retailPrice: null };
    assert.equal(resolveRetailUnitPriceCents(semVarejo), 3999);
    assert.equal(resolveRetailUnitPriceCents({ ...semVarejo, retailPrice: undefined }), 3999);
    assert.equal(resolveRetailUnitPriceCents({ ...semVarejo, retailPrice: '0' }), 3999);
    assert.equal(resolveRetailUnitPriceCents({ ...semVarejo, retailPrice: 'abc' }), 3999);

    const r = cobrar([{ produto: semVarejo, quantidade: 1 }]);
    assert.equal(r.mode, 'varejo');
    assert.equal(r.subtotalCents, 3999);
});

test('varejo cadastrado MENOR que o atacado: vale o atacado', () => {
    assert.equal(resolveRetailUnitPriceCents({ basePrice: '59.99', salePrice: null, retailPrice: '29.99' }), 5999);
});

test('promocao programada (sale_price com janela) continua sendo o atacado', () => {
    const agora = Date.now();
    const noAr: Produto = {
        basePrice: '79.99',
        salePrice: '24.99',
        saleStart: new Date(agora - 3600_000),
        saleEnd: new Date(agora + 3600_000),
        retailPrice: '49.99',
    };
    assert.equal(resolveUnitPriceCents(noAr), 2499);
    assert.equal(resolveRetailUnitPriceCents(noAr), 4999);
    // 8 x 24,99 = 199,92 -> atacado na promocao
    assert.equal(cobrar([{ produto: noAr, quantidade: 8 }]).mode, 'atacado');

    // Janela vencida: atacado volta ao base (79,99) e o varejo (49,99) ficaria
    // abaixo dele -> vale o atacado nos dois.
    const vencida: Produto = { ...noAr, saleStart: new Date(agora - 7200_000), saleEnd: new Date(agora - 3600_000) };
    assert.equal(resolveUnitPriceCents(vencida), 7999);
    assert.equal(resolveRetailUnitPriceCents(vencida), 7999);
});

test('a tela faz a MESMA conta que o servidor', () => {
    const agora = Date.now();
    const produtos: Produto[] = [
        BLUSA,
        { basePrice: '59.99', salePrice: null, retailPrice: '69.99' },
        { basePrice: '39.90', salePrice: '19.90', retailPrice: '29.90' },
        { basePrice: '59.99', salePrice: '39.99', retailPrice: null },
        { basePrice: '59.99', salePrice: null, retailPrice: '29.99' },
        { basePrice: '79.99', salePrice: '24.99', saleStart: new Date(agora - 3600_000), saleEnd: new Date(agora + 3600_000), retailPrice: '49.99' },
        { basePrice: '79.99', salePrice: '24.99', saleStart: new Date(agora - 7200_000), saleEnd: new Date(agora - 3600_000), retailPrice: '49.99' },
    ];
    // Todas as combinacoes de 1 a 3 produtos com 1 a 9 pecas cada.
    for (let a = 0; a < produtos.length; a++) {
        for (let b = a; b < produtos.length; b++) {
            for (let qa = 1; qa <= 9; qa += 2) {
                for (let qb = 1; qb <= 9; qb += 2) {
                    const carrinho = a === b
                        ? [{ produto: produtos[a], quantidade: qa }]
                        : [{ produto: produtos[a], quantidade: qa }, { produto: produtos[b], quantidade: qb }];
                    const s = cobrar(carrinho);
                    const t = tela(carrinho);
                    const onde = JSON.stringify(carrinho);
                    assert.equal(t.mode, s.mode, `modo diferente em ${onde}`);
                    assert.equal(t.subtotalCents, s.subtotalCents, `subtotal diferente em ${onde}`);
                    assert.equal(t.faltaCents, s.missingCents, `"faltam" diferente em ${onde}`);
                }
            }
        }
    }
});

test('carrinho antigo da tela (sem retailPrice) cobra o atacado', () => {
    const itens = [{ price: 32.99, quantity: 2 }];
    assert.equal(Tela.priceMode(itens), 'varejo');
    assert.equal(Tela.chargedSubtotal(itens), 65.98);
    assert.deepEqual(Tela.applyPriceMode(itens).map((i) => i.price), [32.99]);
});

test('Termo de Revenda: só no atacado e só com o termo ligado (15/12)', () => {
    assert.equal(exigeTermoDeRevenda(true, 'atacado'), true);
    assert.equal(exigeTermoDeRevenda(true, 'varejo'), false);
    assert.equal(exigeTermoDeRevenda(false, 'atacado'), false);
    assert.equal(exigeTermoDeRevenda(false, 'varejo'), false);
});
