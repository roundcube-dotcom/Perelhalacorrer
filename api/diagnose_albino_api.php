<?php
require_once 'api/services/Database.php';

$db = new \Genealogia\Services\Database();
$conn = $db->getConnection();

header('Content-Type: application/json');

$sql = "SELECT id, uuid, nome, apelido, data_nascimento, pai_id, mae_id, criado_em FROM pessoas WHERE nome LIKE '%Albino%'";
$res = $conn->query($sql);
$data = [];
while ($row = $res->fetch_assoc()) {
    // Pais
    if ($row['pai_id']) {
        $q = $conn->query("SELECT nome, apelido FROM pessoas WHERE id = " . $row['pai_id']);
        if ($p = $q->fetch_assoc()) $row['pai'] = $p;
    }
    if ($row['mae_id']) {
        $q = $conn->query("SELECT nome, apelido FROM pessoas WHERE id = " . $row['mae_id']);
        if ($m = $q->fetch_assoc()) $row['mae'] = $m;
    }
    
    // Casamentos
    $famQ = $conn->query("SELECT id, esposa_id FROM familias WHERE marido_id = " . $row['id'] . " OR esposa_id = " . $row['id']);
    $familias = [];
    while ($f = $famQ->fetch_assoc()) {
        $familias[] = $f;
    }
    $row['familias'] = $familias;
    $data[] = $row;
}
echo json_encode($data, JSON_PRETTY_PRINT);
