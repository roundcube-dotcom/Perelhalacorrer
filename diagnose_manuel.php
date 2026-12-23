<?php
ini_set('display_errors', 1);
error_reporting(E_ALL);
header('Content-Type: text/plain; charset=utf-8');

require_once __DIR__ . '/api/services/Database.php';
$conn = Database::getConnection();

echo "=== DIAGNÓSTICO COMPLETO: Manuel Novais de Faria ===\n\n";

// PARTE 1: Ver dados RAW do Google Sheet
echo "━━━ PARTE 1: DADOS DO GOOGLE SHEETS ━━━\n\n";
$stateRes = $conn->query("SELECT csv_cache FROM sheets_sync_state WHERE fonte = 'batismos' LIMIT 1");
$csvCache = $stateRes ? $stateRes->fetch_assoc()['csv_cache'] : null;

if ($csvCache) {
    $handle = fopen('php://temp', 'r+');
    fwrite($handle, $csvCache);
    rewind($handle);
    $rowNum = 0;
    while (($row = fgetcsv($handle, 0, ',', '"', '\\')) !== false) {
        $rowNum++;
        $rowText = implode('|', $row);
        if (stripos($rowText, 'Manuel') !== false && (stripos($rowText, 'Novais') !== false || stripos($rowText, 'Faria') !== false)) {
            echo "Linha $rowNum (CRIANÇA ou PAI contém Manuel+Novais/Faria):\n";
            echo "  Col0(Ano)=$row[0] Col1(Dia)=$row[1] Col2(Mês)=$row[2]\n";
            echo "  Col3(Criança)=" . ($row[3] ?? '') . "\n";
            echo "  Col4(Pai)=" . ($row[4] ?? '') . "\n";
            echo "  Col5(Nat.Pai)=" . ($row[5] ?? '') . "\n";
            echo "  Col6(Mãe)=" . ($row[6] ?? '') . "\n";
            echo "  Col7(Nat.Mãe)=" . ($row[7] ?? '') . "\n";
            echo "  Col8(Residência)=" . ($row[8] ?? '') . "\n";
            echo "  Col9(Avô Pat)=" . ($row[9] ?? '') . "\n";
            echo "  Col10(Nat.Avô Pat)=" . ($row[10] ?? '') . "\n";
            echo "  Col11(Avó Pat)=" . ($row[11] ?? '') . "\n";
            echo "  Col12(Nat.Avó Pat)=" . ($row[12] ?? '') . "\n";
            echo "  Col13(Avô Mat)=" . ($row[13] ?? '') . "\n";
            echo "  Col14(Nat.Avô Mat)=" . ($row[14] ?? '') . "\n";
            echo "  Col15(Avó Mat)=" . ($row[15] ?? '') . "\n";
            echo "  Col16(Nat.Avó Mat)=" . ($row[16] ?? '') . "\n";
            echo "\n";
        }
    }
    fclose($handle);
} else {
    echo "CSV cache não encontrado! A importação usou sync?\n\n";
}

// PARTE 2: Estado actual da BD
echo "\n━━━ PARTE 2: BASE DE DADOS ━━━\n\n";

echo "2a. TODOS os 'Manuel' com 'Novais' ou 'Faria':\n";
$res = $conn->query("SELECT id, nome, apelido, data_nascimento, pai_id, mae_id, conjuge_id, genero 
                      FROM pessoas 
                      WHERE CONCAT(nome, ' ', IFNULL(apelido,'')) LIKE '%Manuel%Novais%' 
                         OR CONCAT(nome, ' ', IFNULL(apelido,'')) LIKE '%Manuel%Faria%'
                      ORDER BY id");
while ($row = $res->fetch_assoc()) {
    $paiNome = '';
    if ($row['pai_id']) {
        $pr = $conn->query("SELECT CONCAT(nome,' ',IFNULL(apelido,'')) as n FROM pessoas WHERE id = {$row['pai_id']}");
        $paiNome = $pr ? ($pr->fetch_assoc()['n'] ?? '?') : '?';
    }
    $maeNome = '';
    if ($row['mae_id']) {
        $mr = $conn->query("SELECT CONCAT(nome,' ',IFNULL(apelido,'')) as n FROM pessoas WHERE id = {$row['mae_id']}");
        $maeNome = $mr ? ($mr->fetch_assoc()['n'] ?? '?') : '?';
    }
    echo "  ID={$row['id']} | {$row['nome']} {$row['apelido']} | Nasc: {$row['data_nascimento']} | Pai: {$row['pai_id']}($paiNome) | Mãe: {$row['mae_id']}($maeNome) | G: {$row['genero']}\n";
}

echo "\n2b. TODOS os 'António José da Costa':\n";
$res = $conn->query("SELECT id, nome, apelido, data_nascimento, pai_id, mae_id, genero
                     FROM pessoas 
                     WHERE CONCAT(nome, ' ', IFNULL(apelido,'')) LIKE '%António José da Costa%'
                     ORDER BY id");
while ($row = $res->fetch_assoc()) {
    echo "  ID={$row['id']} | {$row['nome']} {$row['apelido']} | Nasc: {$row['data_nascimento']} | Pai: {$row['pai_id']} | Mãe: {$row['mae_id']} | G: {$row['genero']}\n";
}

echo "\n2c. TODAS as 'Maria Faria Novais' ou 'Maria Novais':\n";
$res = $conn->query("SELECT id, nome, apelido, data_nascimento, pai_id, mae_id, genero
                     FROM pessoas 
                     WHERE CONCAT(nome, ' ', IFNULL(apelido,'')) LIKE '%Maria Faria%'
                        OR CONCAT(nome, ' ', IFNULL(apelido,'')) LIKE '%Maria Novais%'
                     ORDER BY id");
while ($row = $res->fetch_assoc()) {
    echo "  ID={$row['id']} | {$row['nome']} {$row['apelido']} | Nasc: {$row['data_nascimento']} | Pai: {$row['pai_id']} | Mãe: {$row['mae_id']} | G: {$row['genero']}\n";
}

echo "\n2d. Famílias para 'Manuel Novais de Faria':\n";
$res = $conn->query("SELECT f.id, f.marido_id, f.esposa_id, 
                            pm.nome as m_nome, pm.apelido as m_apel, pm.data_nascimento as m_nasc,
                            pe.nome as e_nome, pe.apelido as e_apel,
                            (SELECT COUNT(*) FROM familias_membros WHERE familia_id = f.id) as num_filhos
                     FROM familias f 
                     JOIN pessoas pm ON f.marido_id = pm.id 
                     JOIN pessoas pe ON f.esposa_id = pe.id
                     WHERE CONCAT(pm.nome, ' ', IFNULL(pm.apelido,'')) LIKE '%Manuel%Novais%Faria%'
                     ORDER BY f.id");
while ($row = $res->fetch_assoc()) {
    echo "  FamID={$row['id']} | Marido: {$row['marido_id']} ({$row['m_nome']} {$row['m_apel']}, nasc:{$row['m_nasc']}) | Esposa: {$row['esposa_id']} ({$row['e_nome']} {$row['e_apel']}) | Filhos: {$row['num_filhos']}\n";
}

echo "\n2e. Contagem total de famílias: ";
$res = $conn->query("SELECT COUNT(*) as c FROM familias");
echo $res->fetch_assoc()['c'] . "\n";

echo "\n=== FIM ===\n";
