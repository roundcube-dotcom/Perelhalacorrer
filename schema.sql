-- ========================
-- Genealogia Database Schema
-- ========================

-- Create database (opcional - já deve existir)
-- CREATE DATABASE IF NOT EXISTS acab_genea;
-- USE acab_genea;

-- ========================
-- Tabela PESSOAS
-- ========================
CREATE TABLE IF NOT EXISTS pessoas (
  id INT PRIMARY KEY AUTO_INCREMENT,
  
  -- Identificação
  nome VARCHAR(100) NOT NULL,
  apelido VARCHAR(100),
  alcunha VARCHAR(150),
  
  -- Nascimento
  data_nascimento DATE,
  local_nascimento VARCHAR(255),
  
  -- Batismo
  data_batismo DATE,
  
  -- Casamento
  data_casamento DATE,
  local_casamento VARCHAR(255),
  
  -- Cônjuge
  conjuge_id INT,
  
  -- Falecimento
  data_falecimento DATE,
  local_falecimento VARCHAR(255),
  causa_morte TEXT,
  
  -- Árvorte Genealógica - Paternidade
  pai_id INT,
  mae_id INT,
  
  -- Árvorte Genealógica - Avós Paternos
  avo_paterno_id INT,
  ava_paterna_id INT,
  
  -- Árvorte Genealógica - Avós Maternos
  avo_materno_id INT,
  ava_materna_id INT,
  
  -- Padrinhos
  padrinho_id INT,
  madrinha_id INT,
  
  -- Notas e Auditoria
  notas TEXT,
  biografia TEXT COMMENT 'Biografia da pessoa (usada na página Personalidades)',
  foto VARCHAR(255) COMMENT 'Caminho para a foto da pessoa',
  genero CHAR(1) COMMENT 'M = Masculino, F = Feminino',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- Foreign Keys
  CONSTRAINT fk_conjuge FOREIGN KEY (conjuge_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_pai FOREIGN KEY (pai_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_mae FOREIGN KEY (mae_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_avo_paterno FOREIGN KEY (avo_paterno_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_ava_paterna FOREIGN KEY (ava_paterna_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_avo_materno FOREIGN KEY (avo_materno_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_ava_materna FOREIGN KEY (ava_materna_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_padrinho FOREIGN KEY (padrinho_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  CONSTRAINT fk_madrinha FOREIGN KEY (madrinha_id) REFERENCES pessoas(id) ON DELETE SET NULL,
  
  -- Índices
  INDEX idx_nome (nome),
  INDEX idx_apelido (apelido),
  INDEX idx_data_nascimento (data_nascimento),
  INDEX idx_pai_id (pai_id),
  INDEX idx_mae_id (mae_id),
  INDEX idx_conjuge_id (conjuge_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela RELACIONAMENTOS (para relacionamentos adicionais)
-- ========================
CREATE TABLE IF NOT EXISTS relacionamentos (
  id INT PRIMARY KEY AUTO_INCREMENT,
  pessoa1_id INT NOT NULL,
  pessoa2_id INT NOT NULL,
  tipo VARCHAR(50) NOT NULL COMMENT 'pai, mae, conjuge, irm, tio, prima, etc',
  notas TEXT,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_rel_pessoa1 FOREIGN KEY (pessoa1_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  CONSTRAINT fk_rel_pessoa2 FOREIGN KEY (pessoa2_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  UNIQUE KEY uk_relacionamento (pessoa1_id, pessoa2_id, tipo),
  INDEX idx_pessoa1 (pessoa1_id),
  INDEX idx_pessoa2 (pessoa2_id),
  INDEX idx_tipo (tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela DOCUMENTOS (para guardar scans/documentos)
-- ========================
CREATE TABLE IF NOT EXISTS documentos (
  id INT PRIMARY KEY AUTO_INCREMENT,
  pessoa_id INT NOT NULL,
  tipo VARCHAR(50) COMMENT 'batismo, casamento, falecimento, foto, etc',
  descricao VARCHAR(255),
  caminho_ficheiro VARCHAR(500),
  data_upload TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_doc_pessoa FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  INDEX idx_pessoa_id (pessoa_id),
  INDEX idx_tipo (tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela OBSERVACOES (histórico de alterações)
-- ========================
CREATE TABLE IF NOT EXISTS observacoes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  pessoa_id INT NOT NULL,
  observacao TEXT NOT NULL,
  data_obs TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  usuario VARCHAR(100),
  
  CONSTRAINT fk_obs_pessoa FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  INDEX idx_pessoa_id (pessoa_id),
  INDEX idx_data_obs (data_obs)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Alguns dados exemplo (comentado - descomente para testar)
-- ========================
/*
INSERT INTO pessoas (nome, apelido, genero, data_nascimento, local_nascimento, notas)
VALUES 
  ('João', 'Silva', 'M', '1950-01-15', 'Brás', 'Exemplo de pessoa ancestral'),
  ('Maria', 'Santos', 'F', '1952-03-22', 'Brás', 'Esposa do João'),
  ('Carlos', 'Silva', 'M', '1975-06-10', 'Barcelos', 'Filho do João');

-- Atualizar relacionamentos (após inserir as pessoas)
UPDATE pessoas SET 
  mae_id = 2,
  pai_id = 1
WHERE id = 3;
*/

-- ========================
-- Views úteis
-- ========================

-- Ver árvore completa de uma pessoa
CREATE OR REPLACE VIEW v_arvore_completa AS
SELECT 
  p.id,
  p.nome,
  p.apelido,
  p.genero,
  p.data_nascimento,
  p.data_falecimento,
  pai.nome AS pai_nome,
  mae.nome AS mae_nome,
  avo_pat.nome AS avo_paterno_nome,
  ava_pat.nome AS ava_paterna_nome,
  avo_mat.nome AS avo_materno_nome,
  ava_mat.nome AS ava_materna_nome,
  conjuge.nome AS conjuge_nome,
  padrinho.nome AS padrinho_nome,
  madrinha.nome AS madrinha_nome
FROM pessoas p
LEFT JOIN pessoas pai ON p.pai_id = pai.id
LEFT JOIN pessoas mae ON p.mae_id = mae.id
LEFT JOIN pessoas avo_pat ON p.avo_paterno_id = avo_pat.id
LEFT JOIN pessoas ava_pat ON p.ava_paterna_id = ava_pat.id
LEFT JOIN pessoas avo_mat ON p.avo_materno_id = avo_mat.id
LEFT JOIN pessoas ava_mat ON p.ava_materna_id = ava_mat.id
LEFT JOIN pessoas conjuge ON p.conjuge_id = conjuge.id
LEFT JOIN pessoas padrinho ON p.padrinho_id = padrinho.id
LEFT JOIN pessoas madrinha ON p.madrinha_id = madrinha.id;

-- Ver pessoas vivas (sem data de falecimento)
CREATE OR REPLACE VIEW v_pessoas_vivas AS
SELECT 
  id,
  nome,
  apelido,
  data_nascimento,
  YEAR(CURDATE()) - YEAR(data_nascimento) AS idade
FROM pessoas
WHERE data_falecimento IS NULL
ORDER BY nome;

-- Ver pessoas falecidas
CREATE OR REPLACE VIEW v_pessoas_falecidas AS
SELECT 
  id,
  nome,
  apelido,
  data_nascimento,
  data_falecimento,
  YEAR(data_falecimento) - YEAR(data_nascimento) AS idade_falecimento,
  causa_morte
FROM pessoas
WHERE data_falecimento IS NOT NULL
ORDER BY data_falecimento DESC;

-- Ver casamentos
CREATE OR REPLACE VIEW v_casamentos AS
SELECT 
  p1.id AS pessoa1_id,
  p1.nome AS pessoa1_nome,
  p1.apelido AS pessoa1_apelido,
  p2.id AS pessoa2_id,
  p2.nome AS pessoa2_nome,
  p2.apelido AS pessoa2_apelido,
  p1.data_casamento,
  p1.local_casamento
FROM pessoas p1
LEFT JOIN pessoas p2 ON p1.conjuge_id = p2.id
WHERE p1.data_casamento IS NOT NULL
ORDER BY p1.data_casamento DESC;

-- ========================
-- MIGRAÃÃES (executar na BD jÃ¡ existente)
-- ========================

-- Adicionar coluna alcunha se ainda nÃ£o existir
ALTER TABLE pessoas
  ADD COLUMN IF NOT EXISTS alcunha VARCHAR(150) AFTER apelido;

-- ========================-- Tabela HISTÓRIA da FREGUESIA
-- ========================
CREATE TABLE IF NOT EXISTS freguesia_history (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  year INT NOT NULL,
  content LONGTEXT NOT NULL,
  image VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_year (year),
  INDEX idx_title (title),
  FULLTEXT idx_content (content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela CONTOS e TRADIÇÕES
-- ========================
CREATE TABLE IF NOT EXISTS freguesia_stories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255),
  content LONGTEXT NOT NULL,
  category VARCHAR(50) DEFAULT 'tradição' COMMENT 'tradição, lenda, conto popular, memória, outro',
  image VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_category (category),
  INDEX idx_title (title),
  FULLTEXT idx_content (content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela PERSONALIDADES NOTÁVEIS
-- ========================
CREATE TABLE IF NOT EXISTS notable_people (
  id INT PRIMARY KEY AUTO_INCREMENT,
  person_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description LONGTEXT NOT NULL,
  achievements LONGTEXT,
  image VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_notable_pessoa FOREIGN KEY (person_id) REFERENCES pessoas(id) ON DELETE CASCADE,
  INDEX idx_person_id (person_id),
  INDEX idx_title (title),
  FULLTEXT idx_description (description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela PATRIMÓNIO
-- ========================
CREATE TABLE IF NOT EXISTS patrimonio (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  location VARCHAR(255),
  description LONGTEXT NOT NULL,
  category VARCHAR(50) DEFAULT 'monumento' COMMENT 'monumento, religioso, natural, arqueologico, outro',
  image VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_category (category),
  INDEX idx_title (title),
  FULLTEXT idx_description (description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela FRONTPAGE CONFIG
-- ========================
CREATE TABLE IF NOT EXISTS frontpage_config (
  id INT PRIMARY KEY AUTO_INCREMENT,
  config_json JSON NOT NULL,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert initial empty config if it doesn't exist
INSERT IGNORE INTO frontpage_config (id, config_json) VALUES (1, '{}');

-- ========================
-- Tabela GALERIA DE FOTOS
-- ========================
CREATE TABLE IF NOT EXISTS gallery_photos (
  id INT PRIMARY KEY AUTO_INCREMENT,
  filename VARCHAR(255) NOT NULL,
  caption VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- FIM DO SCHEMA
-- ========================

-- ========================
-- Tabela NEWS CATEGORIES (Separadores)
-- ========================
CREATE TABLE IF NOT EXISTS news_categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  image VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================
-- Tabela NEWS ITEMS (Notícias)
-- ========================
CREATE TABLE IF NOT EXISTS news_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  category_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  year INT NOT NULL,
  publication_date DATE NOT NULL,
  content LONGTEXT NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_news_category FOREIGN KEY (category_id) REFERENCES news_categories(id) ON DELETE CASCADE,
  INDEX idx_category (category_id),
  INDEX idx_year (year),
  INDEX idx_pub_date (publication_date),
  FULLTEXT idx_content (content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
