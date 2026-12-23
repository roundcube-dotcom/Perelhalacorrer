# 🎉 Sistema de Genealogia v2.0 - Resumo Rápido

## ✨ O Que é Novo?

### 1. 📸 Upload de Fotos
- Cada pessoa pode ter uma foto
- Upload de até 5 MB
- Formatos: JPG, PNG, GIF, WebP
- Preview antes de guardar

### 2. 🔍 Detecção de Duplicatas
- Sistema procura automaticamente por nomes similares
- Se encontra, mostra modal com comparação
- Você escolhe: usar existente ou criar novo

### 3. 💾 Armazenamento Melhorado
- Fotos guardadas em `/fotos/` no servidor
- Nomeadas por ID da pessoa (ex: `5.jpg`)
- Validação rígida de ficheiros

---

## ⚡ Quick Start (5 minutos)

### 1. Setup da Base de Dados
```bash
# Abra phpMyAdmin (https://acabbarcelos.pt/phpmyadmin)
# Cole conteúdo de schema.sql e execute
# Ou via terminal:
mysql -h acabbarcelos.pt -u acab_genea -p acab_genea < schema.sql
```

### 2. Upload do API
```bash
# Upload de api.php para servidor (genea.acabbarcelos.pt)
# Via SFTP ou FileZilla
# Crie pasta /fotos com permissões 755
```

### 3. Testar Localmente
```bash
npm install
npm run dev
# Abra http://localhost:5174/
```

### 4. Testar Deploy
```bash
npm run build
# Upload de dist/ para servidor
# Aceda https://genea.acabbarcelos.pt/
```

---

## 📚 Documentação Completa

| Ficheiro | Descrição | Tempo |
|----------|-----------|-------|
| `README_SETUP.md` | Setup completo passo-a-passo | 30 min |
| `FEATURES_UPDATE.md` | Detalhes técnicos das funcionalidades | 15 min |
| `TESTING_GUIDE.md` | Como testar tudo | 60 min |
| `IMPLEMENTATION_CHECKLIST.md` | Checklist de implementação | 5 min |

---

## 🧪 Testes Rápidos

```bash
# 1. Adicionar pessoa
Clique ➕ "Adicionar Pessoa"
Coloque nome "João Silva"
Clique 💾 "Guardar Pessoa"
Resultado: ✅ Sucesso

# 2. Detectar duplicata
Repita passo 1 com nome "João Silva"
Resultado: Modal aparece pedindo confirmação

# 3. Upload de foto
Repita passo 1
Selecione foto no campo "📸 Foto da Pessoa"
Clique 💾 "Guardar Pessoa"
Resultado: Foto enviada para /fotos/[ID].jpg

# 4. Verificar
curl https://genea.acabbarcelos.pt/fotos/1.jpg
Resultado: Imagem aparece corretamente
```

---

## 🛠️ Troubleshooting Rápido

| Problema | Solução |
|----------|---------|
| CORS Error | Headers em api.php estão corretos |
| Fotos não enviam | Criar pasta `/fotos` chmod 755 |
| API não responde | Verificar: `curl https://genea.acabbarcelos.pt/api.php/pessoas` |
| Modal não aparece | Abrir console (F12) e procurar erros |
| Database error | Verificar credenciais e charset UTF8 |

---

## 📁 Ficheiros Principais

```
Novos:
- src/components/DuplicateCheckModal.jsx    (Modal de comparação)
- src/styles/DuplicateCheckModal.css        (Estilos do modal)
- src/styles/PersonForm.css                 (Estilos do formulário)

Atualizados:
- src/components/PersonForm.jsx             (Upload + Detecção)
- src/services/apiService.js               (Novos métodos)
- api.php                                   (Novos endpoints)
```

---

## 🎯 Próximos Passos

1. [ ] Executar `schema.sql` na BD ← **PRIMEIRO**
2. [ ] Upload de `api.php` para servidor ← **IMPORTANTE**
3. [ ] Criar pasta `/fotos` chmod 755
4. [ ] Instalar: `npm install`
5. [ ] Testar: `npm run dev`
6. [ ] Correr testes em `TESTING_GUIDE.md`
7. [ ] Build: `npm run build`
8. [ ] Deploy em produção

---

## 📞 Precisa de Ajuda?

1. **Leia**: `README_SETUP.md` (setup completo)
2. **Teste**: `TESTING_GUIDE.md` (todos os testes)
3. **Aprenda**: `FEATURES_UPDATE.md` (como funciona)
4. **Verifique**: `IMPLEMENTATION_CHECKLIST.md` (o que foi feito)

---

## ✅ Versão 2.0 - Pronto para Produção

**Data**: 10 de Março de 2026  
**Features**: ✅ Completas  
**Testes**: ✅ Inclusos  
**Documentação**: ✅ Completa  
**Status**: 🚀 Pronto para Deploy  

---

**Desenvolvido com ❤️ para genealogia comunitária**
