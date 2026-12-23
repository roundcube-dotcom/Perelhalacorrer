# Schema da Base de Dados Genealogia

Este ficheiro (`schema.sql`) contém toda a estrutura da base de dados necessária para a aplicação de genealogia.

## 📋 Conteúdo

O ficheiro inclui:

1. **Tabela PESSOAS** - Informações completas sobre cada membro da família
2. **Tabela RELACIONAMENTOS** - Relacionamentos adicionais entre pessoas
3. **Tabela DOCUMENTOS** - Armazena referências a documentos/ficheiros
4. **Tabela OBSERVACOES** - Histórico de alterações e anotações
5. **Views** - Consultas predefinidas úteis

## 📝 Campos da Tabela PESSOAS

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `id` | INT | ID único (auto-incremento) |
| `nome` | VARCHAR(100) | Nome próprio |
| `apelido` | VARCHAR(100) | Apelido/Sobrenome |
| `genero` | CHAR(1) | 'M' ou 'F' |
| `data_nascimento` | DATE | Data de nascimento (YYYY-MM-DD) |
| `local_nascimento` | VARCHAR(255) | Lugar de nascimento |
| `data_batismo` | DATE | Data do batismo |
| `data_casamento` | DATE | Data do casamento |
| `local_casamento` | VARCHAR(255) | Local do casamento |
| `conjuge_id` | INT | Referência ao cônjuge |
| `data_falecimento` | DATE | Data da morte |
| `local_falecimento` | VARCHAR(255) | Local da morte |
| `causa_morte` | TEXT | Causa da morte (se conhecida) |
| `pai_id` | INT | Referência ao pai |
| `mae_id` | INT | Referência à mãe |
| `avo_paterno_id` | INT | Avó paterno |
| `ava_paterna_id` | INT | Avó paterna |
| `avo_materno_id` | INT | Avó materno |
| `ava_materna_id` | INT | Avó materna |
| `padrinho_id` | INT | Padrinho do batismo |
| `madrinha_id` | INT | Madrinha do batismo |
| `notas` | TEXT | Notas e observações gerais |
| `criado_em` | TIMESTAMP | Data de criação (auto) |
| `atualizado_em` | TIMESTAMP | Data de atualização (auto) |

## 🚀 Como Executar

### Via phpMyAdmin (Recomendado para Iniciantes)

1. Aceda a: **https://acabbarcelos.pt/phpmyadmin/**
2. Faça login com:
   - Utilizador: `acab_genea`
   - Password: `genea2026mar`
3. Selecione a base de dados `acab_genea`
4. Clique no separador **"SQL"**
5. Copie todo o conteúdo do ficheiro `schema.sql`
6. Cole no editor SQL do phpMyAdmin
7. Clique no botão **"Executar"** (ou pressione Ctrl+Enter)

### Via Linha de Comando (Terminal)

**macOS/Linux:**
```bash
mysql -h acabbarcelos.pt -u acab_genea -p acab_genea < schema.sql
# Introduza a password quando pedido: genea2026mar
```

**Windows (CMD):**
```cmd
mysql -h acabbarcelos.pt -u acab_genea -p acab_genea < schema.sql
```

### Via Client MySQL Interativo

```bash
# Conectar
mysql -h acabbarcelos.pt -u acab_genea -p
# Password: genea2026mar

# Dentro do MySQL:
USE acab_genea;
# Cole aqui o conteúdo do schema.sql

# Ou use:
SOURCE /caminho/para/schema.sql;
```

## ✅ Verificar se Criou Corretamente

Após executar, verifique se as tabelas foram criadas:

```sql
-- Ver todas as tabelas
SHOW TABLES;

-- Ver estrutura da tabela pessoas
DESCRIBE pessoas;

-- Ver views criadas
SELECT * FROM information_schema.VIEWS WHERE TABLE_SCHEMA = 'acab_genea';

-- Contar linhas (deve retornar 0 inicialmente)
SELECT COUNT(*) FROM pessoas;
```

## 📊 Exemplo de Dados

Para testar com dados de exemplo, descomente a secção no final do `schema.sql`:

```sql
-- Descomente para adicionar dados de teste
INSERT INTO pessoas (nome, apelido, genero, data_nascimento, local_nascimento, notas)
VALUES 
  ('João', 'Silva', 'M', '1950-01-15', 'Brás', 'Ancestral'),
  ('Maria', 'Santos', 'F', '1952-03-22', 'Brás', 'Esposa do João');
```

## 🔍 Usar as Views

As views facilitam queries complexas:

```sql
-- Ver árvore genealógica completa
SELECT * FROM v_arvore_completa;

-- Ver pessoas vivas
SELECT * FROM v_pessoas_vivas;

-- Ver pessoas falecidas
SELECT * FROM v_pessoas_falecidas;

-- Ver casamentos
SELECT * FROM v_casamentos;
```

## 🔧 Modificações Futuras

Se precisar adicionar novos campos:

```sql
-- Exemplo: Adicionar campo para profissão
ALTER TABLE pessoas ADD COLUMN profissao VARCHAR(100);

-- Remover um campo (cuidado!)
ALTER TABLE pessoas DROP COLUMN profissao;
```

## 🚨 Backup e Restauração

### Fazer Backup
```bash
# Backup completo
mysqldump -h acabbarcelos.pt -u acab_genea -p acab_genea > backup_genealogia.sql
```

### Restaurar
```bash
mysql -h acabbarcelos.pt -u acab_genea -p acab_genea < backup_genealogia.sql
```

## 📞 Troubleshooting

| Problema | Solução |
|----------|---------|
| "Access denied" | Verifique credenciais (user/password) |
| "Table already exists" | Tabelas já foram criadas (OK para atualizar) |
| "Foreign key constraint" | Há relacionamentos conflitantes |
| "File not found" | Verifique o caminho do ficheiro SQL |

## 📌 Notas Importantes

- **Charset**: UTF-8 para suporte a caracteres especiais (ç, ã, é, etc.)
- **Índices**: Criados para melhorar performance de pesquisas
- **Foreign Keys**: Mantêm integridade referencial
- **Timestamps**: Registam automaticamente quando foi criado/modificado

## 🎯 Próximas Etapas

1. ✅ Executar o script SQL
2. ⏳ Importar dados existentes (se houver Excel/CSV)
3. ⏳ Iniciar a entrada de dados via interface web
4. ⏳ Configurar backups regulares

---

**Última atualização:** 10 de Março de 2026
