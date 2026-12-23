<?php
require_once 'api/services/Database.php';

$db = new \Genealogia\Services\Database();
$conn = $db->getConnection();

echo "=== DIAGNÓSTICO: Albino Adelino de Lima Miranda ===\n\n";

$sql = "SELECT id, uuid, nome, apelido, data_nascimento, pai_id, mae_id, criado_em FROM pessoas WHERE nome LIKE '%Albino Adelino%'";
$res = $conn->query($sql);
while ($row = $res->fetch_assoc()) {
    echo "ID=" . $row['id'] . " | Nome: " . $row['nome'] . " " . $row['apelido'] . " | Nasc: " . $row['data_nascimento'] . " | Pai: " . $row['pai_id'] . " | Mãe: " . $row['mae_id'] . "\n";
    
    // Pais
    if ($row['pai_id']) {
        $q = $conn->query("SELECT nome, apelido FROM pessoas WHERE id = " . $row['pai_id']);
        if ($p = $q->fetch_assoc()) echo "  -> Pai: " . $p['nome'] . " " . $p['apelido'] . "\n";
    }
    if ($row['mae_id']) {
        $q = $conn->query("SELECT nome, apelido FROM pessoas WHERE id = " . $row['mae_id']);
        if ($m = $q->fetch_assoc()) echo "  -> Mãe: " . $m['nome'] . " " . $m['apelido'] . "\n";
    }
    
    // Casamentos
    $famQ = $conn->query("SELECT id, esposa_id FROM familias WHERE marido_id = " . $row['id'] . " OR esposa_id = " . $row['id']);
    while ($f = $famQ->fetch_assoc()) {
        echo "  -> Família ID: " . $f['id'] . "\n";
    }
    
    // Filhos
    $filhosQ = $conn->query("SELECT p.nome, p.apelido FROM pessoas p JOIN familias_membros fm ON p.id = fm.pessoa_id WHERE fm.papel = 'filho' AND fm.familia_id IN (SELECT id FROM familias WHERE marido_id = " . $row['id'] . ")");
    while ($f = $filhosQ->fetch_assoc()) {
        echo "  -> Filho: " . $f['nome'] . " " . $f['apelido'] . "\n";
    }
    echo "\n";
}
