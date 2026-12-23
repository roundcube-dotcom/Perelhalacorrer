-- Este script passa todas as datas de 'Batismo' para 'Nascimento'
-- apenas para os registos importados hoje do ficheiro de batismos.

UPDATE pessoas 
SET 
    data_nascimento = data_batismo,
    data_batismo = NULL
WHERE 
    data_batismo IS NOT NULL 
    AND data_nascimento IS NULL
    -- Se quiser restringir apenas aos importados hoje, pode usar:
    AND DATE(criado_em) = CURDATE();
