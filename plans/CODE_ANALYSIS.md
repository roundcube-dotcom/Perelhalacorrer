# 🔍 Code Analysis — Genealogia Application

## 1. Architecture Overview

```mermaid
graph TB
    subgraph Frontend - React + Vite
        A[App.jsx] --> B[GenealogyTree.jsx]
        A --> C[PersonForm.jsx]
        A --> D[RelationshipForm.jsx]
        A --> E[ExcelImport.jsx]
        A --> F[DataManagement.jsx]
        A --> G[EditPersonModal.jsx]
        C --> H[DuplicateCheckModal.jsx]
        C --> I[QuickAddPersonModal.jsx]
    end

    subgraph API Layer
        J[apiService.js] -- HTTPS --> K[api.php - Remote PHP API]
    end

    subgraph Database
        K --> L[MySQL - acab_genea]
    end

    subgraph Unused Backend
        M[server.js - Express]
        N[db.js - mysql2 pool]
    end

    A --> J
    G --> J
    C --> J
    I --> J
```

### Tech Stack
| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React | 18.3 |
| Build Tool | Vite | 5.4 |
| Excel Parsing | xlsx (SheetJS) | 0.18.5 |
| Backend API | PHP (vanilla) | N/A |
| Database | MySQL | via mysqli |
| Unused backend | Express + mysql2 | 5.x / 3.x |

### Data Flow
1. **Frontend** (`App.jsx`) loads data on mount via `apiService.getAllPeople()` and `apiService.getAllRelationships()`
2. **API Service** (`apiService.js`) sends HTTP requests to the remote PHP API at `https://genea.acabbarcelos.pt/api.php`
3. **PHP API** (`api.php`) connects to MySQL on `acabbarcelos.pt` and performs CRUD operations
4. Data is transformed in `App.jsx` from Portuguese DB column names to English frontend field names

---

## 2. Database Schema

4 tables defined in `schema.sql`:

| Table | Purpose | Key Fields |
|-------|---------|------------|
| **pessoas** | People/persons | id, nome, apelido, genero, dates, family FK references |
| **relacionamentos** | Additional relationships | pessoa1_id, pessoa2_id, tipo |
| **documentos** | Document storage references | pessoa_id, tipo, caminho_ficheiro |
| **observacoes** | Change history/notes | pessoa_id, observacao, usuario |

**Notable schema design**: The `pessoas` table uses **denormalized self-referencing FKs** for family tree (pai_id, mae_id, avo_paterno_id, etc.) plus a separate `relacionamentos` table for additional relationships — a **hybrid approach**.

---

## 3. Identified Issues & Concerns

### 🔴 Critical — Security

| # | Issue | Location | Details |
|---|-------|----------|---------|
| 1 | **Hardcoded DB credentials in PHP** | [`api.php`](../api.php:15) lines 15-18 | Database host, user, password hardcoded directly in the file |
| 2 | **Hardcoded credentials in .env** | [`.env`](../.env:1) | Credentials in plaintext, and `.env` may not be in `.gitignore` properly for the remote server |
| 3 | **No authentication/authorization** | [`api.php`](../api.php:1) | API is completely open — anyone can read, create, modify, or delete all data |
| 4 | **CORS wildcard** | [`api.php`](../api.php:3) line 3 | `Access-Control-Allow-Origin: *` allows any domain to access the API |
| 5 | **SQL injection risk in nome field** | [`api.php`](../api.php:114) | `$nome` uses `real_escape_string` but is then used in a prepared statement — inconsistent sanitization pattern. The `nome` in POST is escaped but goes into a parameterized query, which is correct but the escaping adds unnecessary backslashes |
| 6 | **Photo upload path traversal risk** | [`api.php`](../api.php:456) | `$pessoa_id` from user input used directly in `scandir` loop with `unlink` — if manipulated, could delete arbitrary files |

### 🟠 Major — Architecture & Code Quality

| # | Issue | Location | Details |
|---|-------|----------|---------|
| 7 | **Dual backend — Node.js server is unused** | [`server/server.js`](../server/server.js:1) | Express server only has health check and DB status endpoints. The actual API is PHP. This creates confusion |
| 8 | **Data transformation duplication** | [`App.jsx`](../src/App.jsx:36) | Portuguese-to-English field mapping done inline in App.jsx, repeated in multiple places |
| 9 | **Inconsistent relationship handling** | [`RelationshipForm.jsx`](../src/components/RelationshipForm.jsx:46) | `handleAddRelationship` in App.jsx sends `person1Id/person2Id` but RelationshipForm sends `personId/relatedId` — field name mismatch |
| 10 | **Relationship deletion not persisted** | [`App.jsx`](../src/App.jsx:137) | `handleDeleteRelationship` only removes from local state, never calls the API to delete from database |
| 11 | **Import only updates local state** | [`App.jsx`](../src/App.jsx:164) | `handleImportExcelData` appends to local state but never persists to the database via API |
| 12 | **DataManagement claims localStorage** | [`DataManagement.jsx`](../src/components/DataManagement.jsx:99) | UI says data stored in localStorage, but the app actually uses a remote MySQL database |
| 13 | **Duplicate `database` key in object** | [`server/server.js`](../server/server.js:24) lines 23-24 | `database` property appears twice in the response object literal — second overwrites first |
| 14 | **UPDATE bind_param type mismatch** | [`api.php`](../api.php:208) | Type string for UPDATE is `"ssssssssissiiiiiiiiiss"` — the last `id` parameter is bound as `s` (string) instead of `i` (integer) |

### 🟡 Medium — UX & Functionality

| # | Issue | Location | Details |
|---|-------|----------|---------|
| 15 | **No edit button in GenealogyTree** | [`GenealogyTree.jsx`](../src/components/GenealogyTree.jsx:112) | `handleOpenEditPerson` exists in App.jsx but is never passed to or called from GenealogyTree |
| 16 | **No relationship deletion API** | [`api.php`](../api.php:257) | `handleRelacionamentos` only supports GET and POST — no DELETE endpoint |
| 17 | **No pagination** | [`api.php`](../api.php:95) | `SELECT * FROM pessoas` loads ALL people at once — will be slow with large datasets |
| 18 | **Export only exports local state** | [`App.jsx`](../src/App.jsx:143) | Export creates JSON from current in-memory state, not directly from the database |
| 19 | **No error boundaries** | [`App.jsx`](../src/App.jsx:1) | No React ErrorBoundary components — a JS error crashes the entire app |
| 20 | **No loading states on mutations** | [`App.jsx`](../src/App.jsx:78) | Add/delete operations show no loading indicator; only initial load has one |

### 🟢 Minor — Code Style & Maintenance

| # | Issue | Location | Details |
|---|-------|----------|---------|
| 21 | **Excessive documentation files** | Root directory | 12+ markdown files at root level, many with overlapping content |
| 22 | **No TypeScript** | Entire project | No type safety — risk of runtime type errors with the complex data transformations |
| 23 | **console.error left in production code** | [`apiService.js`](../src/services/apiService.js:13) | Extensive `console.error` and `console.warn` calls throughout |
| 24 | **Repeated API response parsing pattern** | [`apiService.js`](../src/services/apiService.js:1) | Every method duplicates the same response text/JSON parsing logic — should be extracted |
| 25 | **Typo in SQL comments** | [`schema.sql`](../schema.sql:42) | "Árvorte" should be "Árvore" (lines 39, 42) |

---

## 4. Architecture Strengths

- ✅ **Clean React component separation** — each feature is its own component with dedicated CSS
- ✅ **Prepared statements in PHP** — parameterized queries used for most database operations
- ✅ **Good data model** — the `pessoas` table covers genealogical data comprehensively (baptism, marriage, godparents, grandparents)
- ✅ **Useful SQL views** — `v_arvore_completa`, `v_pessoas_vivas`, `v_casamentos` are well-designed
- ✅ **Duplicate detection** — `searchSimilarPeople` feature checks for existing records before creating
- ✅ **Quick-add modal** — enables inline creation of related people while filling a form
- ✅ **Excel import** — supports importing baptism, marriage, and death records from Excel files
- ✅ **Photo upload** — file validation with type/size checks

---

## 5. Summary — Priority Recommendations

### Immediate Actions
1. **Add authentication** to `api.php` — at minimum a shared API key, ideally JWT or session-based auth
2. **Remove hardcoded credentials** from `api.php` — use environment variables or a config file outside web root
3. **Fix the UPDATE type string bug** in `api.php` line 208 — change last `s` to `i` for the id parameter
4. **Fix relationship field name mismatch** — standardize `personId/relatedId` vs `person1Id/person2Id`
5. **Persist relationship deletions** to the API
6. **Sanitize photo upload `pessoa_id`** to prevent path traversal

### Short-Term Improvements
7. **Remove or complete the Node.js server** — it adds confusion since the real backend is PHP
8. **Extract the data transformation layer** into a dedicated mapping utility
9. **Add a DELETE endpoint for relationships** in `api.php`
10. **Connect Excel import to the API** so imported data persists to the database
11. **Wire up the Edit button** in GenealogyTree to open the EditPersonModal
12. **Fix the DataManagement component** copy to reflect actual database storage

### Long-Term Enhancements
13. Add pagination and server-side filtering for the people list
14. Implement React ErrorBoundary for graceful error handling
15. Migrate to TypeScript for type safety
16. Add rate limiting and input validation on the PHP API
17. Consolidate the 12+ markdown docs into 2-3 clear documents
18. Extract `apiService.js` response parsing into a shared utility function
