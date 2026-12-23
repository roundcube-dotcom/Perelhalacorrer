# 🧪 Guia de Testes - Novas Funcionalidades

## Fase 1: Preparação

### Passos preliminares:
```bash
# 1. Certifique-se que schema.sql foi executado na BD
# 2. Na diretoria do projeto, instale/atualize as dependências
npm install

# 3. Inicie o servidor de desenvolvimento
npm run dev

# 4. Aceda à aplicação
# http://localhost:5174/
```

---

## Fase 2: Testar Detecção de Duplicatas

### Teste 2.1: Adicionar Pessoa Primeira Vez (sem duplicatas)
1. Clique na tab "➕ Adicionar Pessoa"
2. Preencha:
   - Nome: "João da Silva"
   - Apelido: "Coelho"
   - Género: Masculino
   - Data Nascimento: 1960-03-15
3. **Esperado**: Sem alertas de duplicata
4. Clique "💾 Guardar Pessoa"
5. **Esperado**: Mensagem ✅ sucesso, formulário limpo

### Teste 2.2: Tentar Adicionar Pessoa Similar Aquela criada
1. Clique na tab "➕ Adicionar Pessoa"
2. Preencha:
   - Nome: "João Silva"  ← Similar ao anterior
   - Apelido: "Coelho"
3. **Esperado**: Após 1 segundo de parar de digitar, aparece aviso:
   ```
   ⚠️ Aviso: Encontradas pessoas com nome similar. Clique em "Guardar Pessoa" para ver os detalhes.
   ```
4. Deixa os outros campos em branco
5. Clique "💾 Guardar Pessoa"
6. **Esperado**: Modal aparece com:
   - Esquerda: "Pessoa Encontrada" - João da Silva Coelho (ID: 1)
   - Direita: "Dados que está a Inserir" - João Silva Coelho
   - Dois botões: "✓ Usar Pessoa Encontrada" e "➕ Adicionar como Nova Pessoa"

### Teste 2.3: Escolher Usar Pessoa Existente
1. (continuando de 2.2)
2. Clique "✓ Usar Pessoa Encontrada"
3. **Esperado**: Modal fechado, mensagem:
   ```
   ✓ Pessoa com ID 1 já existe na base de dados. Pode editar esta pessoa com os novos dados se necessário.
   ```
4. Formulário volta ao normal

### Teste 2.4: Escolher Adicionar Como Nova Pessoa
1. Repita passo 2.2
2. Clique "➕ Adicionar como Nova Pessoa"
3. **Esperado**: Modal fechado
4. Mensagem ✅ sucesso mostrada
5. Nova pessoa (João Silva Coelho) criada com ID: 2
6. Página recarrega e agora tem 2 pessoas

### Teste 2.5: Nome Muito Diferente (sem match)
1. Clique na tab "➕ Adicionar Pessoa"
2. Preencha nome: "Maria Conceição Gonçalves"
3. **Esperado**: Nenhum aviso (sem similares na BD)
4. Clique "💾 Guardar Pessoa"
5. **Esperado**: ✅ Sucesso

---

## Fase 3: Testar Upload de Fotos

### Teste 3.1: Upload de Foto Válida
1. Clique na tab "➕ Adicionar Pessoa"
2. Preencha:
   - Nome: "Pedro Oliveira"
   - Apelido: "Santos"
3. **Na seção Identificação, lado direito:**
4. Clique em "📁 Clique para selecionar foto"
5. Selecione uma imagem (JPG, PNG, etc) < 5 MB
6. **Esperado**: 
   - Preview da imagem aparece
   - Botão muda para "✓ Foto selecionada"
   - Nome do ficheiro aparece abaixo
7. Clique "💾 Guardar Pessoa"
8. **Esperado**: 
   - ✅ Mensagem sucesso
   - Foto enviada com sucesso
   - Ficheiro criado em `/fotos/3.jpg` (se JPG, ou outra ext)

### Teste 3.2: Upload de Foto Muito Grande
1. Repita 3.1 mas selecione ficheiro > 5 MB
2. **Esperado**: Alert: "A foto deve ter menos de 5 MB"
3. Ficheiro não é adicionado

### Teste 3.3: Upload de Ficheiro Não-Imagem
1. Repita 3.1 mas selecione ficheiro .txt, .pdf, etc
2. **Esperado**: Alert: "Por favor, selecione uma imagem válida"
3. Ficheiro não é adicionado

### Teste 3.4: Adicionar Pessoa Sem Foto
1. Clique na tab "➕ Adicionar Pessoa"
2. Preencha apenas nome: "Ana Silva"
3. **Não selecione foto**
4. Clique "💾 Guardar Pessoa"
5. **Esperado**: ✅ Sucesso mesmo sem foto

### Teste 3.5: Substituir Foto de Pessoa Existente
1. Adicione nova pessoa com foto (ex: "Carlos Mendes" + foto.jpg)
2. Pessoa tem ID 5, foto em `/fotos/5.jpg`
3. Adicione "Carlos Mendes" (nome similar)
4. Sistema detecta duplicata, escolhe "➕ Adicionar como Nova"
5. Ocorre erro? Verifique logs
6. **Esperado**: Pessoa criada com ID 6, foto em `/fotos/6.jpg`

---

## Fase 4: Integração - Genealogia Com Fotos

### Teste 4.1: Relacionamentos Com Fotosado
1. Clique na tab "➕ Adicionar Pessoa"
2. Adicione "João Avô" (com foto)
3. Adicione "Maria Avó" (com foto)
4. Adicione "José Pai" (pai = João Avô) (com foto)
5. Adicione "Filipa Mãe" (mãe = Maria Avó) (com foto)
6. Adicione "Pedro Filho" (pai = José Pai, mãe = Filipa Mãe) (com foto)
7. Clique na tab "🌳 Árvore Genealógica"
8. **Esperado**: Árvore mostra relacionamentos corretamente

### Teste 4.2: Verificar se Fotos Estão Armazenadas
1. Abra o DevTools (F12)
2. Network tab
3. Acesse `/fotos/[ID].jpg` (ex: `/fotos/1.jpg`)
4. **Esperado**: Imagem aparece corretamente servida do servidor

---

## Fase 5: Edge Cases e Errors

### Teste 5.1: Campo Nome Vazio
1. Clique "➕ Adicionar Pessoa"
2. **Deixe nome em branco**
3. Clique "💾 Guardar Pessoa"
4. **Esperado**: Alert: "Por favor, insira o nome da pessoa"
5. Formulário não é submetido

### Teste 5.2: Procura Muito Rápida
1. Digite "Jo" muito rapidamente, depois "João"
2. **Esperado**: Procura depura após 1 segundo, não faz múltiplas requests

### Teste 5.3: API Offline
1. Feche/delaia o servidor PHP (api.php)
2. Tente adicionar pessoa
3. **Esperado**: Error message apareça (não deve fazer crash)
4. Console mostra erro

### Teste 5.4: Foto Upload com API Offline
1. Tente upload de pessoa com foto quando API offline
2. **Esperado**: Pessoa criada (se formdata é suficiente)
3. Foto não envia, mas sem error bloqueante

---

## Fase 6: Performance e UX

### Teste 6.1: Muitos Dados
1. Execute `npm run dev` com muitas pessoas na BD (100+)
2. Adicione nova pessoa
3. **Esperado**: Procura de duplicatas não trava UI
4. Modal abre rápido mesmo com BD grande

### Teste 6.2: Responsive Design
1. Teste em mobile (F12, toggle device toolbar)
2. Redimensione browser para 480px de largura
3. **Esperado**: 
   - Formulário adapta (1 coluna)
   - Modal adapta (stack vertical)
   - Botões ocupam full-width
   - Foto preview adapta

### Teste 6.3: Teclado e Acessibilidade
1. Use TAB para navegar pelo formulário
2. Use ENTER em inputs para focar proxímo
3. **Esperado**: Fluxo lógico, labels associados

---

## ✅ Checklist de Validação

- [ ] Detecção de duplicatas funciona
- [ ] Modal de comparação aparececom todos os dados
- [ ] Upload de foto funciona e arquivo é armazenado
- [ ] Validações de foto (tamanho, tipo) funcionam
- [ ] Preview de foto aparece
- [ ] Formulário reseta após sucesso
- [ ] Sem fotos não impede criação
- [ ] Responsivo em mobile
- [ ] Sem crashes com dados vazios
- [ ] Console sem erros JavaScript

---

## 📝 Relatório de Testes

Após completar os testes, preencha:

**Data**: ___________
**Tester**: ___________
**Environment**: Production / Development / Local

**Passou**:
- [ ] Fase 1 - Preparação
- [ ] Fase 2 - Detecção de Duplicatas
- [ ] Fase 3 - Upload de Fotos
- [ ] Fase 4 - Integração
- [ ] Fase 5 - Edge Cases
- [ ] Fase 6 - Performance

**Issues Encontradas**:
1. ___________
2. ___________
3. ___________

**Notas**:
___________________________________________________________________________

---

Versão: 1.0 | Data: 2026-03-10
