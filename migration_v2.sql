-- ================================================================
-- MIGRAÇÃO v2: Motor Genealógico Inspirado no FamilySearch
-- Compatível com MySQL 5.6, 5.7 e 8.0 / phpMyAdmin
-- ================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ================================================================
-- 1. ADICIONAR COLUNAS À TABELA PESSOAS
--    (Colunas simples — falharão com "Duplicate column name"
--     se já existirem, o que é seguro ignorar)
-- ================================================================
ALTER TABLE pessoas ADD COLUMN uuid VARCHAR(36) AFTER id;
ALTER TABLE pessoas ADD COLUMN ativo TINYINT(1) NOT NULL DEFAULT 1 AFTER foto;
ALTER TABLE pessoas ADD COLUMN merged_into_id INT NULL AFTER ativo;

-- Gerar UUIDs para registos existentes
UPDATE pessoas SET uuid = UUID() WHERE uuid IS NULL OR uuid = '';

-- Índice único no uuid (separado para ser ignorável)
ALTER TABLE pessoas ADD UNIQUE INDEX idx_pessoas_uuid (uuid);

-- FK para merged_into (ignorar erro 1061 = índice duplicado no phpMyAdmin)
ALTER TABLE pessoas ADD CONSTRAINT fk_merged_into
  FOREIGN KEY (merged_into_id) REFERENCES pessoas(id) ON DELETE SET NULL;


-- ================================================================
-- 2. CRIAR TABELA FAMILIAS
-- ================================================================
CREATE TABLE IF NOT EXISTS familias (
  id               INT PRIMARY KEY AUTO_INCREMENT,
  uuid             VARCHAR(36) UNIQUE NOT NULL,
  marido_id        INT,
  esposa_id        INT,
  tipo             ENUM('casamento','uniao_facto','desconhecido') DEFAULT 'casamento',
  data_casamento   DATE,
  local_casamento  VARCHAR(255),
  notas            TEXT,
  criado_em        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_fam_marido FOREIGN KEY (marido_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_fam_esposa FOREIGN KEY (esposa_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  INDEX idx_marido (marido_id),
  INDEX idx_esposa (esposa_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 3. CRIAR TABELA FAMILIAS_MEMBROS
-- ================================================================
CREATE TABLE IF NOT EXISTS familias_membros (
  id                INT PRIMARY KEY AUTO_INCREMENT,
  familia_id        INT NOT NULL,
  pessoa_id         INT NOT NULL,
  papel             ENUM('filho','filha','adotado','acolhido') DEFAULT 'filho',
  ordem_nascimento  SMALLINT,
  CONSTRAINT fk_fm_familia FOREIGN KEY (familia_id) REFERENCES familias(id)  ON DELETE CASCADE,
  CONSTRAINT fk_fm_pessoa  FOREIGN KEY (pessoa_id)  REFERENCES pessoas(id)   ON DELETE CASCADE,
  UNIQUE KEY uk_familia_pessoa (familia_id, pessoa_id),
  INDEX idx_pessoa (pessoa_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 4. CRIAR TABELA FACTOS
-- ================================================================
CREATE TABLE IF NOT EXISTS factos (
  id               INT PRIMARY KEY AUTO_INCREMENT,
  pessoa_id        INT,
  familia_id       INT,
  tipo             ENUM('nascimento','batismo','casamento','obito','residencia','profissao','emigracao','outro') NOT NULL,
  data_facto       DATE,
  data_facto_texto VARCHAR(100),
  local_facto      VARCHAR(255),
  descricao        TEXT,
  criado_em        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_facto_pessoa  FOREIGN KEY (pessoa_id)  REFERENCES pessoas(id)  ON DELETE CASCADE,
  CONSTRAINT fk_facto_familia FOREIGN KEY (familia_id) REFERENCES familias(id) ON DELETE CASCADE,
  INDEX idx_pessoa  (pessoa_id),
  INDEX idx_familia (familia_id),
  INDEX idx_tipo    (tipo),
  INDEX idx_data    (data_facto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 5. CRIAR TABELA FONTES
-- ================================================================
CREATE TABLE IF NOT EXISTS fontes (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  titulo      VARCHAR(255) NOT NULL,
  tipo        ENUM('registo_paroquial','registo_civil','censo','documento','fotografia','oral','url','outro') DEFAULT 'outro',
  referencia  VARCHAR(500),
  url         VARCHAR(1000),
  notas       TEXT,
  criado_em   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_tipo (tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 6. CRIAR TABELA FACTO_FONTES (ligação many-to-many)
-- ================================================================
CREATE TABLE IF NOT EXISTS facto_fontes (
  id        INT PRIMARY KEY AUTO_INCREMENT,
  facto_id  INT NOT NULL,
  fonte_id  INT NOT NULL,
  citacao   TEXT,
  CONSTRAINT fk_ff_facto FOREIGN KEY (facto_id) REFERENCES factos(id) ON DELETE CASCADE,
  CONSTRAINT fk_ff_fonte FOREIGN KEY (fonte_id) REFERENCES fontes(id) ON DELETE CASCADE,
  UNIQUE KEY uk_facto_fonte (facto_id, fonte_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 7. CRIAR TABELA REVISOES (histórico imutável)
-- ================================================================
CREATE TABLE IF NOT EXISTS revisoes (
  id             INT PRIMARY KEY AUTO_INCREMENT,
  entidade_tipo  ENUM('pessoa','familia','facto','fonte','relacionamento') NOT NULL,
  entidade_id    INT NOT NULL,
  campo          VARCHAR(100),
  valor_anterior TEXT,
  valor_novo     TEXT,
  acao           ENUM('criar','editar','eliminar','merge','reverter') NOT NULL,
  usuario        VARCHAR(100) DEFAULT 'admin',
  motivo         TEXT,
  snapshot_json  MEDIUMTEXT,
  data_revisao   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_entidade (entidade_tipo, entidade_id),
  INDEX idx_data     (data_revisao),
  INDEX idx_acao     (acao)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 8. CRIAR TABELA SUGESTOES_DUPLICADOS
-- ================================================================
CREATE TABLE IF NOT EXISTS sugestoes_duplicados (
  id             INT PRIMARY KEY AUTO_INCREMENT,
  pessoa_a_id    INT NOT NULL,
  pessoa_b_id    INT NOT NULL,
  tipo_sugestao  ENUM('duplicado','familia_link') DEFAULT 'duplicado',
  score          DECIMAL(5,4) NOT NULL,
  status         ENUM('pendente','aceite','rejeitado','ignorado') DEFAULT 'pendente',
  detalhes_json  TEXT,
  criado_em      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processado_em  TIMESTAMP NULL,
  CONSTRAINT fk_sd_pessoa_a FOREIGN KEY (pessoa_a_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  CONSTRAINT fk_sd_pessoa_b FOREIGN KEY (pessoa_b_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  UNIQUE KEY uk_par (pessoa_a_id, pessoa_b_id, tipo_sugestao),
  INDEX idx_status (status),
  INDEX idx_score  (score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 9. MIGRAÇÃO: Criar famílias a partir dos casais existentes
-- ================================================================

-- 9a. Pares pai + mãe
INSERT IGNORE INTO familias (uuid, marido_id, esposa_id, tipo, data_casamento, local_casamento)
SELECT
  UUID(),
  sub.pai_id,
  sub.mae_id,
  'casamento',
  COALESCE(pai.data_casamento, mae.data_casamento),
  COALESCE(pai.local_casamento, mae.local_casamento)
FROM (
  SELECT DISTINCT pai_id, mae_id
  FROM pessoas
  WHERE pai_id IS NOT NULL AND pai_id != 0
    AND mae_id IS NOT NULL AND mae_id != 0
) sub
LEFT JOIN pessoas pai ON pai.id = sub.pai_id
LEFT JOIN pessoas mae ON mae.id = sub.mae_id;

-- 9b. Cônjuges sem filhos em comum
INSERT IGNORE INTO familias (uuid, marido_id, esposa_id, tipo, data_casamento, local_casamento)
SELECT
  UUID(),
  CASE WHEN p.genero = 'M' THEN p.id ELSE p.conjuge_id END,
  CASE WHEN p.genero = 'F' THEN p.id ELSE p.conjuge_id END,
  'casamento',
  p.data_casamento,
  p.local_casamento
FROM pessoas p
WHERE p.conjuge_id IS NOT NULL AND p.conjuge_id != 0
  AND NOT EXISTS (
    SELECT 1 FROM familias f
    WHERE (f.marido_id = p.id AND f.esposa_id = p.conjuge_id)
       OR (f.marido_id = p.conjuge_id AND f.esposa_id = p.id)
  )
GROUP BY LEAST(p.id, p.conjuge_id), GREATEST(p.id, p.conjuge_id);

-- 9c. Pai solteiro
INSERT IGNORE INTO familias (uuid, marido_id, esposa_id, tipo)
SELECT UUID(), sub.pai_id, NULL, 'desconhecido'
FROM (
  SELECT DISTINCT pai_id FROM pessoas
  WHERE pai_id IS NOT NULL AND pai_id != 0
    AND (mae_id IS NULL OR mae_id = 0)
) sub
WHERE NOT EXISTS (
  SELECT 1 FROM familias f
  WHERE f.marido_id = sub.pai_id AND f.esposa_id IS NULL
);

-- 9d. Mãe solteira
INSERT IGNORE INTO familias (uuid, esposa_id, marido_id, tipo)
SELECT UUID(), sub.mae_id, NULL, 'desconhecido'
FROM (
  SELECT DISTINCT mae_id FROM pessoas
  WHERE mae_id IS NOT NULL AND mae_id != 0
    AND (pai_id IS NULL OR pai_id = 0)
) sub
WHERE NOT EXISTS (
  SELECT 1 FROM familias f
  WHERE f.esposa_id = sub.mae_id AND f.marido_id IS NULL
);


-- ================================================================
-- 10. MIGRAÇÃO: Ligar filhos às famílias
-- ================================================================
INSERT IGNORE INTO familias_membros (familia_id, pessoa_id, papel)
SELECT
  f.id,
  p.id,
  CASE WHEN p.genero = 'F' THEN 'filha' ELSE 'filho' END
FROM pessoas p
JOIN familias f ON (
  (f.marido_id = p.pai_id AND f.esposa_id = p.mae_id)
  OR (f.marido_id = p.pai_id  AND (p.mae_id IS NULL OR p.mae_id = 0) AND f.esposa_id IS NULL)
  OR (f.esposa_id = p.mae_id  AND (p.pai_id IS NULL OR p.pai_id = 0) AND f.marido_id IS NULL)
)
WHERE p.pai_id IS NOT NULL OR p.mae_id IS NOT NULL;


-- ================================================================
-- 11. MIGRAÇÃO: Criar factos a partir dos campos legados
-- ================================================================

-- Nascimentos
INSERT INTO factos (pessoa_id, tipo, data_facto, local_facto)
SELECT id, 'nascimento', data_nascimento, local_nascimento
FROM pessoas
WHERE data_nascimento IS NOT NULL
   OR (local_nascimento IS NOT NULL AND local_nascimento != '');

-- Batismos
INSERT INTO factos (pessoa_id, tipo, data_facto)
SELECT id, 'batismo', data_batismo
FROM pessoas
WHERE data_batismo IS NOT NULL;

-- Óbitos
INSERT INTO factos (pessoa_id, tipo, data_facto, local_facto)
SELECT id, 'obito', data_falecimento, local_falecimento
FROM pessoas
WHERE data_falecimento IS NOT NULL
   OR (local_falecimento IS NOT NULL AND local_falecimento != '');

-- Casamentos (ligados às famílias criadas em 9a/9b)
INSERT INTO factos (pessoa_id, familia_id, tipo, data_facto, local_facto)
SELECT
  p.id,
  f.id,
  'casamento',
  COALESCE(p.data_casamento, f.data_casamento),
  COALESCE(p.local_casamento, f.local_casamento)
FROM pessoas p
JOIN familias f ON (f.marido_id = p.id OR f.esposa_id = p.id)
WHERE p.data_casamento IS NOT NULL
   OR (p.local_casamento IS NOT NULL AND p.local_casamento != '');


-- ================================================================
-- 12. MIGRAÇÃO: Padrinhos → tabela relacionamentos
-- ================================================================
INSERT IGNORE INTO relacionamentos (pessoa1_id, pessoa2_id, tipo)
SELECT padrinho_id, id, 'padrinho'
FROM pessoas
WHERE padrinho_id IS NOT NULL AND padrinho_id != 0;

INSERT IGNORE INTO relacionamentos (pessoa1_id, pessoa2_id, tipo)
SELECT madrinha_id, id, 'madrinha'
FROM pessoas
WHERE madrinha_id IS NOT NULL AND madrinha_id != 0;


-- ================================================================
-- 13. Registar a migração no histórico
-- ================================================================
INSERT INTO revisoes (entidade_tipo, entidade_id, campo, valor_novo, acao, motivo)
VALUES ('pessoa', 0, 'schema_version', '2.0', 'criar',
        'Migração para Motor Genealógico v2 - FamilySearch-inspired');


-- ================================================================
-- Reativar FK checks
-- ================================================================
SET FOREIGN_KEY_CHECKS = 1;


-- ================================================================
-- VERIFICAÇÃO FINAL — deverá mostrar contagens > 0
-- ================================================================
SELECT 'MIGRAÇÃO COMPLETA' AS status;
SELECT 'pessoas'           AS tabela, COUNT(*) AS registos FROM pessoas
UNION ALL
SELECT 'familias',            COUNT(*) FROM familias
UNION ALL
SELECT 'familias_membros',    COUNT(*) FROM familias_membros
UNION ALL
SELECT 'factos',              COUNT(*) FROM factos
UNION ALL
SELECT 'fontes',              COUNT(*) FROM fontes
UNION ALL
SELECT 'revisoes',            COUNT(*) FROM revisoes
UNION ALL
SELECT 'sugestoes_duplicados',COUNT(*) FROM sugestoes_duplicados;
