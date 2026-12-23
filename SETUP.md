# Genealogia - Setup e Deployment

## Status de Conexão
- ✅ API remoto criado: `api.php`
- ✅ React frontend configurado
- ⚠️ Banco de dados: Requer verificação de acesso

## 1. Configuração do API PHP

O arquivo `api.php` já foi colocado em `genea.acabbarcelos.pt`

### Verificar Configuração
- Host: `acabbarcelos.pt`
- Database: `acab_genea`
- User: `acab_genea`
- Password: `genea2026mar`

### CORS - Importante!
Se o React está em outro domínio, o `api.php` precisa estar configurado com CORS correto.

**O arquivo `api.php` inclui headers CORS automáticos:**
```php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
```

## 2. Executar Localmente (Desenvolvimento)

### Frontend (React+Vite)
```bash
npm install
npm run dev
```
Abre em: http://localhost:5173

### Backend Node (opcional - para testes locais)
```bash
npm install
npm run server
```
Abre em: http://localhost:3001

## 3. Estrutura do Banco de Dados

### Como executar o SQL

#### Opção 1: Via phpMyAdmin
1. Aceda a `https://acabbarcelos.pt/phpmyadmin/`
2. Login com as credenciais
3. Selecione a base de dados `acab_genea`
4. Clique em "SQL" no menu superior
5. Copie e cole o conteúdo do ficheiro `schema.sql`
6. Clique em "Executar"

#### Opção 2: Via MySQL Client (Terminal)
```bash
mysql -h acabbarcelos.pt -u acab_genea -p acab_genea < schema.sql
# Quando pedir, introduza: genea2026mar
```

#### Opção 3: Via Linha de Comando
```bash
mysql -h acabbarcelos.pt -u acab_genea -p
# Introduza a password: genea2026mar
# Dentro do MySQL:
USE acab_genea;
SOURCE /path/to/schema.sql;
```

### Tabelas criadas

**Tabela: `pessoas`** - Dados completos de cada pessoa
- ID único (auto-increment)
- Nome e Apelido
- Datas: Nascimento, Batismo, Casamento, Falecimento
- Locais: Nascimento, Casamento, Falecimento
- Relações familiares: Pai, Mãe, Avós paternos, Avós maternos
- Padrinhos: Padrinho, Madrinha
- Cônjuge (referência a outra pessoa)
- Causa da morte e Notas
- Gênero
- Timestamps de criação/atualização

**Tabela: `relacionamentos`** - Relacionamentos adicionais
- Permite registar relacionamentos variados (irmão, tio, primo, etc.)

**Tabela: `documentos`** - Armazena ficheiros/documentos
- Referências a scans de batismos, casamentos, etc.

**Tabela: `observacoes`** - Histórico de observações
- Anotações e mudanças por utilizador

### Views Úteis criadas

- `v_arvore_completa` - Mostra a árvore genealógica completa de cada pessoa
- `v_pessoas_vivas` - Lista pessoas vivas com idade calculada
- `v_pessoas_falecidas` - Lista pessoas falecidas com causa de morte
- `v_casamentos` - Lista todos os casamentos registados

## 4. API Endpoints

### Pessoas
- `GET /api.php/pessoas` - Lista todas
- `POST /api.php/pessoas` - Criar nova
- `PUT /api.php/pessoas` - Atualizar
- `DELETE /api.php/pessoas` - Eliminar

### Relacionamentos
- `GET /api.php/relacionamentos` - Lista todas
- `POST /api.php/relacionamentos` - Criar nova

### Busca
- `POST /api.php/search` - Buscar pessoas por nome

## 5. Deploy em Produção

1. **Frontend (Vite)**
   ```bash
   npm run build
   ```
   - Deployment no hospedeiro web junto com `api.php`
   - Os arquivos em `dist/` são os estáticos

2. **Backend (Opcional)**
   - Se usar Node.js, deploy em servidor como Heroku/DigitalOcean

## 6. Variáveis de Ambiente

### `.env` (Local)
```
DB_HOST=acabbarcelos.pt
DB_USER=acab_genea
DB_PASSWORD=genea2026mar
DB_NAME=acab_genea
DB_PORT=3306

SERVER_PORT=3001
NODE_ENV=development
```

### No Servidor
- Configurar variáveis de ambiente no hospedeiro
- Ou editar diretamente no `api.php` (menos seguro)

## 7. Testar Conexão

### Via Terminal
```bash
# Testar endpoint
curl https://genea.acabbarcelos.pt/api.php/pessoas
```

### Via Browser
- Abrir: `https://genea.acabbarcelos.pt/api.php/pessoas`
- Deve retornar JSON com lista de pessoas

## 8. Troubleshooting

### Erro: "Conexão falhou"
- Verificar credenciais do BD
- Confirmar se BD está acessível externamente
- Verificar firewall/security groups

### Erro: "CORS"
- Confirmar se headers CORS estão no `api.php`
- Verificar origem do request (deve ser permitida)

### Erro: "Timeout"
- BD pode estar indisponível
- Network latência
- Verificar se `api.php` está respondendo

## 9. Próximos Passos

- [ ] Criar tabelas no BD
- [ ] Testar `api.php` com cURL
- [ ] Deploy frontend
- [ ] Importar dados (Excel)
- [ ] Configurar backups BD
