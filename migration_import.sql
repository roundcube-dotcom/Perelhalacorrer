-- ================================================================
-- MIGRAÇÃO: Sistema de Importação Excel com Revisão Manual
-- Compatível com MySQL 5.6, 5.7 e 8.0 / phpMyAdmin
-- ================================================================

-- ================================================================
-- 1. TABELA IMPORT_BATCHES — Lotes de importação
-- ================================================================
CREATE TABLE IF NOT EXISTS import_batches (
  id INT PRIMARY KEY AUTO_INCREMENT,
  filename VARCHAR(255) NOT NULL,
  tipo ENUM('casamentos','batismos','obitos') DEFAULT 'casamentos',
  total_rows INT DEFAULT 0,
  processed_rows INT DEFAULT 0,
  created_ids JSON COMMENT 'IDs de pessoas criadas neste batch (para rollback)',
  status ENUM('pendente','em_revisao','concluido','revertido') DEFAULT 'pendente',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_status (status),
  INDEX idx_criado (criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- 2. TABELA IMPORT_PENDENTES — Items pendentes de revisão
-- ================================================================
CREATE TABLE IF NOT EXISTS import_pendentes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  batch_id INT NOT NULL,
  row_index INT NOT NULL COMMENT 'Índice da linha no Excel (0-based)',
  row_data JSON NOT NULL COMMENT 'Dados brutos da linha Excel',
  pessoas_json JSON NOT NULL COMMENT 'As 6 pessoas extraídas + matches encontrados',
  status ENUM('pendente','aprovado','ignorado') DEFAULT 'pendente',
  resultado_json JSON COMMENT 'IDs criados/linkados após aprovação',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processado_em TIMESTAMP NULL,

  CONSTRAINT fk_ip_batch FOREIGN KEY (batch_id) REFERENCES import_batches(id) ON DELETE CASCADE,
  INDEX idx_batch (batch_id),
  INDEX idx_status (status),
  INDEX idx_batch_status (batch_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ================================================================
-- VERIFICAÇÃO
-- ================================================================
SELECT 'MIGRAÇÃO IMPORT COMPLETA' AS status;
SELECT 'import_batches'   AS tabela, COUNT(*) AS registos FROM import_batches
UNION ALL
SELECT 'import_pendentes', COUNT(*) FROM import_pendentes;
