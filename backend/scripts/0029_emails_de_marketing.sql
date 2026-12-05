-- E-mails de marketing para quem ja comprou (05/12/2026): aviso de reposicao
-- ("Chegou reposicao" do painel) e novidades da semana (lancamentos).
--
-- ADITIVA e idempotente: cria duas tabelas novas e uma chave em site_settings
-- (so se ela nao existir). Nao mexe em nenhuma linha existente.
--
-- As tabelas ficam FORA do schema drizzle da loja e do painel de proposito
-- (ver EmailMarketing.Repository.ts). Um `drizzle-kit push` de qualquer um dos
-- dois projetos vai propor apagar as duas — nao aceite.
--
-- Rodar UMA vez no banco de producao (Neon), antes de LIGAR os envios. O
-- backend pode ser publicado antes: com a chave desligada o job nao toca nas
-- tabelas.
--   psql "$DATABASE_URL" -f backend/scripts/0029_emails_de_marketing.sql

-- Um registro por cliente por envio. E ele que impede repetir: (tipo,
-- referencia, cliente) e unico.
--   tipo 'reposicao'   -> referencia = id da onda em reposicao_ondas
--   tipo 'lancamentos' -> referencia = 'semana-AAAA-MM-DD' (dia do envio)
-- `token` vai no link de descadastro do e-mail.
CREATE TABLE IF NOT EXISTS "emails_marketing" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "tipo" text NOT NULL,
    "referencia" text NOT NULL,
    "customer_id" uuid NOT NULL,
    "email" text NOT NULL,
    "token" text NOT NULL,
    "enviado_em" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "emails_marketing_tipo_ref_cliente_unique" UNIQUE ("tipo", "referencia", "customer_id")
);
CREATE INDEX IF NOT EXISTS "emails_marketing_token_idx" ON "emails_marketing" ("token");

-- Uma "onda" = uma reposicao de uma cor de um produto. Aberta quando o job ve
-- a etiqueta no ar; continua a mesma enquanto a etiqueta segue marcada (ou
-- some por menos de 3 dias). `cor` e a chave sem acento/minuscula; `cor_nome`
-- e como estava no cadastro.
CREATE TABLE IF NOT EXISTS "reposicao_ondas" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "product_id" uuid NOT NULL,
    "cor" text NOT NULL,
    "cor_nome" text NOT NULL,
    "iniciada_em" timestamptz NOT NULL DEFAULT now(),
    "vista_em" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "reposicao_ondas_produto_cor_idx" ON "reposicao_ondas" ("product_id", "cor", "vista_em" DESC);

-- Chave de liga/desliga. Nasce DESLIGADA e presa as contas de teste.
-- Semanal: segunda-feira (dia_semana 1; 0 = domingo) as 9h de Brasilia.
INSERT INTO "site_settings" ("key", "value")
VALUES (
    'email_marketing',
    '{"reposicao": {"ligado": false},
      "lancamentos": {"ligado": false, "dia_semana": 1, "hora": 9},
      "so_contas_teste": true}'::jsonb
)
ON CONFLICT ("key") DO NOTHING;
