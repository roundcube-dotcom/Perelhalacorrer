<?php
/**
 * Diagnóstico: verificar pai_id e mae_id das "Ana Maria de Miranda"
 * e dos "Manuel José de Miranda Ribeiro" na BD.
 */
require_once __DIR__ . '/api/services/Database.php';

$db = Database::getInstance();
$conn = $db->getConnection();

echo "=== Manuel José de Miranda Ribeiro (todos) ===\n";
$res = $conn->query("
    SELECT p.id, p.nome, p.apelido, p.data_nascimento, p.pai_id, p.mae_id, p.conjuge_id,
           CONCAT(IFNULL(pai.nome,''), ' ', IFNULL(pai.apelido,'')) as pai_nome,
           CONCAT(IFNULL(mae.nome,''), ' ', IFNULL(mae.apelido,'')) as mae_nome,
           CONCAT(IFNULL(conj.nome,''), ' ', IFNULL(conj.apelido,'')) as conjuge_nome
    FROM pessoas p
    LEFT JOIN pessoas pai ON p.pai_id = pai.id
    LEFT JOIN pessoas mae ON p.mae_id = mae.id
    LEFT JOIN pessoas conj ON p.conjuge_id = conj.id
    WHERE LOWER(CONCAT(p.nome, ' ', IFNULL(p.apelido,''))) LIKE '%manuel%miranda%ribeiro%'
    ORDER BY p.id
");
while ($row = $res->fetch_assoc()) {
    echo "  ID={$row['id']} | {$row['nome']} {$row['apelido']} | Nasc={$row['data_nascimento']}\n";
    echo "    Pai: ID={$row['pai_id']} ({$row['pai_nome']})\n";
    echo "    Mãe: ID={$row['mae_id']} ({$row['mae_nome']})\n";
    echo "    Cônjuge: ID={$row['conjuge_id']} ({$row['conjuge_nome']})\n";
    
    // Famílias onde este Manuel é marido
    $fams = $conn->query("SELECT f.id, f.esposa_id, CONCAT(IFNULL(e.nome,''), ' ', IFNULL(e.apelido,'')) as esposa_nome
        FROM familias f JOIN pessoas e ON f.esposa_id = e.id WHERE f.marido_id = {$row['id']}");
    while ($fam = $fams->fetch_assoc()) {
        echo "    Família #{$fam['id']}: casado com {$fam['esposa_nome']} (ID={$fam['esposa_id']})\n";
    }
    echo "\n";
}

echo "\n=== Ana Maria de Miranda (todas) ===\n";
$res = $conn->query("
    SELECT p.id, p.nome, p.apelido, p.data_nascimento, p.pai_id, p.mae_id,
           CONCAT(IFNULL(pai.nome,''), ' ', IFNULL(pai.apelido,'')) as pai_nome,
           pai.data_nascimento as pai_nasc,
           CONCAT(IFNULL(mae.nome,''), ' ', IFNULL(mae.apelido,'')) as mae_nome,
           mae.data_nascimento as mae_nasc
    FROM pessoas p
    LEFT JOIN pessoas pai ON p.pai_id = pai.id
    LEFT JOIN pessoas mae ON p.mae_id = mae.id
    WHERE LOWER(CONCAT(p.nome, ' ', IFNULL(p.apelido,''))) LIKE '%ana maria%miranda%'
    ORDER BY p.data_nascimento, p.id
");
while ($row = $res->fetch_assoc()) {
    echo "  ID={$row['id']} | {$row['nome']} {$row['apelido']} | Nasc={$row['data_nascimento']}\n";
    echo "    Pai: ID={$row['pai_id']} {$row['pai_nome']} (nasc={$row['pai_nasc']})\n";
    echo "    Mãe: ID={$row['mae_id']} {$row['mae_nome']} (nasc={$row['mae_nasc']})\n\n";
}

echo "\n=== Filhos de Manuel ID-1915 (por pai_id) ===\n";
$res = $conn->query("
    SELECT p.id, p.nome, p.apelido, p.data_nascimento, p.pai_id, p.mae_id,
           CONCAT(IFNULL(mae.nome,''), ' ', IFNULL(mae.apelido,'')) as mae_nome
    FROM pessoas p
    LEFT JOIN pessoas mae ON p.mae_id = mae.id
    WHERE p.pai_id = 1915
    ORDER BY p.data_nascimento
");
while ($row = $res->fetch_assoc()) {
    echo "  ID={$row['id']} | {$row['nome']} {$row['apelido']} | Nasc={$row['data_nascimento']} | Mãe: {$row['mae_nome']} (ID={$row['mae_id']})\n";
}

echo "\n=== Membros da família onde marido_id = 1915 ===\n";
$res = $conn->query("
    SELECT f.id as fam_id, f.esposa_id, 
           CONCAT(IFNULL(e.nome,''), ' ', IFNULL(e.apelido,'')) as esposa_nome,
           fm.pessoa_id, fm.papel,
           CONCAT(IFNULL(m.nome,''), ' ', IFNULL(m.apelido,'')) as membro_nome,
           m.data_nascimento as membro_nasc
    FROM familias f
    JOIN pessoas e ON f.esposa_id = e.id
    LEFT JOIN familias_membros fm ON fm.familia_id = f.id
    LEFT JOIN pessoas m ON fm.pessoa_id = m.id
    WHERE f.marido_id = 1915
    ORDER BY f.id, m.data_nascimento
");
while ($row = $res->fetch_assoc()) {
    echo "  Fam#{$row['fam_id']} (esposa: {$row['esposa_nome']} ID={$row['esposa_id']}) => Membro: {$row['membro_nome']} (ID={$row['pessoa_id']}, nasc={$row['membro_nasc']}, papel={$row['papel']})\n";
}
