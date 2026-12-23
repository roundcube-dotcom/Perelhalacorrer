# 🚀 Guia de Setup Completo - Sistema de Genealogia v2.0

## 📋 Índice
1. [Requisitos](#requisitos)
2. [Setup da Base de Dados](#setup-da-base-de-dados)
3. [Setup do Servidor API](#setup-do-servidor-api)
4. [Setup da Aplicação React](#setup-da-aplicação-react)
5. [Verificação de Funcionamento](#verificação-de-funcionamento)
6. [Deploy em Produção](#deploy-em-produção)
7. [Troubleshooting](#troubleshooting)

---

## 📦 Requisitos

### Software Necessário:
- **Node.js** 16+ com npm
- **MySQL** 5.7+ (ou MariaDB)
- **PHP** 7.4+ (se usar servidor remoto)
- **Git** (opcional, para versionamento)

### Acesso:
- Credenciais MySQL da base de dados
- Acesso SSH/FTP ao servidor remoto (se aplicável)
- Domínio/URL do servidor API

---

## Setup da Base de Dados

### Opção 1: Base de Dados Remota (acabbarcelos.pt)

#### Passo 1: Obter Credenciais
```
Host: acabbarcelos.pt
Username: acab_genea
Password: genea2026mar
Database: acab_genea
Port: 3306
```

#### Passo 2: Conectar via phpMyAdmin
1. Aceda a `https://acabbarcelos.pt/phpmyadmin`
2. Login com credenciais acima
3. Selecione database `acab_genea`

#### Passo 3: Executar Schema
1. Vá para aba "SQL"
2. Copie o conteúdo completo de `schema.sql`
3. Cole na caixa de SQL
4. Clique Execute
5. **Verificar**: Tabelas criadas (`pessoas`, `relacionamentos`, etc)

**Alternativa (via terminal com MySQL client):**
```bash
mysql -h acabbarcelos.pt -u acab_genea -p acab_genea < schema.sql
# Quando pedir password, digite: genea2026mar
```

### Opção 2: Base de Dados Local
```bash
# 1. Criar database
mysql -u root -p
> CREATE DATABASE acab_genea;
> USE acab_genea;
> ... colar conteúdo do schema.sql ...

# 2. Ou usar ficheiro:
mysql -u root -p acab_genea < schema.sql
```

**Verificar sucesso:**
```bash
mysql -u acab_genea -p acab_genea
> SHOW TABLES;
# Deve listar: documentos, observacoes, pessoas, relacionamentos
```

---

## Setup do Servidor API

### Para Servidor Remoto (acabbarcelos.pt/api.php)

#### Passo 1: Conectar via SFTP/SSH
```bash
# SSH (se disponível)
ssh user@acabbarcelos.pt

# Ou usar ferramenta como FileZilla para SFTP
# Host: acabbarcelos.pt
# Username: [seu_user]
# Password: [sua_password]
# Port: 22 (SSH) ou 21 (FTP)
```

#### Passo 2: Upload do api.php
1. Localize `api.php` no projeto (raiz)
2. Faça upload para diretório público do servidor (ex: `/public_html/` ou `/www/`)
3. Verifique caminho: `https://genea.acabbarcelos.pt/api.php`

#### Passo 3: Criar Pasta de Fotos
```bash
# Via SSH
mkdir -p /caminho/para/genea/fotos
chmod 755 /caminho/para/genea/fotos

# Ou via painel de controle do hosting
# Crie pasta `fotos` mesmo nível que `api.php`
```

#### Passo 4: Testar API
```bash
# Health check
curl -X GET "https://genea.acabbarcelos.pt/api.php/pessoas"

# Esperado: [] ou array de pessoas em JSON
```

### Para Servidor Local (npm start)

#### Passo 1: Node.js + Express
1. (Opcional) Configure `server/server.js` se quiser usar Node.js
2. Instale dependências:
```bash
npm install express mysql2 cors dotenv
```

#### Passo 2: Variáveis de Ambiente
Crie `.env`:
```
DB_HOST=localhost
DB_USER=root
DB_PASS=password
DB_NAME=acab_genea
DB_PORT=3306
API_PORT=3001
```

#### Passo 3: Iniciar Servidor
```bash
npm run server
# Ouça em http://localhost:3001
```

#### Passo 4: Atualizar URL da API
Edite `src/services/apiService.js`:
```javascript
const API_BASE_URL = 'http://localhost:3001/api.php'
```

---

## Setup da Aplicação React

### Passo 1: Instalar Dependências
```bash
cd /Users/josevale/Desktop/GENEALOGIA
npm install
```

### Passo 2: Verificar Configuração da API
Abra `src/services/apiService.js`:
```javascript
const API_BASE_URL = 'https://genea.acabbarcelos.pt/api.php'
// OU (se usar local)
const API_BASE_URL = 'http://localhost:3001/api.php'
```

### Passo 3: Configurar para Desenvolvimento
```bash
npm run dev
# Aceda a http://localhost:5174/
```

### Passo 4: Verificação de Inicialização
Abra browser console (F12):
- ✅ Sem erros vermelhos
- ✅ Se conectou: dados carregam da API
- ✅ Tabs aparecem: 🌳 👥 👨‍👩‍👧‍👦 📊 ⚙️

---

## Verificação de Funcionamento

### Teste 1: Carregar Dados Existentes
1. Abra aplicação em http://localhost:5174/
2. Aguarde 2 segundos
3. **Esperado**: Pessoas (se existem) carregam, aba 🌳 mostra árvore

### Teste 2: Adicionar Pessoa Simples
1. Clique ➕ "Adicionar Pessoa"
2. Nome: "Teste Silva"
3. Clique 💾 "Guardar Pessoa"
4. **Esperado**: ✅ Mensagem sucesso

### Teste 3: Detectar Duplicata
1. Clique ➕ "Adicionar Pessoa"
2. Nome: "Teste" (similar ao anterior)
3. Clique 💾 "Guardar Pessoa"
4. **Esperado**: Modal com pessoa encontrada

### Teste 4: Upload Foto
1. Clique ➕ "Adicionar Pessoa"
2. Nome: "Foto Teste"
3. Clique para selecionar foto
4. Escolha imagem
5. Clique 💾 "Guardar Pessoa"
6. **Esperado**: Foto enviada (sem erro)

### Teste 5: Verificar Pasta Fotos
```bash
# Verificar se pasta foi criada
ls -la /genea/fotos/
# Ou no servidor remoto via SFTP
# /public_html/fotos/
```

---

## Deploy em Produção

### Build da Aplicação React
```bash
npm run build
# Cria pasta `dist/` com ficheiros estáticos
```

### Upload para Servidor via FTP/SFTP
```bash
# Opção 1: Copiar ficheiros
cp -r dist/* /caminho/servidor/genea/

# Opção 2: Manualmente via FileZilla
# Upload a pasta `dist` para servidor
```

### Atualizar URL em Produção
Em `src/services/apiService.js`:
```javascript
const API_BASE_URL = 'https://genea.acabbarcelos.pt/api.php'
```

### Verificar em Produção
```
https://genea.acabbarcelos.pt/
```

---

## Troubleshooting

### Problema: CORS Error
```
Access to XMLHttpRequest from origin blocked by CORS policy
```

**Solução**: Verificar headers em `api.php`:
```php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
```

### Problema: Database Connection Error
```
conexão falhou: Unknown MySQL Server Host
```

**Solução**:
1. Verificar host: `acabbarcelos.pt`
2. Verificar porta: 3306
3. Verificar credenciais
4. Testar com MySQL client:
```bash
mysql -h acabbarcelos.pt -u acab_genea -p
```

### Problema: Fotos Não São Enviadas
```
Erro ao fazer upload de foto
```

**Solução**:
1. Criar pasta `/fotos`:
```bash
mkdir -p /caminho/genea/fotos
chmod 777 /caminho/genea/fotos
```

2. Verificar se pasta existe no api.php
3. Testar permissões de escrita

### Problema: API não Responde
```
Timeout ao conectar API
```

**Solução**:
1. Verificar if API está online:
```bash
curl -X GET https://genea.acabbarcelos.pt/api.php/pessoas
```

2. Verificar permissões de SFTP para upload
3. Verificar logs do servidor

### Problema: Detecção de Duplicatas Lenta
**Solução**: Adicionar índices SQL:
```sql
CREATE INDEX idx_nome_similar ON pessoas (nome);
ALTER TABLE pessoas ADD FULLTEXT INDEX ft_nome (nome);
```

### Problema: Aplicação crasheia ao guardar
**Solução**: Verificar browser console (F12):
1. Vê erros JavaScript?
2. Vê resposta segura do API?
3. Base de dados conecta?

---

## 📚 Estrutura de Ficheiros Final

```
GENEALOGIA/
├── index.html
├── package.json
├── vite.config.js
├── api.php                    ← Upload para servidor
├── schema.sql                 ← Executar em MySQL
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── components/
│   │   ├── PersonForm.jsx     ← Atualizado v2.0
│   │   ├── DuplicateCheckModal.jsx ← Novo v2.0
│   │   ├── GenealogyTree.jsx
│   │   ├── RelationshipForm.jsx
│   │   └── ...
│   ├── services/
│   │   └── apiService.js      ← Atualizado v2.0
│   └── styles/
│       ├── PersonForm.css     ← Novo v2.0
│       ├── DuplicateCheckModal.css ← Novo v2.0
│       └── ...
├── dist/                      ← Gerado por `npm run build`
│   └── (ficheiros HTML/JS/CSS minificados)
├── FEATURES_UPDATE.md         ← Documentação v2.0
├── TESTING_GUIDE.md          ← Guia de testes v2.0
└── README_SETUP.md           ← Este ficheiro
```

---

## 🎯 Próximos Passos Recomendados

1. ✅ Executar `schema.sql` na BD
2. ✅ Upload de `api.php` para servidor
3. ✅ Criar pasta `/fotos`
4. ✅ Instalar dependências (`npm install`)
5. ✅ Testar em desenvolvimento (`npm run dev`)
6. ✅ Executar testes (ver `TESTING_GUIDE.md`)
7. ✅ Build e deploy em produção (`npm run build`)

---

## 📞 Suporte e Recursos

- **MySQL Docs**: https://dev.mysql.com/doc/
- **PHP Manual**: https://www.php.net/manual/
- **React Docs**: https://react.dev/
- **Vite Docs**: https://vitejs.dev/

---

**Versão**: 2.0 | **Data**: 2026-03-10 | **Status**: ✅ Pronto para Produção
