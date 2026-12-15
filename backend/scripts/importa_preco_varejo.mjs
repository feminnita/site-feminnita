/**
 * Importa o PRECO DE VAREJO (products.retail_price) a partir da planilha da
 * Gestao (aba Tray, coluna "Varejo"), exportada em CSV.
 *
 * Padrao = ENSAIO: le, confere e mostra o que mudaria. Nao grava nada.
 * So grava com --aplicar, numa transacao, e antes salva os valores de hoje em
 * _antes_preco_varejo_<data>.json (para desfazer).
 *
 * Uso:
 *   node scripts/importa_preco_varejo.mjs planilha.csv             (ensaio)
 *   node scripts/importa_preco_varejo.mjs planilha.csv --aplicar
 *
 * A planilha precisa de um cabecalho com:
 *   - uma coluna de codigo: "Código", "Codigo", "SKU", "Cod" ou "Code"
 *   - uma coluna com "Varejo" no nome
 * Separador ; ou , (detectado pelo cabecalho). Valores aceitos: 49,99 | 49.99 |
 * R$ 49,99 | 1.234,56. Celula vazia = linha ignorada (nao apaga varejo).
 *
 * Casamento: pelo products.code exato; se nao achar, pelo codigo pai (os
 * digitos do comeco, "59000-P-PRETO" -> "59000"). Se o mesmo produto aparecer
 * com dois varejos diferentes, NAO grava esse produto e avisa.
 *
 * Exige a migracao scripts/0029_preco_de_varejo.sql ja aplicada.
 */
import 'dotenv/config';
import fs from 'node:fs';
import pg from 'pg';

const APLICAR = process.argv.includes('--aplicar');
const arquivo = process.argv.slice(2).find((a) => !a.startsWith('--'));

if (!arquivo) {
    console.error('Uso: node scripts/importa_preco_varejo.mjs <planilha.csv> [--aplicar]');
    process.exit(1);
}

// ---------------------------------------------------------------- planilha
function lerCsv(texto) {
    const primeira = texto.split(/\r?\n/, 1)[0] ?? '';
    const sep = (primeira.match(/;/g) ?? []).length >= (primeira.match(/,/g) ?? []).length ? ';' : ',';
    const linhas = [];
    let campo = '';
    let linha = [];
    let aspas = false;
    for (let i = 0; i < texto.length; i++) {
        const c = texto[i];
        if (aspas) {
            if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
            else if (c === '"') aspas = false;
            else campo += c;
        } else if (c === '"') aspas = true;
        else if (c === sep) { linha.push(campo); campo = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && texto[i + 1] === '\n') i++;
            linha.push(campo); campo = '';
            if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
            linha = [];
        } else campo += c;
    }
    linha.push(campo);
    if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
    return linhas;
}

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** "R$ 1.234,56" -> 1234.56 ; invalido -> NaN */
function valorEmReais(bruto) {
    let s = String(bruto ?? '').replace(/R\$/i, '').replace(/\s/g, '');
    if (s === '') return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

const linhas = lerCsv(fs.readFileSync(arquivo, 'utf8').replace(/^﻿/, ''));
const cabecalho = (linhas.shift() ?? []).map(semAcento);
const colCodigo = cabecalho.findIndex((h) => ['codigo', 'sku', 'cod', 'code', 'codigo do produto'].includes(h));
const colVarejo = cabecalho.findIndex((h) => h.includes('varejo'));
if (colCodigo < 0 || colVarejo < 0) {
    console.error(`Cabecalho sem coluna de codigo e/ou de varejo. Li: ${JSON.stringify(cabecalho)}`);
    process.exit(1);
}

const planilha = [];
const invalidos = [];
for (const [i, l] of linhas.entries()) {
    const codigo = String(l[colCodigo] ?? '').trim();
    const valor = valorEmReais(l[colVarejo]);
    if (!codigo || valor === null) continue;
    if (Number.isNaN(valor) || valor <= 0) { invalidos.push({ linha: i + 2, codigo, valor: l[colVarejo] }); continue; }
    planilha.push({ linha: i + 2, codigo, valor });
}

// ---------------------------------------------------------------- banco
const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

try {
    await cliente.connect();

    const { rows: coluna } = await cliente.query(
        `select 1 from information_schema.columns where table_name = 'products' and column_name = 'retail_price'`,
    );
    if (coluna.length === 0) {
        console.error('A coluna products.retail_price nao existe. Rode antes scripts/0029_preco_de_varejo.sql.');
        process.exit(1);
    }

    const { rows: produtos } = await cliente.query(
        `select id, code, name, active, base_price, sale_price, retail_price from products`,
    );
    const porCodigo = new Map(produtos.filter((p) => p.code).map((p) => [String(p.code).trim().toUpperCase(), p]));

    // produto -> valores da planilha
    const propostas = new Map();
    const naoAchados = [];
    for (const item of planilha) {
        const exato = porCodigo.get(item.codigo.toUpperCase());
        const pai = exato ? null : porCodigo.get((item.codigo.match(/^\d+/) ?? [''])[0]);
        const produto = exato ?? pai;
        if (!produto) { naoAchados.push(item); continue; }
        const lista = propostas.get(produto.id) ?? { produto, valores: new Set(), linhas: [], peloPai: false };
        lista.valores.add(item.valor.toFixed(2));
        lista.linhas.push(item.linha);
        if (pai) lista.peloPai = true;
        propostas.set(produto.id, lista);
    }

    const mudar = [];
    const iguais = [];
    const conflitos = [];
    const abaixoDoAtacado = [];
    for (const { produto, valores, linhas: ls, peloPai } of propostas.values()) {
        if (valores.size > 1) { conflitos.push({ code: produto.code, valores: [...valores], linhas: ls }); continue; }
        const novo = [...valores][0];
        const atual = produto.retail_price == null ? null : Number(produto.retail_price).toFixed(2);
        const atacado = Number(produto.sale_price ?? produto.base_price);
        if (Number(novo) < atacado) abaixoDoAtacado.push({ code: produto.code, varejo: novo, atacadoHoje: atacado.toFixed(2) });
        if (atual === novo) iguais.push(produto.code);
        else mudar.push({ id: produto.id, code: produto.code, nome: produto.name, de: atual, para: novo, peloPai });
    }

    const recebem = new Set([...mudar.map((m) => m.id), ...produtos.filter((p) => p.retail_price != null).map((p) => p.id)]);
    const ativosSemVarejo = produtos.filter((p) => p.active && !recebem.has(p.id) && !conflitos.some((c) => c.code === p.code));

    console.log(`planilha: ${planilha.length} linhas com varejo; ${invalidos.length} invalidas`);
    console.log(`produtos casados: ${propostas.size} | a mudar: ${mudar.length} | ja iguais: ${iguais.length} | conflitos: ${conflitos.length}`);
    console.log('\n-- vai mudar --');
    for (const m of mudar) console.log(`  ${m.code}\t${m.de ?? '(vazio)'} -> ${m.para}${m.peloPai ? '\t(casado pelo codigo pai)' : ''}\t${m.nome}`);
    if (conflitos.length) {
        console.log('\n-- CONFLITO (mesmo produto com varejos diferentes; NAO sera gravado) --');
        for (const c of conflitos) console.log(`  ${c.code}\t${c.valores.join(' / ')}\tlinhas ${c.linhas.join(', ')}`);
    }
    if (abaixoDoAtacado.length) {
        console.log('\n-- varejo MENOR que o atacado de hoje (a loja cobra o atacado nesses) --');
        for (const a of abaixoDoAtacado) console.log(`  ${a.code}\tvarejo ${a.varejo} < atacado ${a.atacadoHoje}`);
    }
    if (invalidos.length) {
        console.log('\n-- valores invalidos na planilha (ignorados) --');
        for (const x of invalidos) console.log(`  linha ${x.linha}\t${x.codigo}\t"${x.valor}"`);
    }
    if (naoAchados.length) {
        console.log('\n-- codigos da planilha que nao existem na loja (ignorados) --');
        for (const x of naoAchados) console.log(`  linha ${x.linha}\t${x.codigo}\t${x.valor.toFixed(2)}`);
    }
    console.log(`\n-- produtos ATIVOS que ficam SEM varejo (pagam o atacado tambem no varejo): ${ativosSemVarejo.length} --`);
    for (const p of ativosSemVarejo) console.log(`  ${p.code ?? '(sem codigo)'}\t${p.name}`);

    if (!APLICAR) {
        console.log('\n(ensaio: nada foi gravado — rode com --aplicar)');
        process.exit(0);
    }
    if (mudar.length === 0) {
        console.log('\nnada a gravar.');
        process.exit(0);
    }

    const backup = `_antes_preco_varejo_${new Date().toISOString().slice(0, 10)}.json`;
    fs.writeFileSync(backup, JSON.stringify(mudar.map(({ id, code, de }) => ({ id, code, retail_price: de })), null, 2));
    console.log(`\nvalores de hoje salvos em ${backup}`);

    await cliente.query('begin');
    for (const m of mudar) {
        await cliente.query('update products set retail_price = $1 where id = $2', [m.para, m.id]);
    }
    await cliente.query('commit');
    console.log(`gravado: ${mudar.length} produtos.`);
} catch (erro) {
    await cliente.query('rollback').catch(() => {});
    console.error('Falhou (nada foi gravado):', erro);
    process.exitCode = 1;
} finally {
    await cliente.end().catch(() => {});
}
