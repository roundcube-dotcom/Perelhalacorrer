<?php
/**
 * Diagnóstico da Importação — Verifica se pais foram ligados corretamente
 */
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

require_once __DIR__ . '/api/services/Database.php';

$conn = Database::getConnection();

$result = [];

// 1. Total de pessoas
$r = $conn->query("SELECT COUNT(*) as total FROM pessoas");
$result['total_pessoas'] = intval($r->fetch_assoc()['total']);

// 2. Pessoas COM pai definido
$r = $conn->query("SELECT COUNT(*) as total FROM pessoas WHERE pai_id IS NOT NULL AND pai_id != 0");
$result['com_pai'] = intval($r->fetch_assoc()['total']);

// 3. Pessoas COM mãe definida
$r = $conn->query("SELECT COUNT(*) as total FROM pessoas WHERE mae_id IS NOT NULL AND mae_id != 0");
$result['com_mae'] = intval($r->fetch_assoc()['total']);

// 4. Pessoas COM cônjuge
$r = $conn->query("SELECT COUNT(*) as total FROM pessoas WHERE conjuge_id IS NOT NULL AND conjuge_id != 0");
$result['com_conjuge'] = intval($r->fetch_assoc()['total']);

// 5. Total de relacionamentos
$r = $conn->query("SELECT COUNT(*) as total FROM relacionamentos");
$result['total_relacionamentos'] = intval($r->fetch_assoc()['total']);

// 6. Relacionamentos por tipo
$r = $conn->query("SELECT tipo, COUNT(*) as total FROM relacionamentos GROUP BY tipo ORDER BY total DESC");
$result['tipos_relacao'] = [];
while ($row = $r->fetch_assoc()) {
    $result['tipos_relacao'][$row['tipo']] = intval($row['total']);
}

// 7. Exemplo: 10 últimas pessoas criadas
$r = $conn->query("SELECT id, nome, apelido, genero, pai_id, mae_id, conjuge_id, local_nascimento, data_casamento 
                    FROM pessoas ORDER BY id DESC LIMIT 10");
$result['ultimas_pessoas'] = [];
while ($row = $r->fetch_assoc()) {
    $result['ultimas_pessoas'][] = $row;
}

// 8. Pessoas com pai_id que aponta para pessoa inexistente
$r = $conn->query("SELECT p.id, p.nome, p.apelido, p.pai_id 
                    FROM pessoas p 
                    LEFT JOIN pessoas pai ON p.pai_id = pai.id 
                    WHERE p.pai_id IS NOT NULL AND p.pai_id != 0 AND pai.id IS NULL");
$result['pais_orfaos'] = [];
while ($row = $r->fetch_assoc()) {
    $result['pais_orfaos'][] = $row;
}

// 9. Pessoas sem pais mas que aparecem como noivo/noiva em registos com pais
$r = $conn->query("SELECT COUNT(*) as total FROM pessoas WHERE (pai_id IS NULL OR pai_id = 0) AND (mae_id IS NULL OR mae_id = 0)");
$result['sem_pais'] = intval($r->fetch_assoc()['total']);

// 10. Batches de importação
$r = $conn->query("SELECT * FROM import_batches ORDER BY id DESC LIMIT 5");
$result['batches'] = [];
while ($row = $r->fetch_assoc()) {
    $result['batches'][] = $row;
}

// 11. Amostra: pessoas que têm pai e mãe
$r = $conn->query("SELECT p.id, p.nome, p.apelido,
                    pai.nome as pai_nome, pai.apelido as pai_apelido,
                    mae.nome as mae_nome, mae.apelido as mae_apelido
                    FROM pessoas p
                    JOIN pessoas pai ON p.pai_id = pai.id
                    JOIN pessoas mae ON p.mae_id = mae.id
                    LIMIT 5");
$result['exemplo_com_pais'] = [];
while ($row = $r->fetch_assoc()) {
    $result['exemplo_com_pais'][] = $row;
}

echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
?>
