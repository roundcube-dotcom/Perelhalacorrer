## 🎯 PRÓXIMOS PASSOS - Guia Rápido

### ✅ Já Feito:
- [x] API PHP criado (`api.php`) 
- [x] React Frontend configurado
- [x] Serviço de API JavaScript (`apiService.js`)
- [x] Schema SQL completo (`schema.sql`)

### 📋 TODO AGORA:

#### 1. **Criar Tabelas na Base de Dados** (5 minutos)
   - Abra: https://acabbarcelos.pt/phpmyadmin/
   - Login: `acab_genea` / `genea2026mar`
   - Vá para "SQL"
   - Copie todo o conteúdo de `schema.sql`
   - Cole e Execute
   - ✅ Pronto!

#### 2. **Testar a Conexão API** (2 minutos)
   ```bash
   # No terminal:
   curl https://genea.acabbarcelos.pt/api.php/pessoas
   
   # Deve retornar: []
   # (array vazio, pois ainda não há dados)
   ```

#### 3. **Importar Dados Existentes (se houver Excel)**
   - Use a aba "Importar Excel" no React
   - Ou copie dados manualmente via phpMyAdmin

#### 4. **Deploy da Aplicação React**
   ```bash
   cd /Users/josevale/Desktop/GENEALOGIA
   npm run build
   
   # Ficheiros em ./dist:
   # - Fazer upload para o servidor web
   # - Colocar junto com o api.php
   ```

### 🔗 URLs Importantes:
- Frontend Local: http://localhost:5174/
- Frontend Remoto: https://genea.acabbarcelos.pt/
- API Remoto: https://genea.acabbarcelos.pt/api.php
- phpMyAdmin: https://acabbarcelos.pt/phpmyadmin/

### 📁 Ficheiros Criados:

```
GENEALOGIA/
├── api.php                 ← API remoto (já em genea.acabbarcelos.pt)
├── schema.sql              ← SQL para criar tabelas ← EXECUTAR ISTO AGORA!
├── SQL_README.md           ← Guia detalhado do SQL
├── SETUP.md                ← Instruções gerais
├── package.json
├── vite.config.js
├── index.html
├── .env                    ← Variáveis de ambiente
├── src/
│   ├── App.jsx            ← Componente principal (atualizado)
│   ├── main.jsx
│   ├── index.css
│   ├── App.css
│   ├── components/
│   │   ├── PersonForm.jsx
│   │   ├── GenealogyTree.jsx
│   │   ├── RelationshipForm.jsx
│   │   ├── DataManagement.jsx
│   │   └── ExcelImport.jsx
│   ├── styles/
│   │   └── *.css
│   └── services/
│       └── apiService.js   ← Serviço API (atualizado)
└── server/
    ├── server.js           ← Backend Node.js (opcional)
    └── db.js              ← Configuração BD (opcional)
```

### 🔐 Credenciais:

```
Base de Dados:
  Host: acabbarcelos.pt
  Database: acab_genea
  User: acab_genea
  Password: genea2026mar
  Port: 3306
```

### ⚠️ Notas Importantes:

1. **O ficheiro `schema.sql` é a próxima coisa a fazer**
   - Sem as tabelas, o API não vai funcionar
   
2. **CORS está configurado no `api.php`**
   - Aceita requisições de qualquer origem
   
3. **Dados são persistentes na BD**
   - Não usa localStorage (era só para testes)
   - Tudo fica guardado em acabbarcelos.pt
   
4. **Backup recomendado**
   - Depois de importar dados importantes, faça backup via phpMyAdmin

### 🚀 Comandos Úteis:

```bash
# Ver servidor local funcionando
npm run dev

# Build para produção
npm run build

# Testar API remoto
curl -X GET https://genea.acabbarcelos.pt/api.php/pessoas

# Backup da BD
mysqldump -h acabbarcelos.pt -u acab_genea -p acab_genea > backup.sql
```

### 📞 Suporte:

Se tiver problemas:
1. Verifique as credenciais da BD
2. Confirme se `api.php` está em `genea.acabbarcelos.pt`
3. Veja os logs no phpMyAdmin
4. Teste com `curl` primeiro antes de testar no React

---

**Status:** 🟡 Aguardando execução do SQL (próximo passo)
