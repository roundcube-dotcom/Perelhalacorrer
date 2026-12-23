# Fixing Name Truncation and Merging

The issue is caused by a mismatch in how names are split and searched between `batismos.csv` (using `ImportService.php`) and `casamentos.csv` (using `sync-sheets.php`).

1. `ImportService.php` splits "Maria Joana de Miranda Queirós" into `nome = "Maria"` and `apelido = "Joana de Miranda Queirós"`. It searches for exact matches of the FIRST word: `nome = 'Maria'`.
2. `sync-sheets.php` splits the same name into `nome = "Maria Joana de Miranda"` and `apelido = "Queirós"`. It searches for `nome LIKE 'Maria Joana de Miranda%'`.

Because of this mismatch:
- `casamentos.csv` does not find the person created by `batismos.csv`.
- `batismos.csv` does not find the person created by `casamentos.csv`.
- This causes duplicates and "orphan" records that get their `apelido` repeatedly overwritten by partial name matches (e.g. from marriage lines where she is listed only as "Maria Joana de Miranda" or "Maria Joana"), ultimately reducing her name to "Maria Joana".

## Proposed Fix

1. **Unify Name Splitting in `ImportService.php`**: Use the `splitNomeApelido` logic (or import it from `sync-sheets.php`) so that names are consistently split into proper names and surnames, rather than just `array_shift()`.
2. **Loosen Name Matching**: Change `p.nome = ?` to `p.nome LIKE ?` (e.g. `'Maria%'`) in `findPersonByDetails` and `findCouple` inside `ImportService.php` so that it correctly matches people even if their `nome` column contains "Maria Joana" instead of just "Maria".
3. **Prevent Overwriting Longer Names with Shorter Names**: Update the enrichment logic so that `apelido` is ONLY updated if the new name is LONGER or if the existing `apelido` is empty, preventing "Joana de Miranda Queirós" from being overwritten by "Joana".
