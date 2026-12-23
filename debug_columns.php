<?php
/**
 * Debug script: mostra exatamente como as colunas do Excel são lidas pelo JS
 * e como o PHP as mapeia.
 * 
 * USO: Enviar POST com JSON do mesmo formato que o frontend envia
 * ou aceder via GET para ver instruções.
 */
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode([
        'info' => 'POST um JSON com { "rows": [ { ...primeira_linha... } ] } para ver o debug do mapeamento',
        'dica' => 'Ou usa o botão de debug no frontend'
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$rows = $input['rows'] ?? [];

if (empty($rows)) {
    echo json_encode(['error' => 'Nenhuma row recebida']);
    exit;
}

$firstRow = $rows[0];
$columns = array_keys($firstRow);

// ─── Simular o mesmo mapeamento do api.php ───
$resolvedMap = [];
$unmappedCols = [];

foreach ($columns as $idx => $col) {
    $lower = mb_strtolower(trim($col), 'UTF-8');
    // Remover acentos para normalização
    $normalized = strtr($lower, [
        'á'=>'a','à'=>'a','ã'=>'a','â'=>'a',
        'é'=>'e','ê'=>'e','è'=>'e',
        'í'=>'i','î'=>'i',
        'ó'=>'o','ô'=>'o','õ'=>'o','ò'=>'o',
        'ú'=>'u','û'=>'u','ù'=>'u',
        'ç'=>'c','ñ'=>'n'
    ]);

    $hasAno = ($normalized === 'ano' || $lower === 'ano');
    $hasDia = ($normalized === 'dia' || $lower === 'dia');
    $hasMes = (strpos($normalized, 'mes') !== false || $lower === 'mês');

    if ($hasAno && !isset($resolvedMap['ano'])) { $resolvedMap['ano'] = $col; continue; }
    if ($hasDia && !isset($resolvedMap['dia'])) { $resolvedMap['dia'] = $col; continue; }
    if ($hasMes && !isset($resolvedMap['mes'])) { $resolvedMap['mes'] = $col; continue; }

    $hasNoivo = (strpos($normalized, 'noivo') !== false);
    $hasNoiva = (strpos($normalized, 'noiva') !== false);
    $hasPai   = (strpos($normalized, 'pai') !== false);
    $hasMae   = (strpos($normalized, 'mae') !== false || strpos($lower, 'mãe') !== false);
    $hasLugar = (strpos($normalized, 'lugar') !== false || strpos($normalized, 'freg') !== false || strpos($normalized, 'local') !== false);
    $hasNome  = (strpos($normalized, 'nome') !== false);

    $mapped = false;
    
    $analysis = [
        'col_index' => $idx,
        'col_name' => $col,
        'normalized' => $normalized,
        'flags' => [
            'noivo' => $hasNoivo,
            'noiva' => $hasNoiva,
            'pai' => $hasPai,
            'mae' => $hasMae,
            'lugar' => $hasLugar,
            'nome' => $hasNome
        ]
    ];

    if ($hasNoivo && $hasPai && !$hasMae && !$hasLugar) {
        if (!isset($resolvedMap['pai_noivo'])) { $resolvedMap['pai_noivo'] = $col; $mapped = true; $analysis['mapped_to'] = 'pai_noivo'; }
    } elseif ($hasNoivo && $hasMae && !$hasPai && !$hasLugar) {
        if (!isset($resolvedMap['mae_noivo'])) { $resolvedMap['mae_noivo'] = $col; $mapped = true; $analysis['mapped_to'] = 'mae_noivo'; }
    } elseif ($hasNoiva && $hasPai && !$hasMae && !$hasLugar) {
        if (!isset($resolvedMap['pai_noiva'])) { $resolvedMap['pai_noiva'] = $col; $mapped = true; $analysis['mapped_to'] = 'pai_noiva'; }
    } elseif ($hasNoiva && $hasMae && !$hasPai && !$hasLugar) {
        if (!isset($resolvedMap['mae_noiva'])) { $resolvedMap['mae_noiva'] = $col; $mapped = true; $analysis['mapped_to'] = 'mae_noiva'; }
    } elseif ($hasNoivo && $hasPai && $hasLugar) {
        if (!isset($resolvedMap['lugar_pai_noivo'])) { $resolvedMap['lugar_pai_noivo'] = $col; $mapped = true; $analysis['mapped_to'] = 'lugar_pai_noivo'; }
    } elseif ($hasNoivo && $hasMae && $hasLugar) {
        if (!isset($resolvedMap['lugar_mae_noivo'])) { $resolvedMap['lugar_mae_noivo'] = $col; $mapped = true; $analysis['mapped_to'] = 'lugar_mae_noivo'; }
    } elseif ($hasNoiva && $hasPai && $hasLugar) {
        if (!isset($resolvedMap['lugar_pai_noiva'])) { $resolvedMap['lugar_pai_noiva'] = $col; $mapped = true; $analysis['mapped_to'] = 'lugar_pai_noiva'; }
    } elseif ($hasNoiva && $hasMae && $hasLugar) {
        if (!isset($resolvedMap['lugar_mae_noiva'])) { $resolvedMap['lugar_mae_noiva'] = $col; $mapped = true; $analysis['mapped_to'] = 'lugar_mae_noiva'; }
    } elseif ($hasNoivo && !$hasPai && !$hasMae && $hasLugar) {
        if (!isset($resolvedMap['lugar_noivo'])) { $resolvedMap['lugar_noivo'] = $col; $mapped = true; $analysis['mapped_to'] = 'lugar_noivo'; }
    } elseif ($hasNoiva && !$hasPai && !$hasMae && $hasLugar) {
        if (!isset($resolvedMap['lugar_noiva'])) { $resolvedMap['lugar_noiva'] = $col; $mapped = true; $analysis['mapped_to'] = 'lugar_noiva'; }
    } elseif ($hasNoivo && !$hasPai && !$hasMae && !$hasLugar) {
        if (!isset($resolvedMap['nome_noivo'])) { $resolvedMap['nome_noivo'] = $col; $mapped = true; $analysis['mapped_to'] = 'nome_noivo'; }
    } elseif ($hasNoiva && !$hasPai && !$hasMae && !$hasLugar) {
        if (!isset($resolvedMap['nome_noiva'])) { $resolvedMap['nome_noiva'] = $col; $mapped = true; $analysis['mapped_to'] = 'nome_noiva'; }
    }

    if (!$mapped) {
        $unmappedCols[] = $col;
        $analysis['mapped_to'] = '❌ NÃO MAPEADA';
    }
    
    $columnsAnalysis[] = $analysis;
}

// ─── FALLBACK POSICIONAL ───
$fallbackUsed = [];
$expectedOrder = [
    0 => 'ano', 1 => 'dia', 2 => 'mes',
    3 => 'nome_noivo', 4 => 'lugar_noivo',
    5 => 'nome_noiva', 6 => 'lugar_noiva',
    7 => 'pai_noivo', 8 => 'lugar_pai_noivo',
    9 => 'mae_noivo', 10 => 'lugar_mae_noivo',
    11 => 'pai_noiva', 12 => 'lugar_pai_noiva',
    13 => 'mae_noiva', 14 => 'lugar_mae_noiva'
];

$totalCols = count($columns);
foreach ($expectedOrder as $pos => $key) {
    if (!isset($resolvedMap[$key]) && $pos < $totalCols) {
        $resolvedMap[$key] = $columns[$pos];
        $fallbackUsed[$key] = "Posição $pos → \"{$columns[$pos]}\"";
    }
}

// ─── Mostrar o que seria extraído da primeira linha ───
$getVal = function(array $row, string $key) use ($resolvedMap): string {
    if (!isset($resolvedMap[$key])) return '(sem mapeamento)';
    $val = $row[$resolvedMap[$key]] ?? '';
    return trim(strval($val));
};

$extractedData = [
    'ano' => $getVal($firstRow, 'ano'),
    'dia' => $getVal($firstRow, 'dia'),
    'mes' => $getVal($firstRow, 'mes'),
    'nome_noivo' => $getVal($firstRow, 'nome_noivo'),
    'lugar_noivo' => $getVal($firstRow, 'lugar_noivo'),
    'nome_noiva' => $getVal($firstRow, 'nome_noiva'),
    'lugar_noiva' => $getVal($firstRow, 'lugar_noiva'),
    'pai_noivo' => $getVal($firstRow, 'pai_noivo'),
    'lugar_pai_noivo' => $getVal($firstRow, 'lugar_pai_noivo'),
    'mae_noivo' => $getVal($firstRow, 'mae_noivo'),
    'lugar_mae_noivo' => $getVal($firstRow, 'lugar_mae_noivo'),
    'pai_noiva' => $getVal($firstRow, 'pai_noiva'),
    'lugar_pai_noiva' => $getVal($firstRow, 'lugar_pai_noiva'),
    'mae_noiva' => $getVal($firstRow, 'mae_noiva'),
    'lugar_mae_noiva' => $getVal($firstRow, 'lugar_mae_noiva'),
];

echo json_encode([
    'total_colunas_excel' => count($columns),
    'colunas_excel' => $columns,
    'analise_por_coluna' => $columnsAnalysis,
    'mapeamento_keywords' => $resolvedMap,
    'fallback_posicional_usado' => $fallbackUsed,
    'colunas_nao_mapeadas' => $unmappedCols,
    'dados_extraidos_linha_1' => $extractedData,
    'dados_raw_linha_1' => $firstRow,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
