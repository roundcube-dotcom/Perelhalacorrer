<?php
// Diagnóstico direto — abrir no browser: https://www.perelhalhistoria.pt/diagnose_scan.php
header('Content-Type: text/plain; charset=utf-8');
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

echo "=== DIAGNÓSTICO DE SCAN DE DUPLICADOS ===\n\n";

// 1. Conexão BD
$db_host = '127.0.0.1';
$db_user = 'perelh_jose';
$db_pass = 'perelhal2026mar';
$db_name = 'perelh_genea';

try {
    $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
    $conn->set_charset("utf8");
    echo "[OK] Conexão à base de dados\n";
} catch (Throwable $e) {
    echo "[ERRO] Conexão: " . $e->getMessage() . "\n";
    exit;
}

// 2. Verificar tabela sugestoes_duplicados
$r = $conn->query("SHOW TABLES LIKE 'sugestoes_duplicados'");
if ($r && $r->num_rows > 0) {
    echo "[OK] Tabela sugestoes_duplicados existe\n";
} else {
    echo "[ERRO] Tabela sugestoes_duplicados NÃO existe. A criar...\n";
    $sql = "CREATE TABLE IF NOT EXISTS sugestoes_duplicados (
        id INT AUTO_INCREMENT PRIMARY KEY,
        pessoa_a_id INT NOT NULL,
        pessoa_b_id INT NOT NULL,
        tipo_sugestao VARCHAR(50) NOT NULL,
        score DECIMAL(5,4) NOT NULL,
        detalhes_json LONGTEXT,
        status VARCHAR(20) DEFAULT 'pendente',
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
        processado_em DATETIME NULL,
        UNIQUE KEY uniq_par (pessoa_a_id, pessoa_b_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    if ($conn->query($sql)) {
        echo "[OK] Tabela criada com sucesso\n";
    } else {
        echo "[ERRO] Falha ao criar tabela: " . $conn->error . "\n";
    }
}

// 3. Verificar colunas em pessoas
echo "\n--- Colunas da tabela pessoas ---\n";
$cols = $conn->query("SHOW COLUMNS FROM pessoas");
$colNames = [];
while ($c = $cols->fetch_assoc()) {
    $colNames[] = $c['Field'];
}
echo implode(', ', $colNames) . "\n\n";

$needed = ['ativo', 'merged_into_id', 'conjuge_id', 'pai_id', 'mae_id'];
foreach ($needed as $col) {
    echo "  $col: " . (in_array($col, $colNames) ? "✓ existe" : "✗ NÃO EXISTE") . "\n";
}

// 4. Testar a query do SuggestionEngine
echo "\n--- Testar query principal ---\n";
$testQ = "SELECT id,nome,apelido,genero,data_nascimento,local_nascimento,pai_id,mae_id FROM pessoas WHERE (ativo IS NULL OR ativo=1) ORDER BY id LIMIT 5";
$r = $conn->query($testQ);
if (!$r) {
    echo "[ERRO] Query falhou: " . $conn->error . "\n";
} else {
    echo "[OK] Query principal funciona. Linhas de teste: " . $r->num_rows . "\n";
    while ($row = $r->fetch_assoc()) {
        echo "  #" . $row['id'] . " " . $row['nome'] . " " . ($row['apelido'] ?? '') . "\n";
    }
}

// 5. Tentar carregar o SuggestionEngine
echo "\n--- Carregar SuggestionEngine ---\n";
try {
    require_once __DIR__ . '/api/services/SuggestionEngine.php';
    echo "[OK] Ficheiro carregado\n";
    
    $engine = new SuggestionEngine($conn);
    echo "[OK] Instância criada\n";
    
    echo "\n--- A correr scan (LIMIT teste) ---\n";
    $result = $engine->executarScanDuplicados(true);
    echo "[OK] Scan Duplicados concluído: " . json_encode($result) . "\n";
    
    echo "\n--- A correr scan Familia Links ---\n";
    $result2 = $engine->executarScanFamiliaLinks();
    echo "[OK] Scan Familia Links concluído: " . json_encode($result2) . "\n";
    
} catch (Throwable $e) {
    echo "[ERRO] " . get_class($e) . ": " . $e->getMessage() . "\n";
    echo "  Ficheiro: " . $e->getFile() . " linha " . $e->getLine() . "\n";
    echo "  Trace:\n" . $e->getTraceAsString() . "\n";
}

echo "\n=== FIM DO DIAGNÓSTICO ===\n";
