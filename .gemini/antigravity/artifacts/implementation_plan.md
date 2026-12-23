# Suporte para Múltiplos Casamentos / Cônjuges

Neste plano, detalho a abordagem para permitir que uma pessoa possua até 3 casamentos (cônjuges) registados no sistema, respondendo ao requisito de "possibilidade de ter duas linhas de esposas diferentes". 

## User Review Required

> [!IMPORTANT]
> **Adicionar múltiplos cônjuges exige mexer na estrutura da base de dados e no núcleo da aplicação (API, interface de edição e árvore genealógica).** 
> 
> A abordagem escolhida expande a estrutura existente, adicionando campos para "Cônjuge 2" e "Cônjuge 3", o que é o mais rápido e seguro para o sistema actual minimizando quebras na aplicação. Concorda com o uso de até 3 cônjuges registados por pessoa?
> 
> Outra implicação: na **Árvore Genealógica (GenealogyTree.jsx)**, a visualização "Landscape" (em forma de leque) desenha apenas *um* casal no foco central (devido à complexidade gráfica de desenhar múltiplas ramificações divergentes). Com esta mudança, o Perfil Resumo (ao clicar numa pessoa) listará *todos* os cônjuges e *todos* os filhos, mas a vista gráfica da árvore continuará a focar-se num dos casais por vez para manter a limpeza visual. Concorda com este comportamento?

## Proposed Changes

---

### Database Changes (MySQL)

**Novo script de actualização `update_marriages_db.js`**:
Irá ligar-se à base de dados MySQL de produção e correr os comandos `ALTER TABLE pessoas` para adicionar os seguintes campos:
- `conjuge_id_2` (INT), `data_casamento_2` (VARCHAR), `local_casamento_2` (VARCHAR)
- `conjuge_id_3` (INT), `data_casamento_3` (VARCHAR), `local_casamento_3` (VARCHAR)

---

### Backend Components

#### [MODIFY] `api.php`
- Expandir a lista de campos lidos e atualizados no `INSERT` e `UPDATE` para abranger os novos campos de cônjuges.
- Garantir que a chamada a `createBidirectionalRelationship(..., 'casado')` é feita para o Cônjuge 2 e Cônjuge 3 caso existam.
- Atualizar a limpeza de cônjuges antigos se for necessário.

#### [MODIFY] `api/services/MergeService.php` e afins
- Propagar `conjuge_id_2` e `conjuge_id_3` aquando de operações de Merge (se um registo tiver um 2º cônjuge preenchido, passá-lo para a junção final).

---

### Frontend API Layer

#### [MODIFY] `src/App.jsx`
- No método local onde converte dados vindos da API, adicionar o mapping para os novos campos (`spouseId2`, `marriageDate2`, `marriagePlace2`, `spouseId3`...).

#### [MODIFY] `src/services/apiService.js`
- Adicionar os campos na serialização para o backend e na deserialização.

---

### UI Components

#### [MODIFY] `src/components/PersonForm.jsx` e `src/components/EditPersonModal.jsx`
- **Alteração Visual**: Os campos para o 2º e 3º Casamento estarão escondidos por defeito (para não poluir visualmente formulários de pessoas com apenas 1 conjuge). 
- **Botão "Adicionar outro Casamento"**: Quando clicado, revelará as linhas do "Cônjuge 2". Se clicado novamente, revela o "Cônjuge 3".
- Aplicar a lógica `getSpouseOf()` que criei antes também a estes novos selectores, caso seja necessário inferir.

#### [MODIFY] `src/components/GenealogyTree.jsx` 
- Na função `ProfileModal` (Modal que se abre ao clicar no nome de alguém), em vez de apresentar `getSpouse()`, farei com que apresente uma listagem de todos os casamentos encontrados: "Cônjuge 1", "Cônjuge 2", etc.
- Da mesma forma, ajustarei as funções de `Search` para listar todos os cônjuges.

## Verification Plan

### Automated Tests
* N/A.

### Manual Verification
1. Criar uma pessoa de teste.
2. Ir a "Editar Pessoa", adicionar o 1º cônjuge, data e local. Clicar em "Adicionar outro Casamento", e adicionar o 2º cônjuge, data e local. Gravar.
3. Voltar a abrir a edição e confirmar que ambos os casamentos persistem e aparecem selecionados no formulário.
4. Clicar no perfil da pessoa na "Árvore" e verificar que ambos os cônjuges surgem na secção família da ficha da pessoa.
