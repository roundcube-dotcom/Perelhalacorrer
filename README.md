# 🌳 Genealogia - Árvore Familiar da Freguesia

Uma aplicação web simples e intuitiva para gestão e visualização de árvores genealógicas comunitárias, inspirada na filosofia do FamilySearch.

## ✨ Funcionalidades

### 📱 **Árvore Genealógica**
- Visualize todos os membros da família registados
- Filtre por nome e género
- Clique em cada pessoa para ver detalhes completos
- Veja todas as relações familiares de cada membro

### ➕ **Adicionar Pessoas**
- Preencha informações essenciais: nome completo, género, datas de nascimento/falecimento
- Registar local de nascimento
- Adicionar notas e observações adicionais
- Interface simples e intuitiva

### 👨‍👩‍👧‍👦 **Gerenciar Relações Familiares**
- Crie ligações entre membros da família
- Tipos de relação suportados:
  - **Pai/Mãe** (👨‍👩)
  - **Filho/a** (👶)
  - **Cônjuge** (💍)
  - **Irmão/ã** (👫)
- Gerencie relações de forma visual e intuitiva

### ⚙️ **Gestão de Dados**
- **Estatísticas:** Veja quantas pessoas e relações tem registadas
- **Backup:** Exporte todos os dados em formato JSON
- **Restauração:** Importe dados anteriormente salvos
- **Privacidade:** Todos os dados ficam no seu navegador - nada é enviado para servidores externos

## 🚀 Como Usar

### Instalação
```bash
npm install
npm run dev
```

A aplicação abrirá em `http://localhost:5173`

### Fluxo de Uso

1. **Comece a adicionar membros:**
   - Vá para a aba "➕ Adicionar Pessoa"
   - Preencha o nome e informações disponíveis
   - Clique em "Adicionar Pessoa"

2. **Crie as relações familiares:**
   - Vá para a aba "👨‍👩‍👧‍👦 Relações Familiares"
   - Selecione a pessoa principal
   - Escolha o tipo de relação
   - Selecione a outra pessoa
   - Clique em "Adicionar Relação"

3. **Visualize a árvore:**
   - Vá para a aba "🌳 Árvore Genealógica"
   - Procure por nome ou filtre por género
   - Clique em cada pessoa para ver detalhes

4. **Faça backup dos dados:**
   - Vá para a aba "⚙️ Dados"
   - Clique em "Exportar Dados" para fazer download
   - Guarde o arquivo em local seguro

## 📊 Dados de Exemplo

Para começar, você pode adicionar alguns membros da sua antiga família:

```
João da Silva (M) - Nascido em 1950
Maria dos Santos (F) - Nascida em 1955 - Cônjuge de João
Pedro Silva (M) - Nascido em 1980 - Filho de João e Maria
Ana Silva (F) - Nascida em 1982 - Filha de João e Maria
```

## 💾 Armazenamento

- **localStorage:** Todos os dados são armazenados localmente no seu navegador
- **Segurança:** Os dados nunca sairão do seu dispositivo
- **Backup:** Faça exports regulares para não perder informações

## 🎨 Características de Design

- **Interface Responsiva:** Funciona em desktop, tablet e mobile
- **Design Limpo:** Inspirado em aplicações modernas como FamilySearch
- **Navegação Intuitiva:** Abas simples para cada função
- **Cores Significativas:** Visual amigável com cores que representam relacionamentos

## 🔧 Tecnologias Utilizadas

- **React 18.3** - Interface interativa
- **Vite 5.4** - Build tool rápido
- **CSS Moderno** - Estilos responsivos
- **localStorage** - Persistência de dados

## 📝 Notas

- Os campos de data aceitam formato YYYY-MM-DD
- Você pode editar uma pessoa deletando-a e adicionando novamente com as informações corretas
- As relações são bidirecionais - ao adicionar "João é pai de Pedro", Pedro saberá que João é seu pai
- Não há limite de pessoas ou relações

## 🌐 Recursos Futuros

- Edição directa de pessoas registadas
- Exportação em formatos adicionais (GEDCOM, PDF visual)
- Visualização gráfica interativa da árvore
- Pesquisa avançada
- Sincronização em nuvem opcional

## 📧 Privacidade

Esta aplicação foi desenvolvida com privacidade total. Todos os dados:
- Permanecem no seu computador
- Não são enviados para nenhum servidor
- Não são partilhados com terceiros
- Pode ser usado offline (após carregamento inicial)

---

**Preservando a história da família, um registo de cada vez.** 🌳
