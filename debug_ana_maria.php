<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

require_once __DIR__ . '/api/services/Database.php';
$conn = Database::getConnection();
$conn->set_charset("utf8mb4");

$results = [];

// Find all Ana Maria variants
$r = $conn->query("SELECT id, nome, apelido, genero, pai_id, mae_id, data_nascimento, conjuge_id 
                    FROM pessoas WHERE nome LIKE 'Ana%' AND (nome LIKE '%Maria%' OR apelido LIKE '%Maria%')
                    ORDER BY id");
while ($row = $r->fetch_assoc()) {
    $person = $row;
    
    // Get parents info
    if ($row['pai_id']) {
        $p = $conn->query("SELECT id, nome, apelido FROM pessoas WHERE id={$row['pai_id']}")->fetch_assoc();
        $person['pai_info'] = $p ? "{$p['nome']} {$p['apelido']} (id={$p['id']})" : null;
    }
    if ($row['mae_id']) {
        $m = $conn->query("SELECT id, nome, apelido FROM pessoas WHERE id={$row['mae_id']}")->fetch_assoc();
        $person['mae_info'] = $m ? "{$m['nome']} {$m['apelido']} (id={$m['id']})" : null;
    }
    
    // Get families as child
    $fm = $conn->query("SELECT fm.familia_id, f.marido_id, f.esposa_id FROM familias_membros fm JOIN familias f ON fm.familia_id=f.id WHERE fm.pessoa_id={$row['id']} AND fm.papel='filho'");
    $families = [];
    while ($fam = $fm->fetch_assoc()) {
        $mar = $conn->query("SELECT nome, apelido FROM pessoas WHERE id={$fam['marido_id']}")->fetch_assoc();
        $esp = $conn->query("SELECT nome, apelido FROM pessoas WHERE id={$fam['esposa_id']}")->fetch_assoc();
        $families[] = [
            'familia_id' => $fam['familia_id'],
            'marido' => $mar ? "{$mar['nome']} {$mar['apelido']}" : null,
            'esposa' => $esp ? "{$esp['nome']} {$esp['apelido']}" : null
        ];
    }
    $person['familias_como_filho'] = $families;
    
    $results[] = $person;
}

echo json_encode(['ana_marias' => $results], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
