# 🔧 Fix Plan: Bidirectional Relationships + Edit Person

## Problem 1: Spouse/Relationship bidirectional auto-update

**Scenario:** User creates Person 1 without a spouse. Then creates Person 2 and sets Person 1 as spouse. Person 1 should automatically have Person 2 set as their spouse.

**Same logic applies to:**
- `conjuge_id` (spouse) — bidirectional: if A is spouse of B, B is spouse of A
- `pai_id` / `mae_id` (father/mother) — one-directional in schema but the parent should also "know" about the child

### Root Cause
The PHP API `api.php` POST handler for `/pessoas` simply inserts the new person with a `conjuge_id` but **never updates the referenced spouse's record** to point back.

### Fix: `api.php` — Add bidirectional update logic

After the INSERT succeeds in the POST handler, add:

```php
// After successful INSERT, update bidirectional relationships
$new_id = $conn->insert_id;

// 1. Spouse: if conjuge_id is set, update that person's conjuge_id to point back
if ($conjuge_id) {
    $update_spouse = $conn->prepare("UPDATE pessoas SET conjuge_id = ? WHERE id = ? AND (conjuge_id IS NULL OR conjuge_id != ?)");
    $update_spouse->bind_param("iii", $new_id, $conjuge_id, $new_id);
    $update_spouse->execute();
    $update_spouse->close();
}
```

Same logic in the PUT handler — when updating a person's spouse:
- Set the new spouse's `conjuge_id` to this person  
- Clear the old spouse's `conjuge_id` if the spouse changed

### Fix: `App.jsx` — Reload data after mutations

After creating or updating a person, call `loadData()` to refresh ALL people from the database. This ensures the frontend reflects the bidirectional updates made by the API.

**Alternative (optimistic):** After creating Person 2 with spouseId=1, update Person 1 in local state too. But reloading is simpler and guarantees consistency.

---

## Problem 2: Cannot edit an existing person

**Scenario:** User wants to edit a person that was already created, but there is no Edit button visible.

### Root Cause
- `EditPersonModal` component exists and works correctly
- `handleOpenEditPerson` function exists in `App.jsx`
- BUT: the `onEditPerson` prop is **never passed** to `GenealogyTree`
- AND: `GenealogyTree` has **no edit button** in the person card

### Fix: 3 files need changes

#### A. `App.jsx` line 226 — Pass the prop
```jsx
<GenealogyTree 
  people={people} 
  relationships={relationships}
  selectedPerson={selectedPerson}
  onSelectPerson={setSelectedPerson}
  onDeletePerson={handleDeletePerson}
  onEditPerson={handleOpenEditPerson}   // ADD THIS
/>
```

#### B. `GenealogyTree.jsx` line 4 — Accept the prop
```jsx
function GenealogyTree({ people, relationships, selectedPerson, onSelectPerson, onDeletePerson, onEditPerson }) {
```

#### C. `GenealogyTree.jsx` line 112 — Add edit button
Add an edit button next to the existing delete button:
```jsx
<div className="person-actions">
  <button 
    className="btn-edit"
    onClick={(e) => {
      e.stopPropagation()
      onEditPerson(person)
    }}
  >
    ✏️ Editar
  </button>
  <button 
    className="btn-delete"
    ...existing code...
  >
    🗑️ Eliminar
  </button>
</div>
```

---

## Files to Change

| File | Change | Type |
|------|--------|------|
| `api.php` | Add bidirectional spouse update after INSERT and UPDATE | PHP backend |
| `api.php` | Fix UPDATE bind_param type string bug (line 208) | PHP backend |
| `src/App.jsx` | Pass `onEditPerson` prop to GenealogyTree | React |
| `src/App.jsx` | Call `loadData()` after add/update to refresh bidirectional changes | React |
| `src/components/GenealogyTree.jsx` | Accept `onEditPerson` prop and add Edit button | React |
| `src/styles/GenealogyTree.css` | Add `.btn-edit` style | CSS |

## Flow After Fix

```mermaid
sequenceDiagram
    participant U as User
    participant FE as React Frontend
    participant API as api.php
    participant DB as MySQL

    U->>FE: Creates Person 2, spouse = Person 1
    FE->>API: POST /pessoas with conjuge_id=1
    API->>DB: INSERT pessoa 2 with conjuge_id=1
    API->>DB: UPDATE pessoa 1 SET conjuge_id=2
    API-->>FE: success + new id
    FE->>API: GET /pessoas - reload all
    API->>DB: SELECT * FROM pessoas
    API-->>FE: All people with updated spouse links
    FE->>U: Both Person 1 and Person 2 show each other as spouse
```
