<?php
// Enable CORS headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database configuration
$db_host = '127.0.0.1';
$db_user = 'perelh_jose';
$db_pass = 'perelhal2026mar';
$db_name = 'perelh_genea';

// Disable strict mysqli exceptions for compatibility with PHP 8.4
mysqli_report(MYSQLI_REPORT_ERROR);

// Create connection
try {
    $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Conexão falhou: ' . $e->getMessage()]);
    exit();
}

// Check connection
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(['error' => 'Conexão falhou: ' . $conn->connect_error]);
    exit();
}

// Set charset to utf8
$conn->set_charset("utf8");

// === One-time migrations: add columns if missing ===

// 1. Add image column to notable_people
try {
    $conn->query("ALTER TABLE notable_people ADD COLUMN IF NOT EXISTS image LONGTEXT NULL DEFAULT NULL AFTER achievements");
} catch (Exception $e) { }

// 2. Add ativo and merged_into_id (compatível com MySQL 5.x)
try {
    $chk = $conn->query("SHOW COLUMNS FROM pessoas LIKE 'ativo'");
    if ($chk && $chk->num_rows === 0) {
        $conn->query("ALTER TABLE pessoas ADD COLUMN ativo TINYINT(1) NOT NULL DEFAULT 1");
    }
} catch (Exception $e) { }
try {
    $chk = $conn->query("SHOW COLUMNS FROM pessoas LIKE 'merged_into_id'");
    if ($chk && $chk->num_rows === 0) {
        $conn->query("ALTER TABLE pessoas ADD COLUMN merged_into_id INT NULL DEFAULT NULL");
    }
} catch (Exception $e) { }

// 3. Adicionar casamentos adicionais (compatível com MySQL 5.x)
$extraCols = [
    'conjuge_id_2' => 'INT NULL DEFAULT NULL',
    'data_casamento_2' => 'VARCHAR(50) NULL DEFAULT NULL',
    'local_casamento_2' => 'VARCHAR(255) NULL DEFAULT NULL',
    'conjuge_id_3' => 'INT NULL DEFAULT NULL',
    'data_casamento_3' => 'VARCHAR(50) NULL DEFAULT NULL',
    'local_casamento_3' => 'VARCHAR(255) NULL DEFAULT NULL',
];
foreach ($extraCols as $colName => $colDef) {
    try {
        $chk = $conn->query("SHOW COLUMNS FROM pessoas LIKE '$colName'");
        if ($chk && $chk->num_rows === 0) {
            $conn->query("ALTER TABLE pessoas ADD COLUMN $colName $colDef");
        }
    } catch (Exception $e) { }
}

// 4. Criar sugestoes_duplicados
try {
    $conn->query("CREATE TABLE IF NOT EXISTS sugestoes_duplicados (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;");
} catch (Exception $e) { }


// Get request method and path
$request_method = $_SERVER['REQUEST_METHOD'];
$request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$request_path = trim($request_path, '/');

// Parse the action from the request
$parts = explode('/', $request_path);
$action = isset($parts[count($parts) - 1]) ? $parts[count($parts) - 1] : '';

// Get input data
$input = json_decode(file_get_contents('php://input'), true);

// Route requests
switch ($action) {
    case 'pessoas':
        handlePessoas($conn, $request_method);
        break;
    
    case 'sync-photos':
        handleSyncPhotos($conn);
        break;
    
    case 'relacionamentos':
        handleRelacionamentos($conn, $request_method);
        break;
    
    case 'search':
        handleSearch($conn, $input);
        break;
    
    case 'search-similar':
        handleSearchSimilar($conn, $input);
        break;
    
    case 'upload-photo':
        handlePhotoUpload($conn);
        break;
    
    case 'freguesia-history':
        handleFreguesiaHistory($conn, $request_method);
        break;
    
    case 'freguesia-stories':
        handleFreguesiaStories($conn, $request_method);
        break;
        
    case 'news-categories':
        handleNewsCategories($conn, $request_method);
        break;

    case 'news-items':
        handleNewsItems($conn, $request_method);
        break;
    
    case 'patrimonio':
        handlePatrimonio($conn, $request_method);
        break;
        
    case 'notable-people':
        handleNotablePeople($conn, $request_method);
        break;
    
    case 'auto-link':
        autoLinkGenealogyRelationships($conn);
        break;

    case 'frontpage-config':
        handleFrontpageConfig($conn, $request_method);
        break;

    case 'galeria_upload':
        handleGaleriaUpload($conn);
        break;
        
    case 'fix-relationships':
        handleFixRelationships($conn);
        break;
    
    case 'import-batismos':
        handleImportBatismos($conn, $request_method, $input);
        break;

    case 'reverter-ultima-importacao':
        // Apaga todas as pessoas criadas (sem UUID) que tenham IDs elevados e limpa relacionamentos
        if ($request_method === 'POST') {
            try {
                $conn->begin_transaction();
                
                // Pessoas inseridas via casamentos-auto não têm UUID definido e têm o maior ID
                // Para maior precisão, vamos eliminar pessoas sem UUID inseridas hoje nas últimas 2h, mas MySQL
                // não tem created_at padrão.
                // Contudo, as novas pessoas têm id > max(id_antigo).
                // Vamos apagar as pessoas onde uuid IS NULL (inseridas por esta via específica).
                
                $res = $conn->query("SELECT id FROM pessoas WHERE uuid IS NULL AND nome IS NOT NULL");
                $ids = [];
                while($row = $res->fetch_assoc()) $ids[] = $row['id'];
                
                if (count($ids) > 0) {
                    $idList = implode(',', $ids);
                    $conn->query("DELETE FROM relacionamentos WHERE pessoa1_id IN ($idList) OR pessoa2_id IN ($idList)");
                    $conn->query("DELETE FROM familias_membros WHERE pessoa_id IN ($idList)");
                    $conn->query("DELETE FROM familias WHERE marido_id IN ($idList) OR esposa_id IN ($idList)");
                    $conn->query("DELETE FROM pessoas WHERE id IN ($idList)");
                }

                $conn->query("UPDATE import_batches SET status='revertido' ORDER BY id DESC LIMIT 1");
                $conn->commit();
                echo json_encode(['success' => true, 'apagadas' => count($ids)]);
            } catch (Exception $e) {
                $conn->rollback();
                http_response_code(500);
                echo json_encode(['error' => $e->getMessage()]);
            }
        }
        break;

    case 'debug-recentes':
        $res = $conn->query("SELECT id, nome, apelido, genero FROM pessoas ORDER BY id DESC LIMIT 50");
        $out = [];
        while ($row = $res->fetch_assoc()) $out[] = $row;
        echo json_encode($out);
        break;

    case 'galeria':
        handleGaleria($conn, $request_method);
        break;

    // ═══ MOTOR v2 ═══════════════════════════════════════════════════════════

    case 'familias':
        handleFamilias($conn, $request_method, $input);
        break;

    case 'factos':
        handleFactos($conn, $request_method, $input);
        break;

    case 'fontes':
        handleFontes($conn, $request_method, $input);
        break;

    case 'revisoes':
        handleRevisoes($conn, $request_method, $input);
        break;

    case 'sugestoes':
        handleSugestoes($conn, $request_method, $input);
        break;

    case 'run-migrations':
        $res = [];
        $extraCols = [
            'conjuge_id_2' => 'INT NULL DEFAULT NULL',
            'data_casamento_2' => 'VARCHAR(50) NULL DEFAULT NULL',
            'local_casamento_2' => 'VARCHAR(255) NULL DEFAULT NULL',
            'conjuge_id_3' => 'INT NULL DEFAULT NULL',
            'data_casamento_3' => 'VARCHAR(50) NULL DEFAULT NULL',
            'local_casamento_3' => 'VARCHAR(255) NULL DEFAULT NULL',
        ];
        foreach ($extraCols as $colName => $colDef) {
            $chk = $conn->query("SHOW COLUMNS FROM pessoas LIKE '$colName'");
            if ($chk && $chk->num_rows === 0) {
                if (!$conn->query("ALTER TABLE pessoas ADD COLUMN $colName $colDef")) {
                    $res[] = "Erro MySQL ao criar $colName: " . $conn->error;
                } else {
                    $res[] = "Sucesso: Criada coluna $colName";
                }
            } else {
                $res[] = "Info: Coluna $colName já existia.";
            }
        }
        echo json_encode(["status" => "Migrações executadas", "logs" => $res], JSON_UNESCAPED_UNICODE);
        break;

    case 'merge-pessoas':
        handleMergePessoas($conn, $input);
        break;

    case 'gedcom':
        handleGedcom($conn);
        break;

    // ═══ IMPORTAÇÃO EXCEL ═════════════════════════════════════════════════

    case 'import-casamentos':
        handleImportCasamentos($conn, $request_method, $input);
        break;

    case 'import-pendentes':
        handleImportPendentes($conn, $request_method, $input);
        break;

    case 'import-decisao':
        handleImportDecisao($conn, $input);
        break;

    case 'import-batches':
        handleImportBatches($conn, $request_method);
        break;

    case 'import-rollback':
        handleImportRollback($conn, $input);
        break;

    case 'import-casamentos-auto':
        handleImportCasamentosAuto($conn, $request_method, $input);
        break;

    // ═══ GOOGLE SHEETS SYNC ══════════════════════════════════════════════════

    case 'sync-sheets':
        require_once __DIR__ . '/sync-sheets.php';
        handleSyncSheets($conn, $request_method, $input);
        break;

    case 'sync-sheets-logs':
        require_once __DIR__ . '/sync-sheets.php';
        handleSyncSheets($conn, 'GET', $input, 'logs');
        break;

    case 'sync-sheets-config':
        require_once __DIR__ . '/sync-sheets.php';
        handleSyncSheets($conn, 'POST', $input, 'config');
        break;

    // ═══ BACKUP / RESTORE ════════════════════════════════════════════════════

    case 'backup-genealogia':
        if ($request_method !== 'POST') { http_response_code(405); echo json_encode(['error' => 'POST only']); break; }
        try {
            $backupDir = __DIR__ . '/backups';
            if (!is_dir($backupDir)) mkdir($backupDir, 0755, true);

            $timestamp = date('Y-m-d_H-i-s');
            $filename = "backup_genealogia_{$timestamp}.json";
            $filepath = $backupDir . '/' . $filename;

            $backup = ['created_at' => date('c'), 'tables' => []];

            // Pessoas
            $r = $conn->query("SELECT * FROM pessoas ORDER BY id");
            $rows = [];
            while ($row = $r->fetch_assoc()) $rows[] = $row;
            $backup['tables']['pessoas'] = $rows;

            // Familias
            $r = $conn->query("SELECT * FROM familias ORDER BY id");
            $rows = [];
            while ($row = $r->fetch_assoc()) $rows[] = $row;
            $backup['tables']['familias'] = $rows;

            // Familias_membros
            $r = $conn->query("SELECT * FROM familias_membros ORDER BY id");
            $rows = [];
            while ($row = $r->fetch_assoc()) $rows[] = $row;
            $backup['tables']['familias_membros'] = $rows;

            // Relacionamentos
            $r = $conn->query("SELECT * FROM relacionamentos ORDER BY id");
            $rows = [];
            while ($row = $r->fetch_assoc()) $rows[] = $row;
            $backup['tables']['relacionamentos'] = $rows;

            $json = json_encode($backup, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
            file_put_contents($filepath, $json);

            $totalPessoas = count($backup['tables']['pessoas']);
            $totalFamilias = count($backup['tables']['familias']);
            $sizeMB = round(strlen($json) / 1024 / 1024, 2);

            echo json_encode([
                'success' => true,
                'filename' => $filename,
                'pessoas' => $totalPessoas,
                'familias' => $totalFamilias,
                'size_mb' => $sizeMB
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()]);
        }
        break;

    case 'list-backups':
        $backupDir = __DIR__ . '/backups';
        $files = [];
        if (is_dir($backupDir)) {
            foreach (glob($backupDir . '/backup_genealogia_*.json') as $f) {
                $files[] = [
                    'filename' => basename($f),
                    'size_mb' => round(filesize($f) / 1024 / 1024, 2),
                    'date' => date('Y-m-d H:i:s', filemtime($f))
                ];
            }
            usort($files, fn($a, $b) => strcmp($b['date'], $a['date']));
        }
        echo json_encode($files);
        break;

    case 'restore-genealogia':
        if ($request_method !== 'POST') { http_response_code(405); echo json_encode(['error' => 'POST only']); break; }
        $targetFile = $input['filename'] ?? '';
        if (empty($targetFile)) { http_response_code(400); echo json_encode(['error' => 'filename é obrigatório']); break; }

        $backupDir = __DIR__ . '/backups';
        $filepath = $backupDir . '/' . basename($targetFile);
        if (!file_exists($filepath)) { http_response_code(404); echo json_encode(['error' => 'Ficheiro de backup não encontrado']); break; }

        try {
            $json = file_get_contents($filepath);
            $backup = json_decode($json, true);
            if (!$backup || !isset($backup['tables'])) throw new Exception('Ficheiro de backup inválido');

            $conn->begin_transaction();

            // Limpar tudo primeiro
            $conn->query("SET FOREIGN_KEY_CHECKS = 0");
            $conn->query("DELETE FROM familias_membros");
            $conn->query("DELETE FROM relacionamentos");
            $conn->query("DELETE FROM sugestoes_duplicados");
            $conn->query("DELETE FROM familias");
            $conn->query("DELETE FROM pessoas");

            // Restaurar PESSOAS
            $countPessoas = 0;
            foreach (($backup['tables']['pessoas'] ?? []) as $row) {
                $cols = array_keys($row);
                $placeholders = implode(',', array_fill(0, count($cols), '?'));
                $colNames = implode(',', array_map(fn($c) => "`$c`", $cols));
                $stmt = $conn->prepare("INSERT INTO pessoas ($colNames) VALUES ($placeholders)");
                $types = str_repeat('s', count($cols));
                $vals = array_values($row);
                $stmt->bind_param($types, ...$vals);
                $stmt->execute();
                $stmt->close();
                $countPessoas++;
            }

            // Restaurar FAMILIAS
            $countFamilias = 0;
            foreach (($backup['tables']['familias'] ?? []) as $row) {
                $cols = array_keys($row);
                $placeholders = implode(',', array_fill(0, count($cols), '?'));
                $colNames = implode(',', array_map(fn($c) => "`$c`", $cols));
                $stmt = $conn->prepare("INSERT INTO familias ($colNames) VALUES ($placeholders)");
                $types = str_repeat('s', count($cols));
                $vals = array_values($row);
                $stmt->bind_param($types, ...$vals);
                $stmt->execute();
                $stmt->close();
                $countFamilias++;
            }

            // Restaurar FAMILIAS_MEMBROS
            foreach (($backup['tables']['familias_membros'] ?? []) as $row) {
                $cols = array_keys($row);
                $placeholders = implode(',', array_fill(0, count($cols), '?'));
                $colNames = implode(',', array_map(fn($c) => "`$c`", $cols));
                $stmt = $conn->prepare("INSERT INTO familias_membros ($colNames) VALUES ($placeholders)");
                $types = str_repeat('s', count($cols));
                $vals = array_values($row);
                $stmt->bind_param($types, ...$vals);
                $stmt->execute();
                $stmt->close();
            }

            // Restaurar RELACIONAMENTOS
            foreach (($backup['tables']['relacionamentos'] ?? []) as $row) {
                $cols = array_keys($row);
                $placeholders = implode(',', array_fill(0, count($cols), '?'));
                $colNames = implode(',', array_map(fn($c) => "`$c`", $cols));
                $stmt = $conn->prepare("INSERT INTO relacionamentos ($colNames) VALUES ($placeholders)");
                $types = str_repeat('s', count($cols));
                $vals = array_values($row);
                $stmt->bind_param($types, ...$vals);
                $stmt->execute();
                $stmt->close();
            }

            $conn->query("SET FOREIGN_KEY_CHECKS = 1");
            $conn->commit();

            echo json_encode([
                'success' => true,
                'message' => "Restauração concluída com sucesso.",
                'pessoas_restauradas' => $countPessoas,
                'familias_restauradas' => $countFamilias
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            $conn->query("SET FOREIGN_KEY_CHECKS = 1");
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()]);
        }
        break;

    case 'wipe-genealogia':
        if ($request_method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Método não permitido']);
            break;
        }
        $senha = $input['senha'] ?? '';
        if ($senha !== 'APAGAR_TUDO_PERELHAL') {
            http_response_code(403);
            echo json_encode(['error' => 'Senha de segurança incorreta.']);
            break;
        }
        try {
            $conn->begin_transaction();

            // Contar antes de apagar
            $r1 = $conn->query("SELECT COUNT(*) as c FROM pessoas");
            $totalPessoas = $r1 ? $r1->fetch_assoc()['c'] : 0;
            $r2 = $conn->query("SELECT COUNT(*) as c FROM familias");
            $totalFamilias = $r2 ? $r2->fetch_assoc()['c'] : 0;

            // Ordem: dependentes primeiro
            $conn->query("DELETE FROM familias_membros");
            $conn->query("DELETE FROM relacionamentos");
            $conn->query("DELETE FROM sugestoes_duplicados");
            $conn->query("DELETE FROM familias");
            $conn->query("DELETE FROM pessoas");

            // Resetar contadores
            $conn->query("ALTER TABLE pessoas AUTO_INCREMENT = 1");
            $conn->query("ALTER TABLE familias AUTO_INCREMENT = 1");
            $conn->query("ALTER TABLE familias_membros AUTO_INCREMENT = 1");
            $conn->query("ALTER TABLE relacionamentos AUTO_INCREMENT = 1");
            $conn->query("ALTER TABLE sugestoes_duplicados AUTO_INCREMENT = 1");

            // Limpar batches de importação
            $conn->query("DELETE FROM import_batches");
            $conn->query("DELETE FROM import_pendentes");
            $conn->query("DELETE FROM sheets_sync_state");
            $conn->query("ALTER TABLE sheets_sync_state AUTO_INCREMENT = 1");

            $conn->commit();
            echo json_encode([
                'success' => true,
                'message' => "Base de dados genealógica completamente limpa.",
                'pessoas_apagadas' => intval($totalPessoas),
                'familias_apagadas' => intval($totalFamilias)
            ]);
        } catch (Exception $e) {
            $conn->rollback();
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()]);
        }
        break;

    default:
        http_response_code(404);
        echo json_encode(['error' => 'Endpoint não encontrado']);
        break;
}

$conn->close();

// ═══════════════════════════════════════════════════════════════════════════
// SISTEMA AUTOMÁTICO DE ATRIBUIÇÃO DE FOTOS A PESSOAS
// Varre a pasta /pessoas/ e faz match pelo nome normalizado + ano nascimento
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Normaliza um nome para comparação com nomes de ficheiros de fotos.
 * Remove acentos, espaços, caracteres especiais e converte para minúsculas.
 * Adiciona o ano de nascimento no final.
 * 
 * Exemplo: "José Valério Alves do Vale" + 1921 → "josevalerioalvesdovale1921"
 */
function normalizeNameForPhoto($nome, $apelido, $birthYear) {
    $full = trim($nome);
    if (!empty($apelido)) {
        $full .= ' ' . trim($apelido);
    }
    
    // Tabela de substituição de acentos (compatível com todos os servidores)
    $acentos = [
        'á' => 'a', 'à' => 'a', 'ã' => 'a', 'â' => 'a', 'ä' => 'a',
        'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
        'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i',
        'ó' => 'o', 'ò' => 'o', 'õ' => 'o', 'ô' => 'o', 'ö' => 'o',
        'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ü' => 'u',
        'ç' => 'c', 'ñ' => 'n',
        'Á' => 'a', 'À' => 'a', 'Ã' => 'a', 'Â' => 'a', 'Ä' => 'a',
        'É' => 'e', 'È' => 'e', 'Ê' => 'e', 'Ë' => 'e',
        'Í' => 'i', 'Ì' => 'i', 'Î' => 'i', 'Ï' => 'i',
        'Ó' => 'o', 'Ò' => 'o', 'Õ' => 'o', 'Ô' => 'o', 'Ö' => 'o',
        'Ú' => 'u', 'Ù' => 'u', 'Û' => 'u', 'Ü' => 'u',
        'Ç' => 'c', 'Ñ' => 'n',
    ];
    $full = strtr($full, $acentos);
    
    // Também tentar iconv como fallback para caracteres não cobertos
    if (function_exists('iconv')) {
        $converted = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $full);
        if ($converted !== false) {
            $full = $converted;
        }
    }
    
    // Remover tudo excepto letras e números
    $full = preg_replace('/[^a-zA-Z0-9]/', '', $full);
    
    // Converter para minúsculas
    $full = strtolower($full);
    
    // Adicionar ano de nascimento
    if (!empty($birthYear)) {
        $full .= $birthYear;
    }
    
    return $full;
}

/**
 * Varre a pasta /pessoas/ no servidor e faz match automático
 * entre nomes de ficheiros e pessoas na BD.
 * 
 * Retorna relatório com matches encontrados.
 */
function syncPersonPhotos($conn) {
    $pessoasDir = __DIR__ . '/pessoas/';
    $report = [
        'matched' => [],
        'unmatched_files' => [],
        'people_without_photo' => 0,
        'total_files_scanned' => 0,
        'total_updates' => 0,
    ];
    
    // Verificar se a pasta existe
    if (!is_dir($pessoasDir)) {
        // Criar a pasta se não existir
        @mkdir($pessoasDir, 0755, true);
        return $report;
    }
    
    // Listar todos os ficheiros de imagem na pasta
    $allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    $imageFiles = [];
    
    $dirHandle = opendir($pessoasDir);
    if (!$dirHandle) {
        return $report;
    }
    
    while (($file = readdir($dirHandle)) !== false) {
        if ($file === '.' || $file === '..') continue;
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        if (in_array($ext, $allowedExtensions)) {
            $nameWithoutExt = pathinfo($file, PATHINFO_FILENAME);
            $imageFiles[$nameWithoutExt] = $file;
        }
    }
    closedir($dirHandle);
    
    $report['total_files_scanned'] = count($imageFiles);
    
    if (empty($imageFiles)) {
        return $report;
    }
    
    // Buscar todas as pessoas que não têm foto atribuída
    // ou cuja foto atual já não existe no sistema
    $sql = "SELECT id, nome, apelido, data_nascimento, foto FROM pessoas WHERE (ativo = 1 OR ativo IS NULL)";
    $result = $conn->query($sql);
    
    if (!$result) {
        return $report;
    }
    
    $updates = 0;
    $matchedFiles = [];
    
    while ($row = $result->fetch_assoc()) {
        $nome = $row['nome'] ?? '';
        $apelido = $row['apelido'] ?? '';
        $dataNasc = $row['data_nascimento'] ?? '';
        $currentFoto = $row['foto'] ?? '';
        $personId = intval($row['id']);
        
        // Se não tem nome ou data de nascimento, saltar
        if (empty($nome) || empty($dataNasc)) continue;
        
        // Extrair ano de nascimento
        $birthYear = '';
        if (preg_match('/^(\d{4})/', $dataNasc, $matches)) {
            $birthYear = $matches[1];
        } elseif (preg_match('/(\d{4})$/', $dataNasc, $matches)) {
            $birthYear = $matches[1];
        }
        
        if (empty($birthYear)) continue;
        
        // Gerar chave normalizada
        $normalizedName = normalizeNameForPhoto($nome, $apelido, $birthYear);
        
        if (empty($normalizedName)) continue;
        
        // Procurar match nos ficheiros
        // O nome do ficheiro (sem extensão) deve ser igual ao nome normalizado
        $fileNameNormalized = strtolower($normalizedName);
        
        if (isset($imageFiles[$fileNameNormalized])) {
            $matchedFilename = $imageFiles[$fileNameNormalized];
            
            // Só atualizar se ainda não tem esta foto ou se é diferente
            if (empty($currentFoto) || $currentFoto !== $matchedFilename) {
                $stmt = $conn->prepare("UPDATE pessoas SET foto = ? WHERE id = ?");
                if ($stmt) {
                    $stmt->bind_param("si", $matchedFilename, $personId);
                    $stmt->execute();
                    $stmt->close();
                    $updates++;
                }
            }
            
            $report['matched'][] = [
                'person_id' => $personId,
                'name' => trim($nome . ' ' . $apelido),
                'birth_year' => $birthYear,
                'photo_file' => $matchedFilename,
                'was_update' => (empty($currentFoto) || $currentFoto !== $matchedFilename)
            ];
            $matchedFiles[$fileNameNormalized] = true;
        } else {
            // Pessoa sem match - contar apenas se não tem foto
            if (empty($currentFoto)) {
                $report['people_without_photo']++;
            }
        }
    }
    
    // Ficheiros sem correspondência
    foreach ($imageFiles as $nameKey => $filename) {
        if (!isset($matchedFiles[$nameKey])) {
            $report['unmatched_files'][] = $filename;
        }
    }
    
    $report['total_updates'] = $updates;
    
    return $report;
}

/**
 * Endpoint manual para sincronizar fotos.
 * POST /sync-photos
 */
function handleSyncPhotos($conn) {
    $report = syncPersonPhotos($conn);
    echo json_encode([
        'success' => true,
        'message' => "Sincronização concluída: {$report['total_updates']} fotos atribuídas.",
        'report' => $report
    ], JSON_UNESCAPED_UNICODE);
}

// Helper function to safely convert values to appropriate types
function getIntOrNull($value) {
    if (empty($value) || $value === null) {
        return null;
    }
    $int_val = intval($value);
    return $int_val > 0 ? $int_val : null;
}

function getStringOrNull($value) {
    if (empty($value) || $value === null) {
        return null;
    }
    return trim($value);
}

// Helper function to create bidirectional relationships in the relacionamentos table
function createBidirectionalRelationship($conn, $person1_id, $person2_id, $relationship_type) {
    if (!$person1_id || !$person2_id) {
        return;
    }
    
    // Insert forward relationship
    $sql1 = "INSERT IGNORE INTO relacionamentos (pessoa1_id, pessoa2_id, tipo) VALUES (?, ?, ?)";
    $stmt1 = $conn->prepare($sql1);
    if ($stmt1) {
        $stmt1->bind_param("iis", $person1_id, $person2_id, $relationship_type);
        $stmt1->execute();
        $stmt1->close();
    }
    
    // Insert reverse relationship (only for non-directional types)
    $bidirectional_types = ['casado', 'amigo', 'colega'];
    if (in_array($relationship_type, $bidirectional_types)) {
        $sql2 = "INSERT IGNORE INTO relacionamentos (pessoa1_id, pessoa2_id, tipo) VALUES (?, ?, ?)";
        $stmt2 = $conn->prepare($sql2);
        if ($stmt2) {
            $stmt2->bind_param("iis", $person2_id, $person1_id, $relationship_type);
            $stmt2->execute();
            $stmt2->close();
        }
    }
}

function handleFixRelationships($conn) {
    $updates = [
        'phase1_grandparents_to_parents' => 0,
        'phase2_parents_coupled' => 0,
        'phase3_grandparents_coupled' => 0,
        'phase4_sibling_consistency' => 0,
        'phase5_reverse_grandparents' => 0,
        'phase6_relacionamentos_synced' => 0,
        'phase7_marriage_data_synced' => 0,
    ];

    // Helper: safe update that only fills NULL/0 fields
    $safeUpdate = function($conn, $field, $value, $target_id) {
        $sql = "UPDATE pessoas SET $field = ? WHERE id = ? AND ($field IS NULL OR $field = 0)";
        $stmt = $conn->prepare($sql);
        if ($stmt) {
            $stmt->bind_param("ii", $value, $target_id);
            $stmt->execute();
            $affected = $stmt->affected_rows;
            $stmt->close();
            return $affected > 0 ? 1 : 0;
        }
        return 0;
    };

    // Run multiple passes so cascading fixes propagate
    $max_passes = 5;
    for ($pass = 0; $pass < $max_passes; $pass++) {
        $changes_this_pass = 0;

        // ===== FASE 1: Avós → Pais (grandparent IDs → parent records) =====
        // If person has avo_paterno_id + pai_id → father.pai_id = avo_paterno_id
        $sql = "SELECT id, pai_id, mae_id, avo_paterno_id, ava_paterna_id, avo_materno_id, ava_materna_id FROM pessoas";
        $result = $conn->query($sql);
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $pai_id = $row['pai_id'] ? intval($row['pai_id']) : null;
                $mae_id = $row['mae_id'] ? intval($row['mae_id']) : null;
                $avo_pat = $row['avo_paterno_id'] ? intval($row['avo_paterno_id']) : null;
                $ava_pat = $row['ava_paterna_id'] ? intval($row['ava_paterna_id']) : null;
                $avo_mat = $row['avo_materno_id'] ? intval($row['avo_materno_id']) : null;
                $ava_mat = $row['ava_materna_id'] ? intval($row['ava_materna_id']) : null;

                // Paternal grandfather → father's pai_id
                if ($avo_pat && $pai_id) {
                    $c = $safeUpdate($conn, 'pai_id', $avo_pat, $pai_id);
                    $updates['phase1_grandparents_to_parents'] += $c;
                    $changes_this_pass += $c;
                }
                // Paternal grandmother → father's mae_id
                if ($ava_pat && $pai_id) {
                    $c = $safeUpdate($conn, 'mae_id', $ava_pat, $pai_id);
                    $updates['phase1_grandparents_to_parents'] += $c;
                    $changes_this_pass += $c;
                }
                // Maternal grandfather → mother's pai_id
                if ($avo_mat && $mae_id) {
                    $c = $safeUpdate($conn, 'pai_id', $avo_mat, $mae_id);
                    $updates['phase1_grandparents_to_parents'] += $c;
                    $changes_this_pass += $c;
                }
                // Maternal grandmother → mother's mae_id
                if ($ava_mat && $mae_id) {
                    $c = $safeUpdate($conn, 'mae_id', $ava_mat, $mae_id);
                    $updates['phase1_grandparents_to_parents'] += $c;
                    $changes_this_pass += $c;
                }
            }
        }

        // ===== FASE 2: Pais como cônjuges =====
        $sql2 = "SELECT DISTINCT pai_id, mae_id FROM pessoas WHERE pai_id IS NOT NULL AND pai_id != 0 AND mae_id IS NOT NULL AND mae_id != 0";
        $result2 = $conn->query($sql2);
        if ($result2) {
            while ($row = $result2->fetch_assoc()) {
                $pai_id = intval($row['pai_id']);
                $mae_id = intval($row['mae_id']);
                // Link father → mother
                $c = $safeUpdate($conn, 'conjuge_id', $mae_id, $pai_id);
                $updates['phase2_parents_coupled'] += $c;
                $changes_this_pass += $c;
                // Link mother → father
                $c = $safeUpdate($conn, 'conjuge_id', $pai_id, $mae_id);
                $updates['phase2_parents_coupled'] += $c;
                $changes_this_pass += $c;
            }
        }

        // ===== FASE 3: Avós como cônjuges =====
        // Paternal grandparents
        $sql3a = "SELECT DISTINCT avo_paterno_id, ava_paterna_id FROM pessoas WHERE avo_paterno_id IS NOT NULL AND avo_paterno_id != 0 AND ava_paterna_id IS NOT NULL AND ava_paterna_id != 0";
        $result3a = $conn->query($sql3a);
        if ($result3a) {
            while ($row = $result3a->fetch_assoc()) {
                $avo = intval($row['avo_paterno_id']);
                $ava = intval($row['ava_paterna_id']);
                $c = $safeUpdate($conn, 'conjuge_id', $ava, $avo);
                $updates['phase3_grandparents_coupled'] += $c;
                $changes_this_pass += $c;
                $c = $safeUpdate($conn, 'conjuge_id', $avo, $ava);
                $updates['phase3_grandparents_coupled'] += $c;
                $changes_this_pass += $c;
            }
        }
        // Maternal grandparents
        $sql3b = "SELECT DISTINCT avo_materno_id, ava_materna_id FROM pessoas WHERE avo_materno_id IS NOT NULL AND avo_materno_id != 0 AND ava_materna_id IS NOT NULL AND ava_materna_id != 0";
        $result3b = $conn->query($sql3b);
        if ($result3b) {
            while ($row = $result3b->fetch_assoc()) {
                $avo = intval($row['avo_materno_id']);
                $ava = intval($row['ava_materna_id']);
                $c = $safeUpdate($conn, 'conjuge_id', $ava, $avo);
                $updates['phase3_grandparents_coupled'] += $c;
                $changes_this_pass += $c;
                $c = $safeUpdate($conn, 'conjuge_id', $avo, $ava);
                $updates['phase3_grandparents_coupled'] += $c;
                $changes_this_pass += $c;
            }
        }

        // ===== FASE 4: Consistência entre irmãos =====
        // Siblings sharing pai_id should share mae_id and grandparents
        $sql4a = "SELECT pai_id, 
                    MAX(CASE WHEN mae_id IS NOT NULL AND mae_id != 0 THEN mae_id END) AS shared_mae,
                    MAX(CASE WHEN avo_paterno_id IS NOT NULL AND avo_paterno_id != 0 THEN avo_paterno_id END) AS shared_avo_pat,
                    MAX(CASE WHEN ava_paterna_id IS NOT NULL AND ava_paterna_id != 0 THEN ava_paterna_id END) AS shared_ava_pat,
                    MAX(CASE WHEN avo_materno_id IS NOT NULL AND avo_materno_id != 0 THEN avo_materno_id END) AS shared_avo_mat,
                    MAX(CASE WHEN ava_materna_id IS NOT NULL AND ava_materna_id != 0 THEN ava_materna_id END) AS shared_ava_mat
                  FROM pessoas 
                  WHERE pai_id IS NOT NULL AND pai_id != 0 
                  GROUP BY pai_id HAVING COUNT(*) > 1";
        $result4a = $conn->query($sql4a);
        if ($result4a) {
            while ($row = $result4a->fetch_assoc()) {
                $pai_id = intval($row['pai_id']);
                $fields = [
                    'mae_id' => $row['shared_mae'],
                    'avo_paterno_id' => $row['shared_avo_pat'],
                    'ava_paterna_id' => $row['shared_ava_pat'],
                    'avo_materno_id' => $row['shared_avo_mat'],
                    'ava_materna_id' => $row['shared_ava_mat'],
                ];
                foreach ($fields as $field => $value) {
                    if ($value) {
                        $val = intval($value);
                        $upd_sql = "UPDATE pessoas SET $field = ? WHERE pai_id = ? AND ($field IS NULL OR $field = 0)";
                        $upd_stmt = $conn->prepare($upd_sql);
                        if ($upd_stmt) {
                            $upd_stmt->bind_param("ii", $val, $pai_id);
                            $upd_stmt->execute();
                            $aff = $upd_stmt->affected_rows;
                            $updates['phase4_sibling_consistency'] += $aff;
                            $changes_this_pass += $aff;
                            $upd_stmt->close();
                        }
                    }
                }
            }
        }
        // Siblings sharing mae_id should share pai_id and grandparents
        $sql4b = "SELECT mae_id, 
                    MAX(CASE WHEN pai_id IS NOT NULL AND pai_id != 0 THEN pai_id END) AS shared_pai,
                    MAX(CASE WHEN avo_paterno_id IS NOT NULL AND avo_paterno_id != 0 THEN avo_paterno_id END) AS shared_avo_pat,
                    MAX(CASE WHEN ava_paterna_id IS NOT NULL AND ava_paterna_id != 0 THEN ava_paterna_id END) AS shared_ava_pat,
                    MAX(CASE WHEN avo_materno_id IS NOT NULL AND avo_materno_id != 0 THEN avo_materno_id END) AS shared_avo_mat,
                    MAX(CASE WHEN ava_materna_id IS NOT NULL AND ava_materna_id != 0 THEN ava_materna_id END) AS shared_ava_mat
                  FROM pessoas 
                  WHERE mae_id IS NOT NULL AND mae_id != 0 
                  GROUP BY mae_id HAVING COUNT(*) > 1";
        $result4b = $conn->query($sql4b);
        if ($result4b) {
            while ($row = $result4b->fetch_assoc()) {
                $mae_id = intval($row['mae_id']);
                $fields = [
                    'pai_id' => $row['shared_pai'],
                    'avo_paterno_id' => $row['shared_avo_pat'],
                    'ava_paterna_id' => $row['shared_ava_pat'],
                    'avo_materno_id' => $row['shared_avo_mat'],
                    'ava_materna_id' => $row['shared_ava_mat'],
                ];
                foreach ($fields as $field => $value) {
                    if ($value) {
                        $val = intval($value);
                        $upd_sql = "UPDATE pessoas SET $field = ? WHERE mae_id = ? AND ($field IS NULL OR $field = 0)";
                        $upd_stmt = $conn->prepare($upd_sql);
                        if ($upd_stmt) {
                            $upd_stmt->bind_param("ii", $val, $mae_id);
                            $upd_stmt->execute();
                            $aff = $upd_stmt->affected_rows;
                            $updates['phase4_sibling_consistency'] += $aff;
                            $changes_this_pass += $aff;
                            $upd_stmt->close();
                        }
                    }
                }
            }
        }

        // ===== FASE 5: Inferência reversa de avós =====
        // If father has pai_id → person should have avo_paterno_id
        // If father has mae_id → person should have ava_paterna_id
        // If mother has pai_id → person should have avo_materno_id
        // If mother has mae_id → person should have ava_materna_id
        $sql5 = "SELECT p.id, p.pai_id, p.mae_id, p.avo_paterno_id, p.ava_paterna_id, p.avo_materno_id, p.ava_materna_id,
                        pai.pai_id AS pai_pai, pai.mae_id AS pai_mae,
                        mae.pai_id AS mae_pai, mae.mae_id AS mae_mae
                 FROM pessoas p
                 LEFT JOIN pessoas pai ON p.pai_id = pai.id
                 LEFT JOIN pessoas mae ON p.mae_id = mae.id
                 WHERE p.pai_id IS NOT NULL OR p.mae_id IS NOT NULL";
        $result5 = $conn->query($sql5);
        if ($result5) {
            while ($row = $result5->fetch_assoc()) {
                $pid = intval($row['id']);
                // Father's father → avo_paterno_id
                if ($row['pai_pai'] && intval($row['pai_pai']) > 0 && (!$row['avo_paterno_id'] || intval($row['avo_paterno_id']) == 0)) {
                    $c = $safeUpdate($conn, 'avo_paterno_id', intval($row['pai_pai']), $pid);
                    $updates['phase5_reverse_grandparents'] += $c;
                    $changes_this_pass += $c;
                }
                // Father's mother → ava_paterna_id
                if ($row['pai_mae'] && intval($row['pai_mae']) > 0 && (!$row['ava_paterna_id'] || intval($row['ava_paterna_id']) == 0)) {
                    $c = $safeUpdate($conn, 'ava_paterna_id', intval($row['pai_mae']), $pid);
                    $updates['phase5_reverse_grandparents'] += $c;
                    $changes_this_pass += $c;
                }
                // Mother's father → avo_materno_id
                if ($row['mae_pai'] && intval($row['mae_pai']) > 0 && (!$row['avo_materno_id'] || intval($row['avo_materno_id']) == 0)) {
                    $c = $safeUpdate($conn, 'avo_materno_id', intval($row['mae_pai']), $pid);
                    $updates['phase5_reverse_grandparents'] += $c;
                    $changes_this_pass += $c;
                }
                // Mother's mother → ava_materna_id
                if ($row['mae_mae'] && intval($row['mae_mae']) > 0 && (!$row['ava_materna_id'] || intval($row['ava_materna_id']) == 0)) {
                    $c = $safeUpdate($conn, 'ava_materna_id', intval($row['mae_mae']), $pid);
                    $updates['phase5_reverse_grandparents'] += $c;
                    $changes_this_pass += $c;
                }
            }
        }

        // If no changes in this pass, stop iterating
        if ($changes_this_pass === 0) {
            break;
        }
    }

    // ===== FASE 6: Sync tabela relacionamentos (runs once) =====
    $sql6 = "SELECT id, pai_id, mae_id, conjuge_id, avo_paterno_id, ava_paterna_id, avo_materno_id, ava_materna_id, padrinho_id, madrinha_id FROM pessoas";
    $result6 = $conn->query($sql6);
    if ($result6) {
        while ($row = $result6->fetch_assoc()) {
            $pid = intval($row['id']);
            $rels = [
                ['field' => 'pai_id', 'type' => 'pai-filho'],
                ['field' => 'mae_id', 'type' => 'mãe-filha'],
                ['field' => 'avo_paterno_id', 'type' => 'avô-neto'],
                ['field' => 'ava_paterna_id', 'type' => 'avó-neto'],
                ['field' => 'avo_materno_id', 'type' => 'avô-neto'],
                ['field' => 'ava_materna_id', 'type' => 'avó-neto'],
                ['field' => 'padrinho_id', 'type' => 'padrinho-afilhado'],
                ['field' => 'madrinha_id', 'type' => 'madrinha-afilhada'],
            ];
            foreach ($rels as $rel) {
                $related_id = $row[$rel['field']] ? intval($row[$rel['field']]) : null;
                if ($related_id && $related_id > 0) {
                    // Check if relationship already exists
                    $chk = $conn->prepare("SELECT id FROM relacionamentos WHERE pessoa1_id = ? AND pessoa2_id = ? AND tipo = ?");
                    if ($chk) {
                        $chk->bind_param("iis", $related_id, $pid, $rel['type']);
                        $chk->execute();
                        $chk_result = $chk->get_result();
                        if ($chk_result->num_rows == 0) {
                            createBidirectionalRelationship($conn, $related_id, $pid, $rel['type']);
                            $updates['phase6_relacionamentos_synced']++;
                        }
                        $chk->close();
                    }
                }
            }
            // Spouse relationship
            $conjuge_id = $row['conjuge_id'] ? intval($row['conjuge_id']) : null;
            if ($conjuge_id && $conjuge_id > 0) {
                $chk = $conn->prepare("SELECT id FROM relacionamentos WHERE ((pessoa1_id = ? AND pessoa2_id = ?) OR (pessoa1_id = ? AND pessoa2_id = ?)) AND tipo = 'casado'");
                if ($chk) {
                    $chk->bind_param("iiii", $pid, $conjuge_id, $conjuge_id, $pid);
                    $chk->execute();
                    $chk_result = $chk->get_result();
                    if ($chk_result->num_rows == 0) {
                        createBidirectionalRelationship($conn, $pid, $conjuge_id, 'casado');
                        $updates['phase6_relacionamentos_synced']++;
                    }
                    $chk->close();
                }
            }
        }
    }

    // ===== FASE 7: Sync dados de casamento =====
    $sql7 = "SELECT id, conjuge_id, data_casamento, local_casamento FROM pessoas WHERE conjuge_id IS NOT NULL AND conjuge_id != 0";
    $result7 = $conn->query($sql7);
    if ($result7) {
        while ($row = $result7->fetch_assoc()) {
            $person_id = intval($row['id']);
            $conjuge_id = intval($row['conjuge_id']);
            $data_cas = $row['data_casamento'];
            $local_cas = $row['local_casamento'];

            $sp_stmt = $conn->prepare("SELECT data_casamento, local_casamento FROM pessoas WHERE id = ?");
            if ($sp_stmt) {
                $sp_stmt->bind_param("i", $conjuge_id);
                $sp_stmt->execute();
                $sp_result = $sp_stmt->get_result();
                $sp_data = $sp_result->fetch_assoc();
                $sp_stmt->close();

                if ($sp_data) {
                    $needs_update = false;
                    $update_target = null;
                    $new_data = null;
                    $new_local = null;

                    if (($data_cas && !$sp_data['data_casamento']) || ($local_cas && !$sp_data['local_casamento'])) {
                        $needs_update = true;
                        $update_target = $conjuge_id;
                        $new_data = $data_cas ?: $sp_data['data_casamento'];
                        $new_local = $local_cas ?: $sp_data['local_casamento'];
                    } else if ((!$data_cas && $sp_data['data_casamento']) || (!$local_cas && $sp_data['local_casamento'])) {
                        $needs_update = true;
                        $update_target = $person_id;
                        $new_data = $sp_data['data_casamento'] ?: $data_cas;
                        $new_local = $sp_data['local_casamento'] ?: $local_cas;
                    }

                    if ($needs_update && $update_target) {
                        $upd = $conn->prepare("UPDATE pessoas SET data_casamento = COALESCE(data_casamento, ?), local_casamento = COALESCE(local_casamento, ?) WHERE id = ?");
                        if ($upd) {
                            $upd->bind_param("ssi", $new_data, $new_local, $update_target);
                            if ($upd->execute() && $upd->affected_rows > 0) {
                                $updates['phase7_marriage_data_synced']++;
                            }
                            $upd->close();
                        }
                    }
                }
            }
        }
    }

    // Calculate total
    $total = array_sum($updates);
    echo json_encode([
        'success' => true,
        'total_fixes' => $total,
        'details' => $updates,
        'message' => "Reparação completa: $total correções aplicadas."
    ]);
}

// Handle /pessoas requests
function handlePessoas($conn, $method) {
    if ($method === 'GET') {
        // Auto-create biografia column if missing
        $colCheck = $conn->query("SHOW COLUMNS FROM pessoas LIKE 'biografia'");
        if ($colCheck && $colCheck->num_rows === 0) {
            $conn->query("ALTER TABLE pessoas ADD COLUMN biografia TEXT NULL AFTER notas");
        }
        
        // ═══ AUTO-SYNC FOTOS ═══
        // Verificar se existem pessoas sem foto e tentar fazer match automático
        $checkNullPhotos = $conn->query("SELECT COUNT(*) as c FROM pessoas WHERE (ativo = 1 OR ativo IS NULL) AND (foto IS NULL OR foto = '')");
        $nullCount = $checkNullPhotos ? $checkNullPhotos->fetch_assoc()['c'] : 0;
        if ($nullCount > 0) {
            syncPersonPhotos($conn);
        }
        
        // Get all people
        $sql = "SELECT * FROM pessoas WHERE (ativo = 1 OR ativo IS NULL) ORDER BY nome";
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $pessoas = [];
        while ($row = $result->fetch_assoc()) {
            $pessoas[] = $row;
        }
        echo json_encode($pessoas);
    }
    else if ($method === 'POST') {
        // Create new person
        $input = json_decode(file_get_contents('php://input'), true);
        
        $nome = trim($input['nome'] ?? '');
        $apelido = getStringOrNull($input['apelido'] ?? null);
        $alcunha = getStringOrNull($input['alcunha'] ?? null);
        $genero = getStringOrNull($input['genero'] ?? null);
        $data_nascimento = getStringOrNull($input['data_nascimento'] ?? null);
        $local_nascimento = getStringOrNull($input['local_nascimento'] ?? null);
        $data_batismo = getStringOrNull($input['data_batismo'] ?? null);
        $data_casamento = getStringOrNull($input['data_casamento'] ?? null);
        $local_casamento = getStringOrNull($input['local_casamento'] ?? null);
        $conjuge_id = getIntOrNull($input['conjuge_id'] ?? null);
        
        $conjuge_id_2 = getIntOrNull($input['conjuge_id_2'] ?? null);
        $data_casamento_2 = getStringOrNull($input['data_casamento_2'] ?? null);
        $local_casamento_2 = getStringOrNull($input['local_casamento_2'] ?? null);
        $conjuge_id_3 = getIntOrNull($input['conjuge_id_3'] ?? null);
        $data_casamento_3 = getStringOrNull($input['data_casamento_3'] ?? null);
        $local_casamento_3 = getStringOrNull($input['local_casamento_3'] ?? null);
        $data_falecimento = getStringOrNull($input['data_falecimento'] ?? null);
        $local_falecimento = getStringOrNull($input['local_falecimento'] ?? null);
        $causa_morte = getStringOrNull($input['causa_morte'] ?? null);
        $pai_id = getIntOrNull($input['pai_id'] ?? null);
        $mae_id = getIntOrNull($input['mae_id'] ?? null);
        $avo_paterno_id = getIntOrNull($input['avo_paterno_id'] ?? null);
        $ava_paterna_id = getIntOrNull($input['ava_paterna_id'] ?? null);
        $avo_materno_id = getIntOrNull($input['avo_materno_id'] ?? null);
        $ava_materna_id = getIntOrNull($input['ava_materna_id'] ?? null);
        $padrinho_id = getIntOrNull($input['padrinho_id'] ?? null);
        $madrinha_id = getIntOrNull($input['madrinha_id'] ?? null);
        $notas = getStringOrNull($input['notas'] ?? null);
        $biografia = getStringOrNull($input['biografia'] ?? null);
        
        $sql = "INSERT INTO pessoas (nome, apelido, alcunha, genero, data_nascimento, local_nascimento, data_batismo, data_casamento, local_casamento, conjuge_id, conjuge_id_2, data_casamento_2, local_casamento_2, conjuge_id_3, data_casamento_3, local_casamento_3, data_falecimento, local_falecimento, causa_morte, pai_id, mae_id, avo_paterno_id, ava_paterna_id, avo_materno_id, ava_materna_id, padrinho_id, madrinha_id, notas, biografia) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        // 29 params: nome(s) apelido(s) alcunha(s) genero(s) data_nasc(s) local_nasc(s) data_bat(s) data_cas(s) local_cas(s) conjuge_id(i) conjuge_id_2(i) data_cas2(s) local_cas2(s) conjuge_id_3(i) data_cas3(s) local_cas3(s) data_falec(s) local_falec(s) causa_morte(s) pai_id(i) mae_id(i) avo_pat(i) ava_pat(i) avo_mat(i) ava_mat(i) padrinho(i) madrinha(i) notas(s) biografia(s)
        $type_string = "sssssssssiisissississiiiiiiiss";
        
        $stmt->bind_param($type_string, 
            $nome, $apelido, $alcunha, $genero, $data_nascimento, $local_nascimento, 
            $data_batismo, $data_casamento, $local_casamento, $conjuge_id, 
            $conjuge_id_2, $data_casamento_2, $local_casamento_2,
            $conjuge_id_3, $data_casamento_3, $local_casamento_3,
            $data_falecimento, $local_falecimento, $causa_morte, $pai_id, $mae_id,
            $avo_paterno_id, $ava_paterna_id, $avo_materno_id, $ava_materna_id,
            $padrinho_id, $madrinha_id, $notas, $biografia);
        
        if ($stmt->execute()) {
            $new_id = $conn->insert_id;
            $stmt->close();
            
            // Bidirectional relationships
            
            // 1. Father relationship
            if ($pai_id) {
                createBidirectionalRelationship($conn, $pai_id, $new_id, 'pai-filho');
            }
            
            // 2. Mother relationship
            if ($mae_id) {
                createBidirectionalRelationship($conn, $mae_id, $new_id, 'mãe-filha');
            }
            
            // 3. Paternal grandfather
            if ($avo_paterno_id) {
                createBidirectionalRelationship($conn, $avo_paterno_id, $new_id, 'avô-neto');
            }
            
            // 4. Paternal grandmother
            if ($ava_paterna_id) {
                createBidirectionalRelationship($conn, $ava_paterna_id, $new_id, 'avó-neto');
            }
            
            // 5. Maternal grandfather
            if ($avo_materno_id) {
                createBidirectionalRelationship($conn, $avo_materno_id, $new_id, 'avô-neto');
            }
            
            // 6. Maternal grandmother
            if ($ava_materna_id) {
                createBidirectionalRelationship($conn, $ava_materna_id, $new_id, 'avó-neto');
            }
            
            // 7. Godfather
            if ($padrinho_id) {
                createBidirectionalRelationship($conn, $padrinho_id, $new_id, 'padrinho-afilhado');
            }
            
            // 8. Godmother
            if ($madrinha_id) {
                createBidirectionalRelationship($conn, $madrinha_id, $new_id, 'madrinha-afilhada');
            }
            
            // 9. Spouse - bidirectional direct update
            if ($conjuge_id) {
                $upd = $conn->prepare("UPDATE pessoas SET conjuge_id = ?, data_casamento = ?, local_casamento = ? WHERE id = ? AND (conjuge_id IS NULL OR conjuge_id = 0)");
                if ($upd) {
                    $upd->bind_param("issi", $new_id, $data_casamento, $local_casamento, $conjuge_id);
                    $upd->execute();
                    $upd->close();
                }
                createBidirectionalRelationship($conn, $conjuge_id, $new_id, 'casado');
            }
            if ($conjuge_id_2) {
                createBidirectionalRelationship($conn, $conjuge_id_2, $new_id, 'casado');
            }
            if ($conjuge_id_3) {
                createBidirectionalRelationship($conn, $conjuge_id_3, $new_id, 'casado');
            }
            
            // 10. Auto-relate father and mother as couple if both exist
            if ($pai_id && $mae_id && $pai_id !== $mae_id) {
                createBidirectionalRelationship($conn, $pai_id, $mae_id, 'casado');
            }
            
            // 11. Auto-relate grandparents to parents
            // If paternal grandfather is defined, make him the father of this person's father
            if ($avo_paterno_id && $pai_id) {
                $upd = $conn->prepare("UPDATE pessoas SET pai_id = ? WHERE id = ? AND (pai_id IS NULL OR pai_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $avo_paterno_id, $pai_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            // If paternal grandmother is defined, make her the mother of this person's father
            if ($ava_paterna_id && $pai_id) {
                $upd = $conn->prepare("UPDATE pessoas SET mae_id = ? WHERE id = ? AND (mae_id IS NULL OR mae_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $ava_paterna_id, $pai_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            // If maternal grandfather is defined, make him the father of this person's mother
            if ($avo_materno_id && $mae_id) {
                $upd = $conn->prepare("UPDATE pessoas SET pai_id = ? WHERE id = ? AND (pai_id IS NULL OR pai_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $avo_materno_id, $mae_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            // If maternal grandmother is defined, make her the mother of this person's mother
            if ($ava_materna_id && $mae_id) {
                $upd = $conn->prepare("UPDATE pessoas SET mae_id = ? WHERE id = ? AND (mae_id IS NULL OR mae_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $ava_materna_id, $mae_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            echo json_encode(['id' => $new_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
            $stmt->close();
        }
    }
    else if ($method === 'PUT') {
        // Update person
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $nome = trim($input['nome'] ?? '');
        $apelido = getStringOrNull($input['apelido'] ?? null);
        $alcunha = getStringOrNull($input['alcunha'] ?? null);
        $genero = getStringOrNull($input['genero'] ?? null);
        $data_nascimento = getStringOrNull($input['data_nascimento'] ?? null);
        $local_nascimento = getStringOrNull($input['local_nascimento'] ?? null);
        $data_batismo = getStringOrNull($input['data_batismo'] ?? null);
        $data_casamento = getStringOrNull($input['data_casamento'] ?? null);
        $local_casamento = getStringOrNull($input['local_casamento'] ?? null);
        $conjuge_id = getIntOrNull($input['conjuge_id'] ?? null);
        
        $conjuge_id_2 = getIntOrNull($input['conjuge_id_2'] ?? null);
        $data_casamento_2 = getStringOrNull($input['data_casamento_2'] ?? null);
        $local_casamento_2 = getStringOrNull($input['local_casamento_2'] ?? null);
        $conjuge_id_3 = getIntOrNull($input['conjuge_id_3'] ?? null);
        $data_casamento_3 = getStringOrNull($input['data_casamento_3'] ?? null);
        $local_casamento_3 = getStringOrNull($input['local_casamento_3'] ?? null);
        
        $data_falecimento = getStringOrNull($input['data_falecimento'] ?? null);
        $local_falecimento = getStringOrNull($input['local_falecimento'] ?? null);
        $causa_morte = getStringOrNull($input['causa_morte'] ?? null);
        $pai_id = getIntOrNull($input['pai_id'] ?? null);
        $mae_id = getIntOrNull($input['mae_id'] ?? null);
        $avo_paterno_id = getIntOrNull($input['avo_paterno_id'] ?? null);
        $ava_paterna_id = getIntOrNull($input['ava_paterna_id'] ?? null);
        $avo_materno_id = getIntOrNull($input['avo_materno_id'] ?? null);
        $ava_materna_id = getIntOrNull($input['ava_materna_id'] ?? null);
        $padrinho_id = getIntOrNull($input['padrinho_id'] ?? null);
        $madrinha_id = getIntOrNull($input['madrinha_id'] ?? null);
        $notas = getStringOrNull($input['notas'] ?? null);
        $biografia = getStringOrNull($input['biografia'] ?? null);
        
        $sql = "UPDATE pessoas SET nome = ?, apelido = ?, alcunha = ?, genero = ?, data_nascimento = ?, local_nascimento = ?, data_batismo = ?, data_casamento = ?, local_casamento = ?, conjuge_id = ?, conjuge_id_2 = ?, data_casamento_2 = ?, local_casamento_2 = ?, conjuge_id_3 = ?, data_casamento_3 = ?, local_casamento_3 = ?, data_falecimento = ?, local_falecimento = ?, causa_morte = ?, pai_id = ?, mae_id = ?, avo_paterno_id = ?, ava_paterna_id = ?, avo_materno_id = ?, ava_materna_id = ?, padrinho_id = ?, madrinha_id = ?, notas = ?, biografia = ? WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        // 30 params: nome(s) apelido(s) alcunha(s) genero(s) data_nasc(s) local_nasc(s) data_bat(s) data_cas(s) local_cas(s) conjuge_id(i) conjuge_id_2(i) data_cas_2(s) local_cas_2(s) conjuge_id_3(i) data_cas_3(s) local_cas_3(s) data_falec(s) local_falec(s) causa_morte(s) pai_id(i) mae_id(i) avo_pat(i) ava_pat(i) avo_mat(i) ava_mat(i) padrinho(i) madrinha(i) notas(s) biografia(s) id(i)
        $type_string = "sssssssssiississsssiiiiiiiissi";
        
        try {
            $stmt->bind_param($type_string,
                $nome, $apelido, $alcunha, $genero, $data_nascimento, $local_nascimento,
                $data_batismo, $data_casamento, $local_casamento, $conjuge_id,
                $conjuge_id_2, $data_casamento_2, $local_casamento_2,
                $conjuge_id_3, $data_casamento_3, $local_casamento_3,
                $data_falecimento, $local_falecimento, $causa_morte, $pai_id, $mae_id,
                $avo_paterno_id, $ava_paterna_id, $avo_materno_id, $ava_materna_id,
                $padrinho_id, $madrinha_id, $notas, $biografia, $id);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['error' => 'Erro bind_param: ' . $e->getMessage()]);
            return;
        }
        
        if ($stmt->execute()) {
            $stmt->close();
            
            // Bidirectional relationships for UPDATE
            
            // 1. Father relationship
            if ($pai_id) {
                createBidirectionalRelationship($conn, $pai_id, $id, 'pai-filho');
            }
            
            // 2. Mother relationship
            if ($mae_id) {
                createBidirectionalRelationship($conn, $mae_id, $id, 'mãe-filha');
            }
            
            // 3. Paternal grandfather
            if ($avo_paterno_id) {
                createBidirectionalRelationship($conn, $avo_paterno_id, $id, 'avô-neto');
            }
            
            // 4. Paternal grandmother
            if ($ava_paterna_id) {
                createBidirectionalRelationship($conn, $ava_paterna_id, $id, 'avó-neto');
            }
            
            // 5. Maternal grandfather
            if ($avo_materno_id) {
                createBidirectionalRelationship($conn, $avo_materno_id, $id, 'avô-neto');
            }
            
            // 6. Maternal grandmother
            if ($ava_materna_id) {
                createBidirectionalRelationship($conn, $ava_materna_id, $id, 'avó-neto');
            }
            
            // 7. Godfather
            if ($padrinho_id) {
                createBidirectionalRelationship($conn, $padrinho_id, $id, 'padrinho-afilhado');
            }
            
            // 8. Godmother
            if ($madrinha_id) {
                createBidirectionalRelationship($conn, $madrinha_id, $id, 'madrinha-afilhada');
            }
            
            // 9. Spouse - bidirectional direct update
            if ($conjuge_id) {
                // Clear old spouse's link if it pointed to this person
                $clear_old = $conn->prepare("UPDATE pessoas SET conjuge_id = NULL, data_casamento = NULL, local_casamento = NULL WHERE conjuge_id = ? AND id != ?");
                if ($clear_old) {
                    $clear_old->bind_param("ii", $id, $conjuge_id);
                    $clear_old->execute();
                    $clear_old->close();
                }
                // Set new spouse to point back
                $upd_spouse = $conn->prepare("UPDATE pessoas SET conjuge_id = ?, data_casamento = ?, local_casamento = ? WHERE id = ?");
                if ($upd_spouse) {
                    $upd_spouse->bind_param("issi", $id, $data_casamento, $local_casamento, $conjuge_id);
                    $upd_spouse->execute();
                    $upd_spouse->close();
                }
                // Also create relationship record
                createBidirectionalRelationship($conn, $conjuge_id, $id, 'casado');
            } else {
                // conjuge_id was cleared - remove back-reference from whoever pointed to this person
                $clear_back = $conn->prepare("UPDATE pessoas SET conjuge_id = NULL, data_casamento = NULL, local_casamento = NULL WHERE conjuge_id = ?");
                if ($clear_back) {
                    $clear_back->bind_param("i", $id);
                    $clear_back->execute();
                    $clear_back->close();
                }
            }
            if ($conjuge_id_2) {
                createBidirectionalRelationship($conn, $conjuge_id_2, $id, 'casado');
            }
            if ($conjuge_id_3) {
                createBidirectionalRelationship($conn, $conjuge_id_3, $id, 'casado');
            }
            
            // 10. Auto-relate father and mother as couple if both exist
            if ($pai_id && $mae_id && $pai_id !== $mae_id) {
                createBidirectionalRelationship($conn, $pai_id, $mae_id, 'casado');
            }
            
            // 11. Auto-relate grandparents to parents
            // If paternal grandfather is defined, make him the father of this person's father
            if ($avo_paterno_id && $pai_id) {
                $upd = $conn->prepare("UPDATE pessoas SET pai_id = ? WHERE id = ? AND (pai_id IS NULL OR pai_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $avo_paterno_id, $pai_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            // If paternal grandmother is defined, make her the mother of this person's father
            if ($ava_paterna_id && $pai_id) {
                $upd = $conn->prepare("UPDATE pessoas SET mae_id = ? WHERE id = ? AND (mae_id IS NULL OR mae_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $ava_paterna_id, $pai_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            // If maternal grandfather is defined, make him the father of this person's mother
            if ($avo_materno_id && $mae_id) {
                $upd = $conn->prepare("UPDATE pessoas SET pai_id = ? WHERE id = ? AND (pai_id IS NULL OR pai_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $avo_materno_id, $mae_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            // If maternal grandmother is defined, make her the mother of this person's mother
            if ($ava_materna_id && $mae_id) {
                $upd = $conn->prepare("UPDATE pessoas SET mae_id = ? WHERE id = ? AND (mae_id IS NULL OR mae_id = 0)");
                if ($upd) {
                    $upd->bind_param("ii", $ava_materna_id, $mae_id);
                    $upd->execute();
                    $upd->close();
                }
            }
            
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
            $stmt->close();
        }
    }
    else if ($method === 'DELETE') {
        // Delete person
        $input = json_decode(file_get_contents('php://input'), true);
        $id = $input['id'] ?? null;
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $sql = "DELETE FROM pessoas WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}

// Handle /relacionamentos requests
function handleRelacionamentos($conn, $method) {
    if ($method === 'GET') {
        // Get all relationships
        $sql = "SELECT * FROM relacionamentos";
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $relacionamentos = [];
        while ($row = $result->fetch_assoc()) {
            $relacionamentos[] = $row;
        }
        echo json_encode($relacionamentos);
    }
    else if ($method === 'POST') {
        // Create new relationship
        $input = json_decode(file_get_contents('php://input'), true);
        
        $pessoa1_id = $input['pessoa1_id'] ?? null;
        $pessoa2_id = $input['pessoa2_id'] ?? null;
        $tipo = trim($input['tipo'] ?? '');
        
        if (!$pessoa1_id || !$pessoa2_id) {
            http_response_code(400);
            echo json_encode(['error' => 'IDs das pessoas necessários']);
            return;
        }
        
        $sql = "INSERT INTO relacionamentos (pessoa1_id, pessoa2_id, tipo) VALUES (?, ?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("iis", $pessoa1_id, $pessoa2_id, $tipo);
        
        if ($stmt->execute()) {
            echo json_encode(['id' => $conn->insert_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}

// Handle /search requests
function handleSearch($conn, $input) {
    $query = $input['query'] ?? '';
    
    if (empty($query)) {
        http_response_code(400);
        echo json_encode(['error' => 'Query necessária']);
        return;
    }
    
    $rawQuery = trim($input['query'] ?? '');
    $queryLike = '%' . $rawQuery . '%';
    $queryId = intval($rawQuery); // tenta interpretar como ID
    
    $sql = "SELECT p.*, 
            c.nome as conj_nome, c.apelido as conj_apelido,
            pai.nome as pai_nome, pai.apelido as pai_apelido,
            mae.nome as mae_nome, mae.apelido as mae_apelido,
            avopat.nome as avopat_nome, avopat.apelido as avopat_apelido,
            avamat.nome as avamat_nome, avamat.apelido as avamat_apelido,
            avomat.nome as avomat_nome, avomat.apelido as avomat_apelido,
            avamaterna.nome as avamaterna_nome, avamaterna.apelido as avamaterna_apelido
            FROM pessoas p 
            LEFT JOIN pessoas c ON p.conjuge_id = c.id
            LEFT JOIN pessoas pai ON p.pai_id = pai.id
            LEFT JOIN pessoas mae ON p.mae_id = mae.id
            LEFT JOIN pessoas avopat ON p.avo_paterno_id = avopat.id
            LEFT JOIN pessoas avamat ON p.ava_paterna_id = avamat.id
            LEFT JOIN pessoas avomat ON p.avo_materno_id = avomat.id
            LEFT JOIN pessoas avamaterna ON p.ava_materna_id = avamaterna.id
            WHERE (p.ativo = 1 OR p.ativo IS NULL) 
            AND (
                p.id = ?
                OR p.nome LIKE ? 
                OR p.apelido LIKE ? 
                OR CONCAT(p.nome, ' ', COALESCE(p.apelido, '')) LIKE ?
            )
            ORDER BY p.nome LIMIT 50";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(['error' => $conn->error]);
        return;
    }
    
    $stmt->bind_param("isss", $queryId, $queryLike, $queryLike, $queryLike);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $pessoas = [];
    while ($row = $result->fetch_assoc()) {
        $pessoas[] = $row;
    }
    echo json_encode($pessoas);
    $stmt->close();
}

// Handle /search-similar requests (detect duplicates by similar name)
function handleSearchSimilar($conn, $input) {
    $nome = $input['nome'] ?? '';
    $data_nascimento = $input['data_nascimento'] ?? null;
    
    if (empty($nome)) {
        http_response_code(400);
        echo json_encode(['error' => 'Nome necessário']);
        return;
    }
    
    // Search by name and optionally by birth date
    $search_name = '%' . $nome . '%';
    
    if (!empty($data_nascimento)) {
        // If birth date provided, search by name AND birth date
        $stmt = $conn->prepare("SELECT * FROM pessoas WHERE (ativo = 1 OR ativo IS NULL) AND (nome LIKE ? OR apelido LIKE ?) AND data_nascimento = ? ORDER BY nome LIMIT 10");
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        $stmt->bind_param("sss", $search_name, $search_name, $data_nascimento);
    } else {
        // If no birth date, just search by name
        $stmt = $conn->prepare("SELECT * FROM pessoas WHERE (ativo = 1 OR ativo IS NULL) AND (nome LIKE ? OR apelido LIKE ? OR CONCAT(nome, ' ', IFNULL(apelido, '')) LIKE ?) ORDER BY nome LIMIT 10");
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        $stmt->bind_param("sss", $search_name, $search_name, $search_name);
    }
    
    $stmt->execute();
    $result = $stmt->get_result();
    
    $pessoas = [];
    while ($row = $result->fetch_assoc()) {
        $pessoas[] = $row;
    }
    
    echo json_encode($pessoas);
    $stmt->close();
}

// Handle /upload-photo requests
function handlePhotoUpload($conn) {
    // Verificar se a coluna foto existe, se não criar
    $result = $conn->query("SHOW COLUMNS FROM pessoas LIKE 'foto'");
    if ($result->num_rows === 0) {
        $conn->query("ALTER TABLE pessoas ADD foto VARCHAR(255)");
    }
    
    $pessoa_id = $_POST['pessoa_id'] ?? null;
    
    if (!$pessoa_id) {
        http_response_code(400);
        echo json_encode(['error' => 'pessoa_id necessário']);
        return;
    }
    
    // Verify person exists
    $check_stmt = $conn->prepare("SELECT id FROM pessoas WHERE id = ?");
    if (!$check_stmt) {
        http_response_code(500);
        echo json_encode(['error' => $conn->error]);
        return;
    }
    
    $check_stmt->bind_param("i", $pessoa_id);
    $check_stmt->execute();
    $result = $check_stmt->get_result();
    
    if ($result->num_rows === 0) {
        http_response_code(404);
        echo json_encode(['error' => 'Pessoa não encontrada']);
        $check_stmt->close();
        return;
    }
    $check_stmt->close();
    
    // Handle file upload
    if (!isset($_FILES['photo'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Nenhum arquivo enviado']);
        return;
    }
    
    $file = $_FILES['photo'];
    $upload_dir = __DIR__ . '/pessoas/';
    
    // Create directory if it doesn't exist
    if (!is_dir($upload_dir)) {
        mkdir($upload_dir, 0755, true);
    }
    
    // Validate file
    $allowed_types = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!in_array($file['type'], $allowed_types)) {
        http_response_code(400);
        echo json_encode(['error' => 'Tipo de arquivo não permitido']);
        return;
    }
    
    $max_size = 5 * 1024 * 1024; // 5MB
    if ($file['size'] > $max_size) {
        http_response_code(400);
        echo json_encode(['error' => 'Arquivo muito grande']);
        return;
    }
    
    // Generate filename based on person ID and extension
    $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
    $filename = $pessoa_id . '.' . $ext;
    $filepath = $upload_dir . $filename;
    
    // Remove old photo if exists (any extension)
    foreach (scandir($upload_dir) as $f) {
        if (strpos($f, $pessoa_id . '.') === 0) {
            unlink($upload_dir . $f);
        }
    }
    
    // Move uploaded file
    if (move_uploaded_file($file['tmp_name'], $filepath)) {
        // Salvar o nome da foto na base de dados
        $update_stmt = $conn->prepare("UPDATE pessoas SET foto = ? WHERE id = ?");
        $update_stmt->bind_param("si", $filename, $pessoa_id);
        $update_stmt->execute();
        $update_stmt->close();
        
        echo json_encode(['success' => true, 'filename' => $filename, 'path' => '/pessoas/' . $filename]);
    } else {
        http_response_code(500);
        echo json_encode(['error' => 'Erro ao fazer upload do arquivo']);
    }
}

// Handle /freguesia-history requests
function handleFreguesiaHistory($conn, $method) {
    if ($method === 'GET') {
        // Get all history items
        $sql = "SELECT * FROM freguesia_history ORDER BY year DESC";
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $items = [];
        while ($row = $result->fetch_assoc()) {
            $items[] = $row;
        }
        echo json_encode($items);
    }
    else if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $title = trim($input['title'] ?? '');
        $year = getIntOrNull($input['year'] ?? null);
        $content = trim($input['content'] ?? '');
        $image = getStringOrNull($input['image'] ?? null);
        
        $sql = "INSERT INTO freguesia_history (title, year, content, image) VALUES (?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("siss", $title, $year, $content, $image);
        
        if ($stmt->execute()) {
            echo json_encode(['id' => $conn->insert_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $title = trim($input['title'] ?? '');
        $year = getIntOrNull($input['year'] ?? null);
        $content = trim($input['content'] ?? '');
        $image = getStringOrNull($input['image'] ?? null);
        
        $sql = "UPDATE freguesia_history SET title = ?, year = ?, content = ?, image = ? WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("sissi", $title, $year, $content, $image, $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $sql = "DELETE FROM freguesia_history WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}

// Handle /freguesia-stories requests
function handleFreguesiaStories($conn, $method) {
    // Verificar se a coluna image existe, se não criar
    $result = $conn->query("SHOW COLUMNS FROM freguesia_stories LIKE 'image'");
    if ($result->num_rows === 0) {
        $conn->query("ALTER TABLE freguesia_stories ADD COLUMN image VARCHAR(500) AFTER category");
    }

    // Verificar se a coluna video_url existe, se não criar
    $resVideo = $conn->query("SHOW COLUMNS FROM freguesia_stories LIKE 'video_url'");
    if ($resVideo->num_rows === 0) {
        $conn->query("ALTER TABLE freguesia_stories ADD COLUMN video_url VARCHAR(500) AFTER image");
    }

    if ($method === 'GET') {
        $sql = "SELECT * FROM freguesia_stories ORDER BY criado_em DESC";
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stories = [];
        while ($row = $result->fetch_assoc()) {
            $stories[] = $row;
        }
        echo json_encode($stories);
    }
    else if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $title = trim($input['title'] ?? '');
        $author = getStringOrNull($input['author'] ?? null);
        $content = trim($input['content'] ?? '');
        $category = getStringOrNull($input['category'] ?? 'tradição');
        $image = getStringOrNull($input['image'] ?? null);
        $video_url = getStringOrNull($input['video_url'] ?? null);
        
        $sql = "INSERT INTO freguesia_stories (title, author, content, category, image, video_url) VALUES (?, ?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("ssssss", $title, $author, $content, $category, $image, $video_url);
        
        if ($stmt->execute()) {
            echo json_encode(['id' => $conn->insert_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $title = trim($input['title'] ?? '');
        $author = getStringOrNull($input['author'] ?? null);
        $content = trim($input['content'] ?? '');
        $category = getStringOrNull($input['category'] ?? 'tradição');
        $image = getStringOrNull($input['image'] ?? null);
        $video_url = getStringOrNull($input['video_url'] ?? null);
        
        $sql = "UPDATE freguesia_stories SET title = ?, author = ?, content = ?, category = ?, image = ?, video_url = ? WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("ssssssi", $title, $author, $content, $category, $image, $video_url, $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $sql = "DELETE FROM freguesia_stories WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}

// Handle /notable-people requests
function handleNotablePeople($conn, $method) {
    if ($method === 'GET') {
        // Query notable people with their names from the pessoas table
        $sql = "SELECT np.*, p.nome, p.apelido, p.data_nascimento, p.data_falecimento, 
                       p.local_nascimento, p.foto
                FROM notable_people np
                JOIN pessoas p ON np.person_id = p.id
                ORDER BY p.nome";
                
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $items = [];
        while ($row = $result->fetch_assoc()) {
            $items[] = $row;
        }
        echo json_encode($items);
    }
    else if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $person_id = getIntOrNull($input['personId'] ?? null);
        $title = trim($input['title'] ?? '');
        $description = trim($input['description'] ?? '');
        $achievements = trim($input['achievements'] ?? '');
        $image = getStringOrNull($input['image'] ?? null);
        
        if (!$person_id) {
            http_response_code(400);
            echo json_encode(['error' => 'person_id é obrigatório']);
            return;
        }
        
        $sql = "INSERT INTO notable_people (person_id, title, description, achievements, image) VALUES (?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("issss", $person_id, $title, $description, $achievements, $image);
        
        if ($stmt->execute()) {
            echo json_encode(['id' => $conn->insert_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
        $parts = explode('/', trim($request_path, '/'));
        $id = isset($parts[count($parts) - 1]) && is_numeric($parts[count($parts) - 1]) 
              ? intval($parts[count($parts) - 1]) 
              : getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $person_id = getIntOrNull($input['personId'] ?? null);
        $title = trim($input['title'] ?? '');
        $description = trim($input['description'] ?? '');
        $achievements = trim($input['achievements'] ?? '');
        $image = getStringOrNull($input['image'] ?? null);
        
        $sql = "UPDATE notable_people SET person_id = ?, title = ?, description = ?, achievements = ?, image = ? WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("issssi", $person_id, $title, $description, $achievements, $image, $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        // Fallback: try URL path
        if (!$id) {
            $request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
            $parts = explode('/', trim($request_path, '/'));
            $id = isset($parts[count($parts) - 1]) && is_numeric($parts[count($parts) - 1]) 
                  ? intval($parts[count($parts) - 1]) 
                  : null;
        }
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $sql = "DELETE FROM notable_people WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}

// Handle /auto-link requests - automatically links grandparents to parents
function autoLinkGenealogyRelationships($conn) {
    $updated_count = 0;
    
    // Find all people with paternal grandfather defined
    $sql = "SELECT id, pai_id, avo_paterno_id FROM pessoas WHERE avo_paterno_id IS NOT NULL AND avo_paterno_id != 0 AND pai_id IS NOT NULL AND pai_id != 0";
    $result = $conn->query($sql);
    
    if ($result && $result->num_rows > 0) {
        while ($row = $result->fetch_assoc()) {
            $person_id = $row['id'];
            $pai_id = $row['pai_id'];
            $avo_paterno_id = $row['avo_paterno_id'];
            
            // Check if father already has a father
            $check = $conn->prepare("SELECT pai_id FROM pessoas WHERE id = ?");
            if ($check) {
                $check->bind_param("i", $pai_id);
                $check->execute();
                $check_result = $check->get_result();
                $pai_data = $check_result->fetch_assoc();
                $check->close();
                
                // If father doesn't have a father, set it
                if ($pai_data && (is_null($pai_data['pai_id']) || $pai_data['pai_id'] == 0)) {
                    $upd = $conn->prepare("UPDATE pessoas SET pai_id = ? WHERE id = ?");
                    if ($upd) {
                        $upd->bind_param("ii", $avo_paterno_id, $pai_id);
                        if ($upd->execute()) {
                            $updated_count++;
                        }
                        $upd->close();
                    }
                }
            }
        }
    }
    
    // Find all people with paternal grandmother defined
    $sql = "SELECT id, pai_id, ava_paterna_id FROM pessoas WHERE ava_paterna_id IS NOT NULL AND ava_paterna_id != 0 AND pai_id IS NOT NULL AND pai_id != 0";
    $result = $conn->query($sql);
    
    if ($result && $result->num_rows > 0) {
        while ($row = $result->fetch_assoc()) {
            $person_id = $row['id'];
            $pai_id = $row['pai_id'];
            $ava_paterna_id = $row['ava_paterna_id'];
            
            // Check if father already has a mother
            $check = $conn->prepare("SELECT mae_id FROM pessoas WHERE id = ?");
            if ($check) {
                $check->bind_param("i", $pai_id);
                $check->execute();
                $check_result = $check->get_result();
                $pai_data = $check_result->fetch_assoc();
                $check->close();
                
                // If father doesn't have a mother, set it
                if ($pai_data && (is_null($pai_data['mae_id']) || $pai_data['mae_id'] == 0)) {
                    $upd = $conn->prepare("UPDATE pessoas SET mae_id = ? WHERE id = ?");
                    if ($upd) {
                        $upd->bind_param("ii", $ava_paterna_id, $pai_id);
                        if ($upd->execute()) {
                            $updated_count++;
                        }
                        $upd->close();
                    }
                }
            }
        }
    }
    
    // Find all people with maternal grandfather defined
    $sql = "SELECT id, mae_id, avo_materno_id FROM pessoas WHERE avo_materno_id IS NOT NULL AND avo_materno_id != 0 AND mae_id IS NOT NULL AND mae_id != 0";
    $result = $conn->query($sql);
    
    if ($result && $result->num_rows > 0) {
        while ($row = $result->fetch_assoc()) {
            $person_id = $row['id'];
            $mae_id = $row['mae_id'];
            $avo_materno_id = $row['avo_materno_id'];
            
            // Check if mother already has a father
            $check = $conn->prepare("SELECT pai_id FROM pessoas WHERE id = ?");
            if ($check) {
                $check->bind_param("i", $mae_id);
                $check->execute();
                $check_result = $check->get_result();
                $mae_data = $check_result->fetch_assoc();
                $check->close();
                
                // If mother doesn't have a father, set it
                if ($mae_data && (is_null($mae_data['pai_id']) || $mae_data['pai_id'] == 0)) {
                    $upd = $conn->prepare("UPDATE pessoas SET pai_id = ? WHERE id = ?");
                    if ($upd) {
                        $upd->bind_param("ii", $avo_materno_id, $mae_id);
                        if ($upd->execute()) {
                            $updated_count++;
                        }
                        $upd->close();
                    }
                }
            }
        }
    }
    
    // Find all people with maternal grandmother defined
    $sql = "SELECT id, mae_id, ava_materna_id FROM pessoas WHERE ava_materna_id IS NOT NULL AND ava_materna_id != 0 AND mae_id IS NOT NULL AND mae_id != 0";
    $result = $conn->query($sql);
    
    if ($result && $result->num_rows > 0) {
        while ($row = $result->fetch_assoc()) {
            $person_id = $row['id'];
            $mae_id = $row['mae_id'];
            $ava_materna_id = $row['ava_materna_id'];
            
            // Check if mother already has a mother
            $check = $conn->prepare("SELECT mae_id FROM pessoas WHERE id = ?");
            if ($check) {
                $check->bind_param("i", $mae_id);
                $check->execute();
                $check_result = $check->get_result();
                $mae_data = $check_result->fetch_assoc();
                $check->close();
                
                // If mother doesn't have a mother, set it
                if ($mae_data && (is_null($mae_data['mae_id']) || $mae_data['mae_id'] == 0)) {
                    $upd = $conn->prepare("UPDATE pessoas SET mae_id = ? WHERE id = ?");
                    if ($upd) {
                        $upd->bind_param("ii", $ava_materna_id, $mae_id);
                        if ($upd->execute()) {
                            $updated_count++;
                        }
                        $upd->close();
                    }
                }
            }
        }
    }
    
    http_response_code(200);
    echo json_encode(['success' => true, 'updated' => $updated_count, 'message' => 'Genealogia auto-reparada com ' . $updated_count . ' actualizações']);
}

// Handle /frontpage-config requests
function handleFrontpageConfig($conn, $method) {
    if ($method === 'GET') {
        $sql = "SELECT config_json FROM frontpage_config WHERE id = 1";
        $result = $conn->query($sql);
        
        if ($result && $result->num_rows > 0) {
            $row = $result->fetch_assoc();
            echo $row['config_json']; // Já está em JSON
        } else {
            // Retorna empty object em vez de 404 para o React parsear corretamente
            echo json_encode(new stdClass());
        }
    }
    else if ($method === 'POST') {
        $input = file_get_contents('php://input');
        
        // Verifica se input é JSON válido
        $decoded = json_decode($input);
        if (json_last_error() !== JSON_ERROR_NONE) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid JSON']);
            return;
        }

        $config_json = $conn->real_escape_string($input);
        
        // Update or insert (since id=1 is our single config row)
        $sql = "INSERT INTO frontpage_config (id, config_json) VALUES (1, '$config_json') 
                ON DUPLICATE KEY UPDATE config_json = '$config_json'";
                
        if ($conn->query($sql) === TRUE) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    }
}

// Handle /galeria_upload requests for Generic Image Uploads
function handleGaleriaUpload($conn) {
    if (!isset($_FILES['photo'])) {
        http_response_code(400);
        $post_size = ini_get('post_max_size');
        echo json_encode(['error' => "Nenhum arquivo enviado. Array _FILES vazio. post_max_size=( $post_size )"]);
        return;
    }
    
    $file = $_FILES['photo'];
    
    if (is_array($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        $max_size = ini_get('upload_max_filesize');
        $err_code = is_array($file['error']) ? 'array' : $file['error'];
        echo json_encode(['error' => "Erro no upload PHP: código " . $err_code . ". upload_max_filesize=( $max_size )"]);
        return;
    }
    
    $caption = trim($_POST['caption'] ?? '');
    $is_gallery = isset($_POST['is_gallery']) && $_POST['is_gallery'] === 'true';
    
    $upload_dir = __DIR__ . '/foto/';
    if (!is_dir($upload_dir)) {
        mkdir($upload_dir, 0755, true);
    }
    
    $allowed_types = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!in_array($file['type'], $allowed_types)) {
        http_response_code(400);
        echo json_encode(['error' => 'Tipo de arquivo não permitido: ' . $file['type']]);
        return;
    }
    
    $max_size = 10 * 1024 * 1024; // 10MB para geral (para assets grandes)
    if ($file['size'] > $max_size) {
        http_response_code(400);
        echo json_encode(['error' => 'Arquivo muito grande. Máximo de 10MB.']);
        return;
    }
    
    // Gerar nome único usando time e uma random string
    $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
    $unique_name = time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    $filepath = $upload_dir . $unique_name;
    
    if (move_uploaded_file($file['tmp_name'], $filepath)) {
        // Se is_gallery for true OU houver caption definimos como guardado na galeria
        if ($is_gallery || !empty($caption)) {
            $stmt = $conn->prepare("INSERT INTO gallery_photos (filename, caption) VALUES (?, ?)");
            if ($stmt) {
                $stmt->bind_param("ss", $unique_name, $caption);
                $stmt->execute();
                $id = $stmt->insert_id;
                $stmt->close();
                echo json_encode([
                    'success' => true, 
                    'message' => 'Upload da galeria concluído', 
                    'filename' => $unique_name,
                    'id' => $id
                ]);
                return;
            }
        }
        
        // Upload genérico
        echo json_encode([
            'success' => true, 
            'message' => 'Upload genérico concluído', 
            'filename' => $unique_name
        ]);
    } else {
        http_response_code(500);
        echo json_encode(['error' => 'Erro ao fazer upload do arquivo.']);
    }
}

// Handle /patrimonio requests
function handlePatrimonio($conn, $method) {
    if ($method === 'GET') {
        $sql = "SELECT * FROM patrimonio ORDER BY id DESC";
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $items = [];
        while ($row = $result->fetch_assoc()) {
            $items[] = $row;
        }
        echo json_encode($items);
    }
    else if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $title = trim($input['title'] ?? '');
        $location = trim($input['location'] ?? '');
        $description = trim($input['description'] ?? '');
        $category = trim($input['category'] ?? 'monumento');
        $image = getStringOrNull($input['image'] ?? null);
        
        $sql = "INSERT INTO patrimonio (title, location, description, category, image) VALUES (?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("sssss", $title, $location, $description, $category, $image);
        
        if ($stmt->execute()) {
            echo json_encode(['id' => $conn->insert_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        // Handling paths like /patrimonio/1 
        $request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
        $parts = explode('/', trim($request_path, '/'));
        $id = isset($parts[count($parts) - 1]) && is_numeric($parts[count($parts) - 1]) 
              ? intval($parts[count($parts) - 1]) 
              : getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $title = trim($input['title'] ?? '');
        $location = trim($input['location'] ?? '');
        $description = trim($input['description'] ?? '');
        $category = trim($input['category'] ?? 'monumento');
        $image = getStringOrNull($input['image'] ?? null);
        
        $sql = "UPDATE patrimonio SET title = ?, location = ?, description = ?, category = ?, image = ? WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("sssssi", $title, $location, $description, $category, $image, $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        // Fallback: try URL path
        if (!$id) {
            $request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
            $parts = explode('/', trim($request_path, '/'));
            $id = isset($parts[count($parts) - 1]) && is_numeric($parts[count($parts) - 1]) 
                  ? intval($parts[count($parts) - 1]) 
                  : null;
        }
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $sql = "DELETE FROM patrimonio WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}


// Handle /galeria requests
function handleGaleria($conn, $method) {
    if ($method === 'GET') {
        $sql = "SELECT * FROM gallery_photos ORDER BY criado_em DESC";
        $result = $conn->query($sql);
        
        if (!$result) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $items = [];
        while ($row = $result->fetch_assoc()) {
            $items[] = $row;
        }
        echo json_encode($items);
    }
    else if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $filename = trim($input['filename'] ?? '');
        $caption = trim($input['caption'] ?? '');
        
        $sql = "INSERT INTO gallery_photos (filename, caption) VALUES (?, ?)";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("ss", $filename, $caption);
        
        if ($stmt->execute()) {
            echo json_encode(['id' => $conn->insert_id, 'success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true);
        
        $request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
        $parts = explode('/', trim($request_path, '/'));
        $id = isset($parts[count($parts) - 1]) && is_numeric($parts[count($parts) - 1]) 
              ? intval($parts[count($parts) - 1]) 
              : getIntOrNull($input['id'] ?? null);
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        $caption = trim($input['caption'] ?? '');
        
        $sql = "UPDATE gallery_photos SET caption = ? WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("si", $caption, $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
    else if ($method === 'DELETE') {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = getIntOrNull($input['id'] ?? null);
        
        // Fallback: try URL path
        if (!$id) {
            $request_path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
            $parts = explode('/', trim($request_path, '/'));
            $id = isset($parts[count($parts) - 1]) && is_numeric($parts[count($parts) - 1]) 
                  ? intval($parts[count($parts) - 1]) 
                  : null;
        }
        
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID necessário']);
            return;
        }
        
        // Find filename to delete the actual file
        $file_query = $conn->prepare("SELECT filename FROM gallery_photos WHERE id = ?");
        $file_query->bind_param("i", $id);
        $file_query->execute();
        $file_result = $file_query->get_result();
        
        if ($file_result && $file_result->num_rows > 0) {
            $row = $file_result->fetch_assoc();
            $filename = $row['filename'];
            
            // Delete file from filesystem
            $filepath = __DIR__ . '/foto/' . $filename;
            if (file_exists($filepath)) {
                unlink($filepath);
            }
        }
        $file_query->close();
        
        $sql = "DELETE FROM gallery_photos WHERE id = ?";
        $stmt = $conn->prepare($sql);
        
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
            return;
        }
        
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }
        $stmt->close();
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MOTOR v2 — Handlers para os novos endpoints
// ═══════════════════════════════════════════════════════════════════════════════

function v2_loadServices(mysqli $conn): void {
    require_once __DIR__ . '/api/services/Database.php';
    Database::setConnection($conn);
}

// ─── FAMÍLIAS ────────────────────────────────────────────────────────────────

function handleFamilias(mysqli $conn, string $method, ?array $input): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/FactService.php';
    $svc = new FactService($conn);

    try {
        if ($method === 'GET') {
            // GET /familias?pessoa_id=X  ou  GET /familias (todos)
            $pessoaId = isset($_GET['pessoa_id']) ? intval($_GET['pessoa_id']) : null;
            if ($pessoaId) {
                echo json_encode($svc->obterFamiliasPorPessoa($pessoaId));
            } else {
                $r = $conn->query('SELECT f.*,
                    p1.nome AS marido_nome, p1.apelido AS marido_apelido,
                    p2.nome AS esposa_nome,  p2.apelido AS esposa_apelido
                    FROM familias f
                    LEFT JOIN pessoas p1 ON p1.id = f.marido_id
                    LEFT JOIN pessoas p2 ON p2.id = f.esposa_id
                    ORDER BY f.id');
                $out = [];
                while ($row = $r->fetch_assoc()) $out[] = $row;
                echo json_encode($out);
            }
        } elseif ($method === 'POST') {
            $id = $svc->criarFamilia($input ?? []);
            echo json_encode(['id' => $id, 'success' => true]);
        } elseif ($method === 'PUT') {
            $id = intval($input['id'] ?? 0);
            if (!$id) { http_response_code(400); echo json_encode(['error' => 'ID necessário']); return; }
            $ok = $svc->atualizarFamilia($id, $input);
            echo json_encode(['success' => $ok]);
        } elseif ($method === 'DELETE') {
            $id = intval($input['id'] ?? 0);
            if (!$id) { http_response_code(400); echo json_encode(['error' => 'ID necessário']); return; }
            $ok = $svc->eliminarFamilia($id);
            echo json_encode(['success' => $ok]);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ─── FACTOS ──────────────────────────────────────────────────────────────────

function handleFactos(mysqli $conn, string $method, ?array $input): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/FactService.php';
    $svc = new FactService($conn);

    try {
        if ($method === 'GET') {
            $pessoaId  = isset($_GET['pessoa_id'])  ? intval($_GET['pessoa_id'])  : null;
            $familiaId = isset($_GET['familia_id']) ? intval($_GET['familia_id']) : null;
            if ($pessoaId) {
                $factos = $svc->obterFactosPorPessoa($pessoaId);
                // Enriquecer fontes
                foreach ($factos as &$f) {
                    $f['fontes'] = $svc->obterFontesPorFacto((int)$f['id']);
                }
                echo json_encode($factos);
            } elseif ($familiaId) {
                echo json_encode($svc->obterFactosPorFamilia($familiaId));
            } else {
                http_response_code(400);
                echo json_encode(['error' => 'Parâmetro pessoa_id ou familia_id necessário']);
            }
        } elseif ($method === 'POST') {
            $id = $svc->criarFacto($input ?? []);
            echo json_encode(['id' => $id, 'success' => true]);
        } elseif ($method === 'PUT') {
            $id = intval($input['id'] ?? 0);
            if (!$id) { http_response_code(400); echo json_encode(['error' => 'ID necessário']); return; }
            $ok = $svc->atualizarFacto($id, $input);
            echo json_encode(['success' => $ok]);
        } elseif ($method === 'DELETE') {
            $id = intval($input['id'] ?? 0);
            if (!$id) { http_response_code(400); echo json_encode(['error' => 'ID necessário']); return; }
            $ok = $svc->eliminarFacto($id);
            echo json_encode(['success' => $ok]);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ─── FONTES ──────────────────────────────────────────────────────────────────

function handleFontes(mysqli $conn, string $method, ?array $input): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/FactService.php';
    $svc = new FactService($conn);

    try {
        if ($method === 'GET') {
            $factoId = isset($_GET['facto_id']) ? intval($_GET['facto_id']) : null;
            if ($factoId) {
                echo json_encode($svc->obterFontesPorFacto($factoId));
            } else {
                echo json_encode($svc->obterTodasFontes());
            }
        } elseif ($method === 'POST') {
            // Ligar fonte a facto se facto_id fornecido
            if (isset($input['facto_id']) && isset($input['fonte_id'])) {
                $ok = $svc->ligarFonte(intval($input['facto_id']), intval($input['fonte_id']), $input['citacao'] ?? null);
                echo json_encode(['success' => $ok]);
            } else {
                $id = $svc->criarFonte($input ?? []);
                echo json_encode(['id' => $id, 'success' => true]);
            }
        } elseif ($method === 'PUT') {
            $id = intval($input['id'] ?? 0);
            if (!$id) { http_response_code(400); echo json_encode(['error' => 'ID necessário']); return; }
            $ok = $svc->atualizarFonte($id, $input);
            echo json_encode(['success' => $ok]);
        } elseif ($method === 'DELETE') {
            // Desligar fonte de facto
            if (isset($input['facto_id']) && isset($input['fonte_id'])) {
                $ok = $svc->desligarFonte(intval($input['facto_id']), intval($input['fonte_id']));
                echo json_encode(['success' => $ok]);
            } else {
                $id = intval($input['id'] ?? 0);
                if (!$id) { http_response_code(400); echo json_encode(['error' => 'ID necessário']); return; }
                $ok = $svc->eliminarFonte($id);
                echo json_encode(['success' => $ok]);
            }
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ─── REVISÕES ────────────────────────────────────────────────────────────────

function handleRevisoes(mysqli $conn, string $method, ?array $input): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/RevisionService.php';
    $svc = new RevisionService($conn);

    try {
        if ($method === 'GET') {
            $pessoaId = isset($_GET['pessoa_id']) ? intval($_GET['pessoa_id']) : null;
            $tipo     = $_GET['tipo'] ?? 'pessoa';
            $limite   = isset($_GET['limite']) ? intval($_GET['limite']) : 50;
            $offset   = isset($_GET['offset']) ? intval($_GET['offset']) : 0;

            if ($pessoaId) {
                $hist = $svc->obterHistorico($tipo, $pessoaId, $limite, $offset);
                echo json_encode($hist);
            } else {
                // Dashboard: revisões recentes de todas as entidades
                echo json_encode($svc->obterRevisoeRecentes($limite));
            }
        } elseif ($method === 'POST') {
            // Ação: reverter ou obter diff
            $acao = $input['acao'] ?? '';
            $revisaoId = intval($input['revisao_id'] ?? 0);
            if (!$revisaoId) { http_response_code(400); echo json_encode(['error' => 'revisao_id necessário']); return; }

            if ($acao === 'reverter') {
                $ok = $svc->reverter($revisaoId);
                echo json_encode(['success' => $ok]);
            } elseif ($acao === 'diff') {
                $diff = $svc->obterDiff($revisaoId);
                echo json_encode($diff);
            } else {
                http_response_code(400);
                echo json_encode(['error' => 'Ação inválida. Use: reverter | diff']);
            }
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ─── SUGESTÕES ───────────────────────────────────────────────────────────────

function handleSugestoes(mysqli $conn, string $method, ?array $input): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/SuggestionEngine.php';
    $engine = new SuggestionEngine($conn);

    try {
        if ($method === 'GET') {
            // GET /sugestoes?tipo=duplicado&status=pendente&limite=50
            $tipo   = $_GET['tipo']   ?? null;
            $status = $_GET['status'] ?? 'pendente';
            $limite = isset($_GET['limite']) ? intval($_GET['limite']) : 50;
            echo json_encode($engine->obterSugestoes($tipo, $status, $limite));

        } elseif ($method === 'POST') {
            $acao = $input['acao'] ?? '';

            if ($acao === 'scan') {
                // Correr scan de duplicados + family links
                $limpar = $input['limpar'] ?? true;
                $r1 = $engine->executarScanDuplicados((bool)$limpar);
                $r2 = $engine->executarScanFamiliaLinks();
                echo json_encode(['duplicados' => $r1, 'familia_links' => $r2, 'success' => true]);

            } elseif ($acao === 'processar') {
                // Aceitar / rejeitar / ignorar uma sugestão
                $id    = intval($input['sugestao_id'] ?? 0);
                $opcao = $input['opcao'] ?? ''; // aceite | rejeitado | ignorado
                if (!$id || !$opcao) { http_response_code(400); echo json_encode(['error' => 'sugestao_id e opcao necessários']); return; }
                $ok = $engine->processarSugestao($id, $opcao);
                echo json_encode(['success' => $ok]);

            } elseif ($acao === 'score') {
                // Calcular score entre duas pessoas específicas
                $aId = intval($input['pessoa_a_id'] ?? 0);
                $bId = intval($input['pessoa_b_id'] ?? 0);
                if (!$aId || !$bId) { http_response_code(400); echo json_encode(['error' => 'pessoa_a_id e pessoa_b_id necessários']); return; }
                // Obter dados das pessoas
                $stmt = $conn->prepare('SELECT id,nome,apelido,genero,data_nascimento,local_nascimento,pai_id,mae_id FROM pessoas WHERE id IN (?,?)');
                $stmt->bind_param('ii', $aId, $bId);
                $stmt->execute();
                $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
                $stmt->close();
                if (count($rows) < 2) { http_response_code(404); echo json_encode(['error' => 'Pessoa não encontrada']); return; }
                $a = $rows[0]['id'] == $aId ? $rows[0] : $rows[1];
                $b = $rows[0]['id'] == $bId ? $rows[0] : $rows[1];
                echo json_encode($engine->calcularScoreDuplicado($a, $b));

            } else {
                http_response_code(400);
                echo json_encode(['error' => 'Ação inválida. Use: scan | processar | score']);
            }
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ─── MERGE DE PESSOAS ────────────────────────────────────────────────────────

function handleMergePessoas(mysqli $conn, ?array $input): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/MergeService.php';
    $svc = new MergeService($conn);

    try {
        $manterId   = intval($input['manter_id'] ?? 0);
        $eliminarId = intval($input['eliminar_id'] ?? 0);
        $preferidos = $input['campos_preferidos'] ?? [];
        $deepCascade = !empty($input['deep_cascade']);

        if (!$manterId || !$eliminarId) {
            http_response_code(400);
            echo json_encode(['error' => 'manter_id e eliminar_id são obrigatórios']);
            return;
        }

        $resultado = $svc->merge($manterId, $eliminarId, $preferidos, $deepCascade);
        echo json_encode($resultado);

    } catch (InvalidArgumentException $e) {
        http_response_code(400);
        echo json_encode(['error' => $e->getMessage()]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ─── GEDCOM EXPORT ───────────────────────────────────────────────────────────

function handleGedcom(mysqli $conn): void {
    v2_loadServices($conn);
    require_once __DIR__ . '/api/services/GedcomExporter.php';
    $exporter = new GedcomExporter($conn);

    try {
        $gedcom   = $exporter->exportar();
        $filename = 'perelhal_' . date('Ymd_His') . '.ged';

        // Remover o header JSON já enviado e enviar como ficheiro download
        // (nota: o header Content-Type: application/json foi enviado no topo do api.php,
        //  mas browsers interpretam o Content-Disposition corretamente na mesma)
        header('Content-Type: text/plain; charset=UTF-8');
        header("Content-Disposition: attachment; filename=\"{$filename}\"");
        header('Content-Length: ' . strlen($gedcom));
        // Limpar output buffer se existir
        if (ob_get_level()) ob_end_clean();
        echo $gedcom;

    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// IMPORTAÇÃO DE BATISMOS (AUTOMATIZADO)
// ═══════════════════════════════════════════════════════════════════════════

function handleImportBatismos(mysqli $conn, string $method, ?array $input): void {
    if ($method !== 'POST') {
        http_response_code(405);
        echo json_encode(['error' => 'Método não permitido']);
        return;
    }
    
    $rows = $input['rows'] ?? [];
    if (empty($rows)) {
        http_response_code(400);
        echo json_encode(['error' => 'Nenhuma linha recebida para importação.']);
        return;
    }

    require_once __DIR__ . '/api/services/ImportService.php';
    $importService = new ImportService($conn);
    
    try {
        $resultados = $importService->importarLote($rows);
        echo json_encode(['success' => true, 'resultados' => $resultados]);
    } catch (\Throwable $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage(), 'line' => $e->getLine(), 'file' => basename($e->getFile())]);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// IMPORTAÇÃO EXCEL — Sistema de importação com revisão manual
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Helper: Separar nome completo em nome + apelido.
 * Regra: se a penúltima palavra for preposição (da, de, dos, das, do),
 * o apelido inclui preposição + última palavra.
 * Ex: "João Manuel da Silva" → nome="João Manuel", apelido="da Silva"
 * Ex: "Maria Santos" → nome="Maria", apelido="Santos"
 */
function splitNomeApelido(string $nomeCompleto): array {
    $nomeCompleto = trim($nomeCompleto);
    if (empty($nomeCompleto)) return ['nome' => '', 'apelido' => ''];
    
    $parts = preg_split('/\s+/', $nomeCompleto);
    if (count($parts) <= 1) return ['nome' => $nomeCompleto, 'apelido' => ''];
    
    $preposicoes = ['da', 'de', 'do', 'dos', 'das', 'e'];
    $numParts = count($parts);
    
    // Verificar se penúltima palavra é preposição
    if ($numParts >= 3 && in_array(mb_strtolower($parts[$numParts - 2]), $preposicoes)) {
        $apelido = $parts[$numParts - 2] . ' ' . $parts[$numParts - 1];
        $nome = implode(' ', array_slice($parts, 0, $numParts - 2));
    } else {
        $apelido = $parts[$numParts - 1];
        $nome = implode(' ', array_slice($parts, 0, $numParts - 1));
    }
    
    return ['nome' => $nome, 'apelido' => $apelido];
}

/**
 * Helper: Buscar matches na BD para um nome.
 * Usa fonética portuguesa + Levenshtein + bonus local.
 */
function findNameMatches(mysqli $conn, string $nomeCompleto, string $genero, ?string $local = null): array {
    if (empty($nomeCompleto)) return [];
    
    $parsed = splitNomeApelido($nomeCompleto);
    $searchNome = $parsed['nome'];
    $searchApelido = $parsed['apelido'];
    
    // Require SuggestionEngine for phonetic functions
    require_once __DIR__ . '/api/services/SuggestionEngine.php';
    
    // Buscar candidatos na BD com critérios largos
    $searchTerm = '%' . mb_substr($searchNome, 0, 3, 'UTF-8') . '%';
    $searchApTerm = '%' . $searchApelido . '%';
    
    $sql = "SELECT id, nome, apelido, genero, data_nascimento, local_nascimento, 
                   pai_id, mae_id, conjuge_id
            FROM pessoas 
            WHERE (nome LIKE ? OR apelido LIKE ? OR CONCAT(nome, ' ', COALESCE(apelido,'')) LIKE ?)
            ORDER BY nome LIMIT 50";
    
    $fullSearch = '%' . $nomeCompleto . '%';
    $stmt = $conn->prepare($sql);
    if (!$stmt) return [];
    
    $stmt->bind_param("sss", $searchTerm, $searchApTerm, $fullSearch);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $matches = [];
    while ($row = $result->fetch_assoc()) {
        // Calcular score composto
        $nomeComplBD = trim(($row['nome'] ?? '') . ' ' . ($row['apelido'] ?? ''));
        
        // Score fonético
        $scoreFon = SuggestionEngine::similaridadeFonetica($nomeCompleto, $nomeComplBD);
        
        // Score Levenshtein
        $n1 = mb_strtolower(SuggestionEngine::foneticaPortuguesa($nomeCompleto) ? $nomeCompleto : $nomeCompleto);
        $n2 = mb_strtolower($nomeComplBD);
        $n1norm = mb_strtolower(trim($nomeCompleto));
        $n2norm = mb_strtolower(trim($nomeComplBD));
        $scoreLev = empty($n1norm) || empty($n2norm) ? 0 : max(0, 1.0 - levenshtein($n1norm, $n2norm) / max(mb_strlen($n1norm), mb_strlen($n2norm)));
        
        // Score composto
        $score = max($scoreFon, $scoreLev) * 0.7;
        
        // Bonus apelido exact match
        if (!empty($searchApelido) && !empty($row['apelido'])) {
            $apNorm1 = mb_strtolower(trim($searchApelido));
            $apNorm2 = mb_strtolower(trim($row['apelido']));
            if ($apNorm1 === $apNorm2) $score += 0.15;
            else $score += 0.08 * max(0, 1.0 - levenshtein($apNorm1, $apNorm2) / max(mb_strlen($apNorm1), mb_strlen($apNorm2)));
        }
        
        // Bonus género
        if (!empty($genero) && !empty($row['genero']) && $genero === $row['genero']) {
            $score += 0.05;
        } else if (!empty($genero) && !empty($row['genero']) && $genero !== $row['genero']) {
            $score *= 0.3; // Penalização forte por género diferente
        }
        
        // Bonus local
        if (!empty($local) && !empty($row['local_nascimento'])) {
            $locNorm1 = mb_strtolower(trim($local));
            $locNorm2 = mb_strtolower(trim($row['local_nascimento']));
            if ($locNorm1 === $locNorm2) $score += 0.10;
            else if (mb_strpos($locNorm2, $locNorm1) !== false || mb_strpos($locNorm1, $locNorm2) !== false) $score += 0.05;
        }
        
        $score = round(min(1.0, $score), 4);
        
        if ($score >= 0.35) {
            $matches[] = [
                'id' => intval($row['id']),
                'nome' => $row['nome'],
                'apelido' => $row['apelido'] ?? '',
                'genero' => $row['genero'] ?? '',
                'data_nascimento' => $row['data_nascimento'] ?? '',
                'local_nascimento' => $row['local_nascimento'] ?? '',
                'pai_id' => $row['pai_id'] ? intval($row['pai_id']) : null,
                'mae_id' => $row['mae_id'] ? intval($row['mae_id']) : null,
                'conjuge_id' => $row['conjuge_id'] ? intval($row['conjuge_id']) : null,
                'score' => $score
            ];
        }
    }
    $stmt->close();
    
    // Ordenar por score descendente e limitar a top 5
    usort($matches, fn($a, $b) => $b['score'] <=> $a['score']);
    return array_slice($matches, 0, 5);
}

/**
 * POST /import-casamentos — Recebe dados parsed do Excel, cria batch e encontra matches.
 */
function handleImportCasamentos(mysqli $conn, string $method, ?array $input): void {
    if ($method !== 'POST') {
        http_response_code(405);
        echo json_encode(['error' => 'Método não permitido']);
        return;
    }
    
    $rows = $input['rows'] ?? [];
    $filename = $input['filename'] ?? 'import.xlsx';
    
    if (empty($rows)) {
        http_response_code(400);
        echo json_encode(['error' => 'Nenhuma linha de dados recebida']);
        return;
    }
    
    // Auto-create tables if missing
    $conn->query("CREATE TABLE IF NOT EXISTS import_batches (
        id INT PRIMARY KEY AUTO_INCREMENT,
        filename VARCHAR(255) NOT NULL,
        tipo ENUM('casamentos','batismos','obitos') DEFAULT 'casamentos',
        total_rows INT DEFAULT 0,
        processed_rows INT DEFAULT 0,
        created_ids JSON,
        status ENUM('pendente','em_revisao','concluido','revertido') DEFAULT 'pendente',
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    
    $conn->query("CREATE TABLE IF NOT EXISTS import_pendentes (
        id INT PRIMARY KEY AUTO_INCREMENT,
        batch_id INT NOT NULL,
        row_index INT NOT NULL,
        row_data JSON NOT NULL,
        pessoas_json JSON NOT NULL,
        status ENUM('pendente','aprovado','ignorado') DEFAULT 'pendente',
        resultado_json JSON,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        processado_em TIMESTAMP NULL,
        INDEX idx_batch_status (batch_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    
    // 1. Criar o batch
    $totalRows = count($rows);
    $stmt = $conn->prepare("INSERT INTO import_batches (filename, tipo, total_rows, status) VALUES (?, 'casamentos', ?, 'em_revisao')");
    $stmt->bind_param("si", $filename, $totalRows);
    $stmt->execute();
    $batchId = $conn->insert_id;
    $stmt->close();
    
    // Definir as colunas esperadas (mapeamento flexível)
    $colMap = [
        'ano' => ['ano', 'year', 'Ano'],
        'dia' => ['dia', 'day', 'Dia'],
        'mes' => ['mes', 'mês', 'month', 'Mês', 'Mes'],
        'nome_noivo' => ['nome do noivo', 'noivo', 'nome_noivo', 'Noivo', 'Nome do Noivo', 'Nome Noivo'],
        'lugar_noivo' => ['lugar do noivo', 'freguesia do noivo', 'lugar/freguesia do noivo', 'lugar_noivo', 'Lugar Noivo', 'Lugar do Noivo', 'Lugar/Freguesia do Noivo'],
        'nome_noiva' => ['nome da noiva', 'noiva', 'nome_noiva', 'Noiva', 'Nome da Noiva', 'Nome Noiva'],
        'lugar_noiva' => ['lugar da noiva', 'freguesia da noiva', 'lugar/freguesia da noiva', 'lugar_noiva', 'Lugar Noiva', 'Lugar da Noiva', 'Lugar/Freguesia da Noiva'],
        'pai_noivo' => ['nome do pai do noivo', 'pai do noivo', 'pai_noivo', 'Pai do Noivo', 'Nome do Pai do Noivo', 'Pai Noivo'],
        'lugar_pai_noivo' => ['lugar do pai do noivo', 'lugar_pai_noivo', 'Lugar do Pai do Noivo', 'Lugar Pai Noivo'],
        'mae_noivo' => ['nome da mãe do noivo', 'mãe do noivo', 'mae_noivo', 'Mãe do Noivo', 'Nome da Mãe do Noivo', 'Mae Noivo', 'Mãe Noivo'],
        'lugar_mae_noivo' => ['lugar da mãe do noivo', 'lugar/freguesia da mãe do noivo', 'lugar_mae_noivo', 'Lugar da Mãe do Noivo', 'Lugar Mae Noivo', 'Lugar/Freguesia da Mãe do Noivo'],
        'pai_noiva' => ['nome do pai da noiva', 'pai da noiva', 'pai_noiva', 'Pai da Noiva', 'Nome do Pai da Noiva', 'Pai Noiva'],
        'lugar_pai_noiva' => ['lugar do pai da noiva', 'lugar/freguesia do pai da noiva', 'lugar_pai_noiva', 'Lugar do Pai da Noiva', 'Lugar Pai Noiva'],
        'mae_noiva' => ['nome da mãe da noiva', 'mãe da noiva', 'mae_noiva', 'Mãe da Noiva', 'Nome da Mãe da Noiva', 'Mae Noiva', 'Mãe Noiva'],
        'lugar_mae_noiva' => ['lugar da mãe da noiva', 'lugar/freguesia da mãe da noiva', 'lugar_mae_noiva', 'Lugar da Mãe da Noiva', 'Lugar Mae Noiva', 'Lugar/Freguesia da Mãe da Noiva']
    ];
    
    // Mapear colunas do Excel para os campos internos
    $resolvedMap = [];
    if (!empty($rows[0])) {
        $excelCols = array_keys($rows[0]);
        foreach ($colMap as $internalKey => $possibleNames) {
            foreach ($possibleNames as $pn) {
                foreach ($excelCols as $ec) {
                    if (mb_strtolower(trim($ec)) === mb_strtolower(trim($pn))) {
                        $resolvedMap[$internalKey] = $ec;
                        break 2;
                    }
                }
            }
        }
    }
    
    // Helper to get a value from a row using the resolved column map
    $getVal = function(array $row, string $key) use ($resolvedMap): string {
        if (!isset($resolvedMap[$key])) return '';
        $colName = $resolvedMap[$key];
        $val = $row[$colName] ?? '';
        return is_string($val) ? trim($val) : (string)$val;
    };
    
    // Mês textual → número
    $mesMap = [
        'janeiro'=>1,'fevereiro'=>2,'março'=>3,'marco'=>3,'abril'=>4,'maio'=>5,'junho'=>6,
        'julho'=>7,'agosto'=>8,'setembro'=>9,'outubro'=>10,'novembro'=>11,'dezembro'=>12,
        'jan'=>1,'fev'=>2,'mar'=>3,'abr'=>4,'mai'=>5,'jun'=>6,
        'jul'=>7,'ago'=>8,'set'=>9,'out'=>10,'nov'=>11,'dez'=>12
    ];
    
    // 2. Processar cada linha
    $pendentesCount = 0;
    
    foreach ($rows as $idx => $row) {
        // Extrair dados da data
        $ano = $getVal($row, 'ano');
        $dia = $getVal($row, 'dia');
        $mesRaw = $getVal($row, 'mes');
        
        // Converter mês
        $mesNum = null;
        if (is_numeric($mesRaw)) {
            $mesNum = intval($mesRaw);
        } else {
            $mesLower = mb_strtolower(trim($mesRaw));
            $mesNum = $mesMap[$mesLower] ?? null;
        }
        
        // Construir data de casamento
        $dataCasamento = null;
        if ($ano && $mesNum) {
            $diaNum = $dia ? intval($dia) : 1;
            $dataCasamento = sprintf('%04d-%02d-%02d', intval($ano), $mesNum, $diaNum);
        } else if ($ano) {
            $dataCasamento = sprintf('%04d-01-01', intval($ano));
        }
        
        // Extrair as 6 pessoas
        $pessoasDefs = [
            ['role' => 'noivo',      'nomeKey' => 'nome_noivo',  'localKey' => 'lugar_noivo',      'genero' => 'M'],
            ['role' => 'noiva',      'nomeKey' => 'nome_noiva',  'localKey' => 'lugar_noiva',      'genero' => 'F'],
            ['role' => 'pai_noivo',  'nomeKey' => 'pai_noivo',   'localKey' => 'lugar_pai_noivo',  'genero' => 'M'],
            ['role' => 'mae_noivo',  'nomeKey' => 'mae_noivo',   'localKey' => 'lugar_mae_noivo',  'genero' => 'F'],
            ['role' => 'pai_noiva',  'nomeKey' => 'pai_noiva',   'localKey' => 'lugar_pai_noiva',  'genero' => 'M'],
            ['role' => 'mae_noiva',  'nomeKey' => 'mae_noiva',   'localKey' => 'lugar_mae_noiva',  'genero' => 'F'],
        ];
        
        $pessoasArr = [];
        foreach ($pessoasDefs as $def) {
            $nomeExcel = $getVal($row, $def['nomeKey']);
            $localExcel = $getVal($row, $def['localKey']);
            
            if (empty($nomeExcel)) {
                $pessoasArr[] = [
                    'role' => $def['role'],
                    'nome_excel' => '',
                    'nome' => '',
                    'apelido' => '',
                    'genero' => $def['genero'],
                    'local' => $localExcel,
                    'matches' => [],
                    'decisao' => 'vazio',
                    'created_id' => null
                ];
                continue;
            }
            
            $parsed = splitNomeApelido($nomeExcel);
            $matches = findNameMatches($conn, $nomeExcel, $def['genero'], $localExcel);
            
            $pessoasArr[] = [
                'role' => $def['role'],
                'nome_excel' => $nomeExcel,
                'nome' => $parsed['nome'],
                'apelido' => $parsed['apelido'],
                'genero' => $def['genero'],
                'local' => $localExcel,
                'matches' => $matches,
                'decisao' => null,
                'created_id' => null
            ];
        }
        
        // Guardar na BD como pendente
        $rowDataJson = json_encode($row, JSON_UNESCAPED_UNICODE);
        $pessoasJson = json_encode($pessoasArr, JSON_UNESCAPED_UNICODE);
        
        // Incluir data de casamento nos row_data para uso posterior
        $rowWithDate = $row;
        $rowWithDate['_data_casamento'] = $dataCasamento;
        $rowDataJson = json_encode($rowWithDate, JSON_UNESCAPED_UNICODE);
        
        $stmtP = $conn->prepare("INSERT INTO import_pendentes (batch_id, row_index, row_data, pessoas_json) VALUES (?, ?, ?, ?)");
        $stmtP->bind_param("iiss", $batchId, $idx, $rowDataJson, $pessoasJson);
        $stmtP->execute();
        $stmtP->close();
        
        $pendentesCount++;
    }
    
    echo json_encode([
        'success' => true,
        'batch_id' => $batchId,
        'total_rows' => $totalRows,
        'pendentes' => $pendentesCount,
        'column_mapping' => $resolvedMap,
        'message' => "Batch #{$batchId} criado com {$pendentesCount} registos para revisão."
    ]);
}

/**
 * GET /import-pendentes — Lista pendentes de revisão.
 */
function handleImportPendentes(mysqli $conn, string $method, ?array $input): void {
    if ($method !== 'GET') {
        http_response_code(405);
        echo json_encode(['error' => 'Método não permitido']);
        return;
    }
    
    $batchId = isset($_GET['batch_id']) ? intval($_GET['batch_id']) : null;
    $status = $_GET['status'] ?? 'pendente';
    
    $sql = "SELECT ip.*, ib.filename, ib.total_rows, ib.processed_rows, ib.status as batch_status
            FROM import_pendentes ip
            JOIN import_batches ib ON ip.batch_id = ib.id
            WHERE ip.status = ?";
    $params = [$status];
    $types = 's';
    
    if ($batchId) {
        $sql .= " AND ip.batch_id = ?";
        $params[] = $batchId;
        $types .= 'i';
    }
    
    $sql .= " ORDER BY ip.batch_id DESC, ip.row_index ASC";
    
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(['error' => $conn->error]);
        return;
    }
    
    $stmt->bind_param($types, ...$params);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $pendentes = [];
    while ($row = $result->fetch_assoc()) {
        // Decode JSON fields
        $row['row_data'] = json_decode($row['row_data'], true);
        $row['pessoas_json'] = json_decode($row['pessoas_json'], true);
        if ($row['resultado_json']) {
            $row['resultado_json'] = json_decode($row['resultado_json'], true);
        }
        $pendentes[] = $row;
    }
    $stmt->close();
    
    echo json_encode($pendentes);
}

/**
 * POST /import-decisao — Processar decisão do user para um pendente.
 * Input: { pendente_id: int, decisoes: [ { role: 'noivo', decisao: 'novo' | existingId }, ... ] }
 */
function handleImportDecisao(mysqli $conn, ?array $input): void {
    $pendenteId = intval($input['pendente_id'] ?? 0);
    $decisoes = $input['decisoes'] ?? [];
    
    if (!$pendenteId || empty($decisoes)) {
        http_response_code(400);
        echo json_encode(['error' => 'pendente_id e decisoes são obrigatórios']);
        return;
    }
    
    // Buscar o pendente
    $stmt = $conn->prepare("SELECT * FROM import_pendentes WHERE id = ? AND status = 'pendente'");
    $stmt->bind_param("i", $pendenteId);
    $stmt->execute();
    $result = $stmt->get_result();
    $pendente = $result->fetch_assoc();
    $stmt->close();
    
    if (!$pendente) {
        http_response_code(404);
        echo json_encode(['error' => 'Pendente não encontrado ou já processado']);
        return;
    }
    
    $batchId = intval($pendente['batch_id']);
    $pessoas = json_decode($pendente['pessoas_json'], true);
    $rowData = json_decode($pendente['row_data'], true);
    $dataCasamento = $rowData['_data_casamento'] ?? null;
    
    // Aplicar decisões
    foreach ($decisoes as $dec) {
        $role = $dec['role'] ?? '';
        $decisao = $dec['decisao'] ?? null;
        foreach ($pessoas as &$p) {
            if ($p['role'] === $role) {
                $p['decisao'] = $decisao;
            }
        }
        unset($p);
    }
    
    // Carregar RevisionService
    require_once __DIR__ . '/api/services/RevisionService.php';
    $revService = new RevisionService($conn);
    
    // Processar: criar/linkar cada pessoa
    $createdIds = [];
    $linkedIds = [];
    $motivo = "Importação Excel - Batch #{$batchId}";
    
    // Ordem de processamento: pais primeiro, depois noivos
    $ordemProcessamento = ['pai_noivo', 'mae_noivo', 'pai_noiva', 'mae_noiva', 'noivo', 'noiva'];
    
    foreach ($ordemProcessamento as $role) {
        $pessoa = null;
        foreach ($pessoas as &$p) {
            if ($p['role'] === $role) {
                $pessoa = &$p;
                break;
            }
        }
        unset($p);
        
        if (!$pessoa || $pessoa['decisao'] === 'vazio' || $pessoa['decisao'] === 'ignorar' || empty($pessoa['nome_excel'])) {
            continue;
        }
        
        if ($pessoa['decisao'] === 'novo') {
            // Criar nova pessoa
            $nome = $pessoa['nome'] ?: $pessoa['nome_excel'];
            $apelido = $pessoa['apelido'] ?: null;
            $genero = $pessoa['genero'];
            $local = $pessoa['local'] ?: null;
            
            $sqlInsert = "INSERT INTO pessoas (nome, apelido, genero, local_nascimento) VALUES (?, ?, ?, ?)";
            $stmtIns = $conn->prepare($sqlInsert);
            $stmtIns->bind_param("ssss", $nome, $apelido, $genero, $local);
            $stmtIns->execute();
            $newId = $conn->insert_id;
            $stmtIns->close();
            
            $pessoa['created_id'] = $newId;
            $createdIds[] = $newId;
            
            // Registar criação no sistema de revisões
            $revService->registarCriacao('pessoa', $newId, $motivo);
            
        } else if (is_numeric($pessoa['decisao'])) {
            // Linkar a pessoa existente
            $pessoa['created_id'] = intval($pessoa['decisao']);
            $linkedIds[] = intval($pessoa['decisao']);
            
            // Atualizar local_nascimento se estava vazio e o Excel tem valor
            if (!empty($pessoa['local'])) {
                $existingLocal = null;
                $chkStmt = $conn->prepare("SELECT local_nascimento FROM pessoas WHERE id = ?");
                $chkId = intval($pessoa['decisao']);
                $chkStmt->bind_param("i", $chkId);
                $chkStmt->execute();
                $chkResult = $chkStmt->get_result();
                $chkRow = $chkResult->fetch_assoc();
                $chkStmt->close();
                
                if ($chkRow && empty($chkRow['local_nascimento'])) {
                    $updStmt = $conn->prepare("UPDATE pessoas SET local_nascimento = ? WHERE id = ? AND (local_nascimento IS NULL OR local_nascimento = '')");
                    $localVal = $pessoa['local'];
                    $updStmt->bind_param("si", $localVal, $chkId);
                    $updStmt->execute();
                    $updStmt->close();
                }
            }
        }
    }
    
    // Agora criar as relações
    $getIdForRole = function(string $role) use ($pessoas): ?int {
        foreach ($pessoas as $p) {
            if ($p['role'] === $role && $p['created_id']) {
                return intval($p['created_id']);
            }
        }
        return null;
    };
    
    $noivoId = $getIdForRole('noivo');
    $noivaId = $getIdForRole('noiva');
    $paiNoivoId = $getIdForRole('pai_noivo');
    $maeNoivoId = $getIdForRole('mae_noivo');
    $paiNoivaId = $getIdForRole('pai_noiva');
    $maeNoivaId = $getIdForRole('mae_noiva');
    
    // 1. Noivo: definir pai e mãe
    if ($noivoId) {
        $updates = [];
        $params = [];
        $types = '';
        
        if ($paiNoivoId) {
            $updates[] = "pai_id = COALESCE(NULLIF(pai_id, 0), ?)";
            $params[] = $paiNoivoId;
            $types .= 'i';
        }
        if ($maeNoivoId) {
            $updates[] = "mae_id = COALESCE(NULLIF(mae_id, 0), ?)";
            $params[] = $maeNoivoId;
            $types .= 'i';
        }
        if ($dataCasamento) {
            $updates[] = "data_casamento = COALESCE(data_casamento, ?)";
            $params[] = $dataCasamento;
            $types .= 's';
        }
        if ($noivaId) {
            $updates[] = "conjuge_id = COALESCE(NULLIF(conjuge_id, 0), ?)";
            $params[] = $noivaId;
            $types .= 'i';
        }
        
        if (!empty($updates)) {
            $sql = "UPDATE pessoas SET " . implode(', ', $updates) . " WHERE id = ?";
            $params[] = $noivoId;
            $types .= 'i';
            $stmtUpd = $conn->prepare($sql);
            if ($stmtUpd) {
                $stmtUpd->bind_param($types, ...$params);
                $stmtUpd->execute();
                $stmtUpd->close();
            }
        }
    }
    
    // 2. Noiva: definir pai e mãe
    if ($noivaId) {
        $updates = [];
        $params = [];
        $types = '';
        
        if ($paiNoivaId) {
            $updates[] = "pai_id = COALESCE(NULLIF(pai_id, 0), ?)";
            $params[] = $paiNoivaId;
            $types .= 'i';
        }
        if ($maeNoivaId) {
            $updates[] = "mae_id = COALESCE(NULLIF(mae_id, 0), ?)";
            $params[] = $maeNoivaId;
            $types .= 'i';
        }
        if ($dataCasamento) {
            $updates[] = "data_casamento = COALESCE(data_casamento, ?)";
            $params[] = $dataCasamento;
            $types .= 's';
        }
        if ($noivoId) {
            $updates[] = "conjuge_id = COALESCE(NULLIF(conjuge_id, 0), ?)";
            $params[] = $noivoId;
            $types .= 'i';
        }
        
        if (!empty($updates)) {
            $sql = "UPDATE pessoas SET " . implode(', ', $updates) . " WHERE id = ?";
            $params[] = $noivaId;
            $types .= 'i';
            $stmtUpd = $conn->prepare($sql);
            if ($stmtUpd) {
                $stmtUpd->bind_param($types, ...$params);
                $stmtUpd->execute();
                $stmtUpd->close();
            }
        }
    }
    
    // 3. Pais do noivo como casal
    if ($paiNoivoId && $maeNoivoId) {
        createBidirectionalRelationship($conn, $paiNoivoId, $maeNoivoId, 'casado');
        // Link conjuge_id
        $conn->query("UPDATE pessoas SET conjuge_id = {$maeNoivoId} WHERE id = {$paiNoivoId} AND (conjuge_id IS NULL OR conjuge_id = 0)");
        $conn->query("UPDATE pessoas SET conjuge_id = {$paiNoivoId} WHERE id = {$maeNoivoId} AND (conjuge_id IS NULL OR conjuge_id = 0)");
    }
    
    // 4. Pais da noiva como casal
    if ($paiNoivaId && $maeNoivaId) {
        createBidirectionalRelationship($conn, $paiNoivaId, $maeNoivaId, 'casado');
        $conn->query("UPDATE pessoas SET conjuge_id = {$maeNoivaId} WHERE id = {$paiNoivaId} AND (conjuge_id IS NULL OR conjuge_id = 0)");
        $conn->query("UPDATE pessoas SET conjuge_id = {$paiNoivaId} WHERE id = {$maeNoivaId} AND (conjuge_id IS NULL OR conjuge_id = 0)");
    }
    
    // 5. Noivo ↔ Noiva como cônjuges
    if ($noivoId && $noivaId) {
        createBidirectionalRelationship($conn, $noivoId, $noivaId, 'casado');
    }
    
    // 6. Relações pai-filho
    if ($noivoId && $paiNoivoId) createBidirectionalRelationship($conn, $paiNoivoId, $noivoId, 'pai-filho');
    if ($noivoId && $maeNoivoId) createBidirectionalRelationship($conn, $maeNoivoId, $noivoId, 'mãe-filha');
    if ($noivaId && $paiNoivaId) createBidirectionalRelationship($conn, $paiNoivaId, $noivaId, 'pai-filho');
    if ($noivaId && $maeNoivaId) createBidirectionalRelationship($conn, $maeNoivaId, $noivaId, 'mãe-filha');
    
    // Atualizar o pendente como aprovado
    $pessoasJsonUpdated = json_encode($pessoas, JSON_UNESCAPED_UNICODE);
    $resultadoJson = json_encode([
        'created_ids' => $createdIds,
        'linked_ids' => $linkedIds,
        'noivo_id' => $noivoId,
        'noiva_id' => $noivaId,
        'data_casamento' => $dataCasamento
    ], JSON_UNESCAPED_UNICODE);
    
    $stmtUpd = $conn->prepare("UPDATE import_pendentes SET status = 'aprovado', pessoas_json = ?, resultado_json = ?, processado_em = NOW() WHERE id = ?");
    $stmtUpd->bind_param("ssi", $pessoasJsonUpdated, $resultadoJson, $pendenteId);
    $stmtUpd->execute();
    $stmtUpd->close();
    
    // Atualizar batch
    $conn->query("UPDATE import_batches SET processed_rows = processed_rows + 1, 
                  created_ids = JSON_ARRAY_APPEND(COALESCE(created_ids, JSON_ARRAY()), '$', " . implode("), JSON_ARRAY_APPEND(COALESCE(created_ids, JSON_ARRAY()), '$', ", array_map('intval', $createdIds)) . ")
                  WHERE id = {$batchId}");
    // Simplified: just store created_ids in batch
    $allCreated = json_encode($createdIds);
    $conn->query("UPDATE import_batches SET processed_rows = (
        SELECT COUNT(*) FROM import_pendentes WHERE batch_id = {$batchId} AND status != 'pendente'
    ) WHERE id = {$batchId}");
    
    // Check if batch is complete
    $chk = $conn->query("SELECT COUNT(*) as c FROM import_pendentes WHERE batch_id = {$batchId} AND status = 'pendente'");
    $remaining = $chk->fetch_assoc()['c'] ?? 0;
    if ($remaining == 0) {
        $conn->query("UPDATE import_batches SET status = 'concluido' WHERE id = {$batchId}");
    }
    
    echo json_encode([
        'success' => true,
        'created_ids' => $createdIds,
        'linked_ids' => $linkedIds,
        'remaining' => intval($remaining),
        'message' => count($createdIds) . ' pessoas criadas, ' . count($linkedIds) . ' ligadas a existentes.'
    ]);
}

/**
 * GET /import-batches — Lista batches de importação.
 */
function handleImportBatches(mysqli $conn, string $method): void {
    if ($method !== 'GET') {
        http_response_code(405);
        echo json_encode(['error' => 'Método não permitido']);
        return;
    }
    
    // Auto-create table if missing
    $conn->query("CREATE TABLE IF NOT EXISTS import_batches (
        id INT PRIMARY KEY AUTO_INCREMENT,
        filename VARCHAR(255) NOT NULL,
        tipo ENUM('casamentos','batismos','obitos') DEFAULT 'casamentos',
        total_rows INT DEFAULT 0,
        processed_rows INT DEFAULT 0,
        created_ids JSON,
        status ENUM('pendente','em_revisao','concluido','revertido') DEFAULT 'pendente',
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    
    $result = $conn->query(
        "SELECT ib.*, 
                (SELECT COUNT(*) FROM import_pendentes WHERE batch_id = ib.id AND status = 'pendente') as pendentes_count,
                (SELECT COUNT(*) FROM import_pendentes WHERE batch_id = ib.id AND status = 'aprovado') as aprovados_count
         FROM import_batches ib 
         ORDER BY ib.criado_em DESC 
         LIMIT 50"
    );
    
    if (!$result) {
        echo json_encode([]);
        return;
    }
    
    $batches = [];
    while ($row = $result->fetch_assoc()) {
        $batches[] = $row;
    }
    
    echo json_encode($batches);
}

/**
 * POST /import-rollback — Reverter um batch inteiro.
 */
function handleImportRollback(mysqli $conn, ?array $input): void {
    $batchId = intval($input['batch_id'] ?? 0);
    
    if (!$batchId) {
        http_response_code(400);
        echo json_encode(['error' => 'batch_id é obrigatório']);
        return;
    }
    
    // Verificar batch
    $stmt = $conn->prepare("SELECT * FROM import_batches WHERE id = ?");
    $stmt->bind_param("i", $batchId);
    $stmt->execute();
    $batch = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    
    if (!$batch) {
        http_response_code(404);
        echo json_encode(['error' => 'Batch não encontrado']);
        return;
    }
    
    if ($batch['status'] === 'revertido') {
        http_response_code(400);
        echo json_encode(['error' => 'Batch já foi revertido']);
        return;
    }
    
    require_once __DIR__ . '/api/services/RevisionService.php';
    $revService = new RevisionService($conn);
    
    // Recolher todos os IDs criados nos pendentes aprovados
    $idsToDelete = [];
    $result = $conn->query("SELECT resultado_json FROM import_pendentes WHERE batch_id = {$batchId} AND status = 'aprovado' AND resultado_json IS NOT NULL");
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $resultado = json_decode($row['resultado_json'], true);
            if (!empty($resultado['created_ids'])) {
                $idsToDelete = array_merge($idsToDelete, $resultado['created_ids']);
            }
        }
    }
    
    $idsToDelete = array_unique(array_map('intval', $idsToDelete));
    $deletedCount = 0;
    
    // Eliminar as pessoas criadas (NÃO as linkadas)
    foreach ($idsToDelete as $personId) {
        // Registar eliminação no sistema de revisões antes de apagar
        $revService->registarEliminacao('pessoa', $personId, "Rollback do Batch #{$batchId}");
        
        // Limpar referências que apontam para esta pessoa
        $conn->query("UPDATE pessoas SET conjuge_id = NULL WHERE conjuge_id = {$personId}");
        $conn->query("UPDATE pessoas SET pai_id = NULL WHERE pai_id = {$personId}");
        $conn->query("UPDATE pessoas SET mae_id = NULL WHERE mae_id = {$personId}");
        
        // Eliminar relacionamentos
        $conn->query("DELETE FROM relacionamentos WHERE pessoa1_id = {$personId} OR pessoa2_id = {$personId}");
        
        // Eliminar a pessoa
        $stmtDel = $conn->prepare("DELETE FROM pessoas WHERE id = ?");
        $stmtDel->bind_param("i", $personId);
        if ($stmtDel->execute()) $deletedCount++;
        $stmtDel->close();
    }
    
    // Marcar batch como revertido
    $conn->query("UPDATE import_batches SET status = 'revertido' WHERE id = {$batchId}");
    
    // Marcar pendentes como pendentes de novo (em caso de re-importação)
    $conn->query("UPDATE import_pendentes SET status = 'pendente', resultado_json = NULL, processado_em = NULL WHERE batch_id = {$batchId}");
    
    echo json_encode([
        'success' => true,
        'deleted_count' => $deletedCount,
        'deleted_ids' => $idsToDelete,
        'message' => "Batch #{$batchId} revertido: {$deletedCount} pessoas eliminadas."
    ]);
}

// ═══════════════════════════════════════════════════════════════════════════
// IMPORTAÇÃO AUTOMÁTICA — BD limpa, sem confirmação manual
// ═══════════════════════════════════════════════════════════════════════════

/**
 * POST /import-casamentos-auto
 * Importação automática de casamentos: cria/reutiliza pessoas por nome exato,
 * cria todas as relações, deteta irmãos (mesmos pais) automaticamente.
 */
function handleImportCasamentosAuto(mysqli $conn, string $method, ?array $input): void {
    if ($method !== 'POST') {
        http_response_code(405);
        echo json_encode(['error' => 'Método não permitido']);
        return;
    }

    $rows = $input['rows'] ?? [];
    $filename = $input['filename'] ?? 'import.xlsx';

    if (empty($rows)) {
        http_response_code(400);
        echo json_encode(['error' => 'Nenhuma linha de dados recebida']);
        return;
    }

    // Auto-create import tables if missing
    $conn->query("CREATE TABLE IF NOT EXISTS import_batches (
        id INT PRIMARY KEY AUTO_INCREMENT,
        filename VARCHAR(255) NOT NULL,
        tipo ENUM('casamentos','batismos','obitos') DEFAULT 'casamentos',
        total_rows INT DEFAULT 0,
        processed_rows INT DEFAULT 0,
        created_ids JSON,
        status ENUM('pendente','em_revisao','concluido','revertido') DEFAULT 'pendente',
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    // ─── Mapeamento INTELIGENTE de colunas (por palavras-chave) ───
    // Em vez de nomes exatos, analisa cada coluna por palavras-chave
    $resolvedMap = [];
    $unmappedCols = [];
    
    if (!empty($rows[0])) {
        $excelCols = array_keys($rows[0]);
        
        foreach ($excelCols as $col) {
            $lower = mb_strtolower(trim($col));
            // Remover acentos para comparação
            $normalized = strtr($lower, [
                'ã' => 'a', 'á' => 'a', 'â' => 'a', 'à' => 'a',
                'é' => 'e', 'ê' => 'e', 'í' => 'i', 'ó' => 'o',
                'ô' => 'o', 'õ' => 'o', 'ú' => 'u', 'ç' => 'c'
            ]);
            
            $hasPai    = (strpos($normalized, 'pai') !== false);
            $hasMae    = (strpos($normalized, 'mae') !== false || strpos($normalized, 'mãe') !== false || strpos($lower, 'mãe') !== false);
            $hasNoivo  = (strpos($normalized, 'noivo') !== false);
            $hasNoiva  = (strpos($normalized, 'noiva') !== false);
            $hasLugar  = (strpos($normalized, 'lugar') !== false || strpos($normalized, 'freg') !== false || strpos($normalized, 'local') !== false);
            $hasNome   = (strpos($normalized, 'nome') !== false);
            $hasAno    = ($normalized === 'ano' || $normalized === 'year');
            $hasDia    = ($normalized === 'dia' || $normalized === 'day');
            $hasMes    = ($normalized === 'mes' || $lower === 'mês' || $normalized === 'month');
            
            $mapped = false;
            
            // ─ Data ─
            if ($hasAno && !isset($resolvedMap['ano'])) {
                $resolvedMap['ano'] = $col; $mapped = true;
            } elseif ($hasDia && !isset($resolvedMap['dia'])) {
                $resolvedMap['dia'] = $col; $mapped = true;
            } elseif ($hasMes && !isset($resolvedMap['mes'])) {
                $resolvedMap['mes'] = $col; $mapped = true;
            }
            // ─ Pai do Noivo ─
            elseif ($hasPai && $hasNoivo && $hasLugar && !isset($resolvedMap['lugar_pai_noivo'])) {
                $resolvedMap['lugar_pai_noivo'] = $col; $mapped = true;
            } elseif ($hasPai && $hasNoivo && !$hasLugar && !isset($resolvedMap['pai_noivo'])) {
                $resolvedMap['pai_noivo'] = $col; $mapped = true;
            }
            // ─ Mãe do Noivo ─
            elseif ($hasMae && $hasNoivo && $hasLugar && !isset($resolvedMap['lugar_mae_noivo'])) {
                $resolvedMap['lugar_mae_noivo'] = $col; $mapped = true;
            } elseif ($hasMae && $hasNoivo && !$hasLugar && !isset($resolvedMap['mae_noivo'])) {
                $resolvedMap['mae_noivo'] = $col; $mapped = true;
            }
            // ─ Pai da Noiva ─
            elseif ($hasPai && $hasNoiva && $hasLugar && !isset($resolvedMap['lugar_pai_noiva'])) {
                $resolvedMap['lugar_pai_noiva'] = $col; $mapped = true;
            } elseif ($hasPai && $hasNoiva && !$hasLugar && !isset($resolvedMap['pai_noiva'])) {
                $resolvedMap['pai_noiva'] = $col; $mapped = true;
            }
            // ─ Mãe da Noiva ─
            elseif ($hasMae && $hasNoiva && $hasLugar && !isset($resolvedMap['lugar_mae_noiva'])) {
                $resolvedMap['lugar_mae_noiva'] = $col; $mapped = true;
            } elseif ($hasMae && $hasNoiva && !$hasLugar && !isset($resolvedMap['mae_noiva'])) {
                $resolvedMap['mae_noiva'] = $col; $mapped = true;
            }
            // ─ Noivo (nome / lugar) ─
            elseif ($hasNoivo && !$hasPai && !$hasMae && $hasLugar && !isset($resolvedMap['lugar_noivo'])) {
                $resolvedMap['lugar_noivo'] = $col; $mapped = true;
            } elseif ($hasNoivo && !$hasPai && !$hasMae && !$hasLugar && !isset($resolvedMap['nome_noivo'])) {
                $resolvedMap['nome_noivo'] = $col; $mapped = true;
            }
            // ─ Noiva (nome / lugar) ─
            elseif ($hasNoiva && !$hasPai && !$hasMae && $hasLugar && !isset($resolvedMap['lugar_noiva'])) {
                $resolvedMap['lugar_noiva'] = $col; $mapped = true;
            } elseif ($hasNoiva && !$hasPai && !$hasMae && !$hasLugar && !isset($resolvedMap['nome_noiva'])) {
                $resolvedMap['nome_noiva'] = $col; $mapped = true;
            }
            
            if (!$mapped && !$hasAno && !$hasDia && !$hasMes) {
                $unmappedCols[] = $col;
            }
        }
    }

    // ─── FALLBACK POSICIONAL ───
    // Se as colunas de pais não foram mapeadas por palavras-chave,
    // usar a ordem padrão: ano, dia, mês, noivo, lugar, noiva, lugar,
    // pai_noivo, lugar, mae_noivo, lugar, pai_noiva, lugar, mae_noiva, lugar
    if (!empty($rows[0])) {
        $excelCols = array_keys($rows[0]);
        $expectedOrder = [
            0 => 'ano', 1 => 'dia', 2 => 'mes',
            3 => 'nome_noivo', 4 => 'lugar_noivo',
            5 => 'nome_noiva', 6 => 'lugar_noiva',
            7 => 'pai_noivo', 8 => 'lugar_pai_noivo',
            9 => 'mae_noivo', 10 => 'lugar_mae_noivo',
            11 => 'pai_noiva', 12 => 'lugar_pai_noiva',
            13 => 'mae_noiva', 14 => 'lugar_mae_noiva'
        ];

        // Apenas preencher os que FALTAM e se tivermos colunas suficientes
        $totalCols = count($excelCols);
        foreach ($expectedOrder as $pos => $key) {
            if (!isset($resolvedMap[$key]) && $pos < $totalCols) {
                $resolvedMap[$key] = $excelCols[$pos];
            }
        }
    }

    $getVal = function(array $row, string $key) use ($resolvedMap): string {
        if (!isset($resolvedMap[$key])) return '';
        $val = $row[$resolvedMap[$key]] ?? '';
        return is_string($val) ? trim($val) : (string)$val;
    };

    $mesMap = [
        'janeiro'=>1,'fevereiro'=>2,'março'=>3,'marco'=>3,'abril'=>4,'maio'=>5,'junho'=>6,
        'julho'=>7,'agosto'=>8,'setembro'=>9,'outubro'=>10,'novembro'=>11,'dezembro'=>12,
        'jan'=>1,'fev'=>2,'mar'=>3,'abr'=>4,'mai'=>5,'jun'=>6,
        'jul'=>7,'ago'=>8,'set'=>9,'out'=>10,'nov'=>11,'dez'=>12
    ];

    // ─── Cache de pessoas e casais ───
    $pessoaCache = [];  // 'nome|apelido|genero|context' => id
    $coupleCache = [];  // 'paiNome|maeNome' => ['pai_id' => X, 'mae_id' => Y]

    /**
     * Normalizar nome para comparação e cache.
     */
    $normalizeName = function(string $s): string {
        return mb_strtolower(trim($s), 'UTF-8');
    };

    /**
     * Criar pessoa nova (INSERT).
     */
    $createPerson = function(string $nomeCompleto, string $genero, ?string $local) use ($conn, &$stats): ?int {
        if (empty(trim($nomeCompleto))) return null;

        $parsed = splitNomeApelido($nomeCompleto);
        $nome = trim($parsed['nome']);
        $apelido = !empty($parsed['apelido']) ? trim($parsed['apelido']) : null;
        $localVal = !empty($local) ? $local : null;

        $stmt = $conn->prepare("INSERT INTO pessoas (uuid, nome, apelido, genero, local_nascimento, ativo) VALUES (UUID(), ?, ?, ?, ?, 1)");
        $stmt->bind_param("ssss", $nome, $apelido, $genero, $localVal);
        $stmt->execute();
        $newId = $conn->insert_id;
        $stmt->close();

        $stats['pessoas_criadas']++;
        return $newId;
    };

    /**
     * ══════════════════════════════════════════════════════
     * LÓGICA CENTRAL: Encontrar ou criar um CASAL de pais.
     * ══════════════════════════════════════════════════════
     *
     * Exemplo: "Bento Gonçalves da Cunha" (pai) + "Maria Francisca" (mãe)
     *
     * 1. Verificar cache desta sessão
     * 2. Procurar na BD: existe um homem com esse nome CASADO (conjuge_id)
     *    com uma mulher com o nome da mãe?
     * 3. Se sim → reutilizar o casal (mesma família)
     * 4. Se não → criar ambos como pessoas novas e ligá-los
     */
    $findOrCreateCouple = function(
        string $paiNome, string $maeNome,
        ?string $paiLocal, ?string $maeLocal
    ) use ($conn, &$coupleCache, &$stats, $createPerson, $normalizeName): array {

        $paiNome = trim($paiNome);
        $maeNome = trim($maeNome);

        // Ambos vazios
        if (empty($paiNome) && empty($maeNome)) {
            return ['pai_id' => null, 'mae_id' => null];
        }

        // Só um dos pais tem nome — criar individual
        if (empty($paiNome)) {
            return ['pai_id' => null, 'mae_id' => $createPerson($maeNome, 'F', $maeLocal)];
        }
        if (empty($maeNome)) {
            return ['pai_id' => $createPerson($paiNome, 'M', $paiLocal), 'mae_id' => null];
        }

        // Ambos têm nome — procurar como CASAL
        $parsedPai = splitNomeApelido($paiNome);
        $parsedMae = splitNomeApelido($maeNome);
        $pNome = trim($parsedPai['nome']);
        $pApel = trim($parsedPai['apelido'] ?? '');
        $mNome = trim($parsedMae['nome']);
        $mApel = trim($parsedMae['apelido'] ?? '');

        $cacheKey = $normalizeName($pNome) . '|' . $normalizeName($pApel)
                  . '||' . $normalizeName($mNome) . '|' . $normalizeName($mApel);

        // 1. Verificar cache
        if (isset($coupleCache[$cacheKey])) {
            $stats['pessoas_reutilizadas'] += 2;
            $stats['casais_reutilizados']++;
            return $coupleCache[$cacheKey];
        }

        // 2. Procurar na BD (na tabela Familias ou com conjuge_id)
        $lPai = "%" . $pNome . "%";
        $lMae = "%" . $mNome . "%";
        $stmt = $conn->prepare("
            SELECT pm.id as pai_id, pe.id as mae_id 
            FROM familias f
            JOIN pessoas pm ON f.marido_id = pm.id
            JOIN pessoas pe ON f.esposa_id = pe.id
            WHERE CONCAT(pm.nome, ' ', COALESCE(pm.apelido,'')) LIKE ?
              AND CONCAT(pe.nome, ' ', COALESCE(pe.apelido,'')) LIKE ?
            LIMIT 1
        ");
        $stmt->bind_param("ss", $lPai, $lMae);
        $stmt->execute();
        $existing = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        // Se não tiver familia, tentar procurar por conjuge_id
        if (!$existing) {
            $stmtC = $conn->prepare("
                SELECT p.id as pai_id, c.id as mae_id
                FROM pessoas p
                JOIN pessoas c ON p.conjuge_id = c.id
                WHERE CONCAT(p.nome, ' ', COALESCE(p.apelido,'')) LIKE ? AND p.genero='M'
                  AND CONCAT(c.nome, ' ', COALESCE(c.apelido,'')) LIKE ? AND c.genero='F'
                LIMIT 1
            ");
            $stmtC->bind_param("ss", $lPai, $lMae);
            $stmtC->execute();
            $existing = $stmtC->get_result()->fetch_assoc();
            $stmtC->close();
        }

        if ($existing) {
            $couple = [
                'pai_id' => intval($existing['pai_id']),
                'mae_id' => intval($existing['mae_id'])
            ];
            $coupleCache[$cacheKey] = $couple;
            $stats['pessoas_reutilizadas'] += 2;
            $stats['casais_reutilizados']++;

            if (!empty($paiLocal)) {
                $conn->query("UPDATE pessoas SET local_nascimento = '" . $conn->real_escape_string($paiLocal) . "'
                              WHERE id = {$couple['pai_id']} AND (local_nascimento IS NULL OR local_nascimento = '')");
            }
            if (!empty($maeLocal)) {
                $conn->query("UPDATE pessoas SET local_nascimento = '" . $conn->real_escape_string($maeLocal) . "'
                              WHERE id = {$couple['mae_id']} AND (local_nascimento IS NULL OR local_nascimento = '')");
            }
            return $couple;
        }

        // 4. Não encontrado — criar ambos
        $paiId = $createPerson($paiNome, 'M', $paiLocal);
        $maeId = $createPerson($maeNome, 'F', $maeLocal);
        $couple = ['pai_id' => $paiId, 'mae_id' => $maeId];
        $coupleCache[$cacheKey] = $couple;
        return $couple;
    };

    /**
     * ══════════════════════════════════════════════════════
     * Encontrar noivo/noiva existente OU criar novo.
     * Reutiliza se mesmo nome + género + mesmos pais.
     * ══════════════════════════════════════════════════════
     */
    $findOrCreateNoivo = function(
        string $nomeCompleto, string $genero, ?string $local,
        ?int $paiId, ?int $maeId
    ) use ($conn, &$pessoaCache, &$stats, $normalizeName): ?int {
        if (empty(trim($nomeCompleto))) return null;

        $parsed = splitNomeApelido($nomeCompleto);
        $nome = trim($parsed['nome']);
        $apelido = trim($parsed['apelido'] ?? '');

        $cacheKey = $normalizeName($nome) . '|' . $normalizeName($apelido) . '|' . $genero
                  . '|p' . ($paiId ?? 0) . '|m' . ($maeId ?? 0);

        if (isset($pessoaCache[$cacheKey])) {
            $stats['pessoas_reutilizadas']++;
            return $pessoaCache[$cacheKey];
        }

        // Procurar na BD: mesmo nome + (mesmo pai OU mesma mãe)
        $lName = "%" . $nome . "%" . $apelido . "%";
        if ($paiId || $maeId) {
            $conditions = [
                "CONCAT(nome, ' ', COALESCE(apelido,'')) LIKE ?",
                "genero = ?"
            ];
            $params = [$lName, $genero];
            $types = "ss";

            $parentConds = [];
            if ($paiId) { $parentConds[] = "pai_id = ?"; $params[] = $paiId; $types .= "i"; }
            if ($maeId) { $parentConds[] = "mae_id = ?"; $params[] = $maeId; $types .= "i"; }
            $conditions[] = "(" . implode(" OR ", $parentConds) . ")";

            $sql = "SELECT id FROM pessoas WHERE " . implode(" AND ", $conditions) . " LIMIT 1";
            $stmt = $conn->prepare($sql);
            $stmt->bind_param($types, ...$params);
            $stmt->execute();
            $result = $stmt->get_result();
            $existing = $result->fetch_assoc();
            $stmt->close();

            if ($existing) {
                $id = intval($existing['id']);
                $pessoaCache[$cacheKey] = $id;
                $stats['pessoas_reutilizadas']++;
                if (!empty($local)) {
                    $conn->query("UPDATE pessoas SET local_nascimento = '" . $conn->real_escape_string($local) . "'
                                  WHERE id = {$id} AND (local_nascimento IS NULL OR local_nascimento = '')");
                }
                return $id;
            }
        }

        // Sem match — criar nova pessoa
        $localVal = !empty($local) ? $local : null;
        $apelidoVal = !empty($apelido) ? $apelido : null;
        $stmtIns = $conn->prepare("INSERT INTO pessoas (uuid, nome, apelido, genero, local_nascimento, ativo) VALUES (UUID(), ?, ?, ?, ?, 1)");
        $stmtIns->bind_param("ssss", $nome, $apelidoVal, $genero, $localVal);
        $stmtIns->execute();
        $newId = $conn->insert_id;
        $stmtIns->close();

        $pessoaCache[$cacheKey] = $newId;
        $stats['pessoas_criadas']++;
        return $newId;
    };

    /**
     * Helper: criar relação se não existir.
     */
    $safeRelation = function(int $id1, int $id2, string $tipo) use ($conn): void {
        if ($id1 === $id2) return;
        $chk = $conn->prepare("SELECT id FROM relacionamentos WHERE pessoa1_id = ? AND pessoa2_id = ? AND tipo = ? LIMIT 1");
        $chk->bind_param("iis", $id1, $id2, $tipo);
        $chk->execute();
        $exists = $chk->get_result()->num_rows > 0;
        $chk->close();
        if (!$exists) {
            $ins = $conn->prepare("INSERT INTO relacionamentos (pessoa1_id, pessoa2_id, tipo) VALUES (?, ?, ?)");
            $ins->bind_param("iis", $id1, $id2, $tipo);
            $ins->execute();
            $ins->close();
        }
    };

    // ─── Criar batch ───
    $totalRows = count($rows);
    $stmt = $conn->prepare("INSERT INTO import_batches (filename, tipo, total_rows, status) VALUES (?, 'casamentos', ?, 'concluido')");
    $stmt->bind_param("si", $filename, $totalRows);
    $stmt->execute();
    $batchId = $conn->insert_id;
    $stmt->close();

    // Estatísticas
    $stats = [
        'pessoas_criadas' => 0,
        'pessoas_reutilizadas' => 0,
        'casais_reutilizados' => 0,
        'relacoes_criadas' => 0,
        'erros' => 0,
        'linhas_processadas' => 0
    ];

    // ─── Processar cada linha ───
    foreach ($rows as $idx => $row) {
        // Data de casamento
        $ano = $getVal($row, 'ano');
        $dia = $getVal($row, 'dia');
        $mesRaw = $getVal($row, 'mes');

        $mesNum = null;
        if (is_numeric($mesRaw)) $mesNum = intval($mesRaw);
        else $mesNum = $mesMap[mb_strtolower(trim($mesRaw))] ?? null;

        $dataCasamento = null;
        if ($ano && $mesNum) {
            $diaNum = $dia ? intval($dia) : 1;
            $dataCasamento = sprintf('%04d-%02d-%02d', intval($ano), $mesNum, $diaNum);
        } else if ($ano) {
            $dataCasamento = sprintf('%04d-01-01', intval($ano));
        }

        // ═══════════════════════════════════════════════
        // FASE 1: Encontrar/criar CASAIS de pais
        // ═══════════════════════════════════════════════
        // Se "Bento Gonçalves + Maria Francisca" já existem como casal
        // na BD (de um registo anterior), reutilizar os mesmos IDs.

        $paisNoivo = $findOrCreateCouple(
            $getVal($row, 'pai_noivo'), $getVal($row, 'mae_noivo'),
            $getVal($row, 'lugar_pai_noivo'), $getVal($row, 'lugar_mae_noivo')
        );
        $paiNoivoId = $paisNoivo['pai_id'];
        $maeNoivoId = $paisNoivo['mae_id'];

        $paisNoiva = $findOrCreateCouple(
            $getVal($row, 'pai_noiva'), $getVal($row, 'mae_noiva'),
            $getVal($row, 'lugar_pai_noiva'), $getVal($row, 'lugar_mae_noiva')
        );
        $paiNoivaId = $paisNoiva['pai_id'];
        $maeNoivaId = $paisNoiva['mae_id'];

        // ═══════════════════════════════════════════════
        // FASE 2: Encontrar/criar NOIVOS
        // ═══════════════════════════════════════════════
        $noivoId = $findOrCreateNoivo(
            $getVal($row, 'nome_noivo'), 'M', $getVal($row, 'lugar_noivo'),
            $paiNoivoId, $maeNoivoId
        );
        $noivaId = $findOrCreateNoivo(
            $getVal($row, 'nome_noiva'), 'F', $getVal($row, 'lugar_noiva'),
            $paiNoivaId, $maeNoivaId
        );

        // ═══════════════════════════════════════════════
        // FASE 3: Ligar relações
        // ═══════════════════════════════════════════════

        // Noivo: definir pais e cônjuge
        if ($noivoId) {
            $updates = [];
            if ($paiNoivoId) $updates[] = "pai_id = COALESCE(NULLIF(pai_id, 0), {$paiNoivoId})";
            if ($maeNoivoId) $updates[] = "mae_id = COALESCE(NULLIF(mae_id, 0), {$maeNoivoId})";
            if ($noivaId)    $updates[] = "conjuge_id = COALESCE(NULLIF(conjuge_id, 0), {$noivaId})";
            if ($dataCasamento) $updates[] = "data_casamento = COALESCE(data_casamento, '" . $conn->real_escape_string($dataCasamento) . "')";
            if (!empty($updates)) {
                $conn->query("UPDATE pessoas SET " . implode(', ', $updates) . " WHERE id = {$noivoId}");
            }
        }

        // Noiva: definir pais e cônjuge
        if ($noivaId) {
            $updates = [];
            if ($paiNoivaId) $updates[] = "pai_id = COALESCE(NULLIF(pai_id, 0), {$paiNoivaId})";
            if ($maeNoivaId) $updates[] = "mae_id = COALESCE(NULLIF(mae_id, 0), {$maeNoivaId})";
            if ($noivoId)    $updates[] = "conjuge_id = COALESCE(NULLIF(conjuge_id, 0), {$noivoId})";
            if ($dataCasamento) $updates[] = "data_casamento = COALESCE(data_casamento, '" . $conn->real_escape_string($dataCasamento) . "')";
            if (!empty($updates)) {
                $conn->query("UPDATE pessoas SET " . implode(', ', $updates) . " WHERE id = {$noivaId}");
            }
        }

        // Pais do noivo como casal
        if ($paiNoivoId && $maeNoivoId) {
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$maeNoivoId}) WHERE id = {$paiNoivoId}");
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$paiNoivoId}) WHERE id = {$maeNoivoId}");
            $safeRelation($paiNoivoId, $maeNoivoId, 'casado');
        }

        // Pais da noiva como casal
        if ($paiNoivaId && $maeNoivaId) {
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$maeNoivaId}) WHERE id = {$paiNoivaId}");
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$paiNoivaId}) WHERE id = {$maeNoivaId}");
            $safeRelation($paiNoivaId, $maeNoivaId, 'casado');
        }

        // Cônjuges
        if ($noivoId && $noivaId) {
            $safeRelation($noivoId, $noivaId, 'casado');
        }

        // Relações pai-filho
        if ($noivoId && $paiNoivoId) $safeRelation($paiNoivoId, $noivoId, 'pai-filho');
        if ($noivoId && $maeNoivoId) $safeRelation($maeNoivoId, $noivoId, 'mãe-filha');
        if ($noivaId && $paiNoivaId) $safeRelation($paiNoivaId, $noivaId, 'pai-filho');
        if ($noivaId && $maeNoivaId) $safeRelation($maeNoivaId, $noivaId, 'mãe-filha');

        $stats['linhas_processadas']++;
    }

    // ─── Contar resultados ───
    $relCount = $conn->query("SELECT COUNT(*) as c FROM relacionamentos")->fetch_assoc()['c'] ?? 0;
    $stats['relacoes_criadas'] = intval($relCount);
    $totalPessoas = $conn->query("SELECT COUNT(*) as c FROM pessoas")->fetch_assoc()['c'] ?? 0;
    $stats['total_pessoas'] = intval($totalPessoas);

    // Atualizar batch
    $conn->query("UPDATE import_batches SET processed_rows = {$stats['linhas_processadas']}, status = 'concluido' WHERE id = {$batchId}");

    // ─── FASE 2: Detetar irmãos automaticamente ───
    // Pessoas com o mesmo pai_id E mae_id (ambos não nulos) são irmãos
    $siblingQuery = $conn->query(
        "SELECT p1.id as id1, p2.id as id2
         FROM pessoas p1
         JOIN pessoas p2 ON p1.pai_id = p2.pai_id AND p1.mae_id = p2.mae_id AND p1.id < p2.id
         WHERE p1.pai_id IS NOT NULL AND p1.pai_id != 0
           AND p1.mae_id IS NOT NULL AND p1.mae_id != 0"
    );
    $siblingsLinked = 0;
    if ($siblingQuery) {
        while ($sib = $siblingQuery->fetch_assoc()) {
            $safeRelation(intval($sib['id1']), intval($sib['id2']), 'irmão');
            $siblingsLinked++;
        }
    }

    // ─── FASE 3: Propagar avós ───
    // Se uma pessoa tem pai_id, e esse pai tem pai_id, então é avô paterno
    $avosQuery = $conn->query(
        "SELECT p.id as neto_id, 
                pai.pai_id as avo_paterno, pai.mae_id as avo_materna_pat,
                mae.pai_id as avo_materno, mae.mae_id as avo_materna_mat
         FROM pessoas p
         LEFT JOIN pessoas pai ON p.pai_id = pai.id
         LEFT JOIN pessoas mae ON p.mae_id = mae.id
         WHERE (pai.pai_id IS NOT NULL OR pai.mae_id IS NOT NULL OR mae.pai_id IS NOT NULL OR mae.mae_id IS NOT NULL)"
    );
    $avosLinked = 0;
    if ($avosQuery) {
        while ($avo = $avosQuery->fetch_assoc()) {
            $netoId = intval($avo['neto_id']);
            if (!empty($avo['avo_paterno'])) { $safeRelation(intval($avo['avo_paterno']), $netoId, 'avô-neto'); $avosLinked++; }
            if (!empty($avo['avo_materna_pat'])) { $safeRelation(intval($avo['avo_materna_pat']), $netoId, 'avó-neto'); $avosLinked++; }
            if (!empty($avo['avo_materno'])) { $safeRelation(intval($avo['avo_materno']), $netoId, 'avô-neto'); $avosLinked++; }
            if (!empty($avo['avo_materna_mat'])) { $safeRelation(intval($avo['avo_materna_mat']), $netoId, 'avó-neto'); $avosLinked++; }
        }
    }

    $finalRelCount = $conn->query("SELECT COUNT(*) as c FROM relacionamentos")->fetch_assoc()['c'] ?? 0;

    echo json_encode([
        'success' => true,
        'batch_id' => $batchId,
        'stats' => $stats,
        'irmaos_ligados' => $siblingsLinked,
        'avos_ligados' => $avosLinked,
        'total_relacoes' => intval($finalRelCount),
        'column_mapping' => $resolvedMap,
        'unmapped_columns' => $unmappedCols,
        'excel_columns' => !empty($rows[0]) ? array_keys($rows[0]) : [],
        'message' => "Importação automática concluída: {$stats['pessoas_criadas']} pessoas criadas, {$stats['pessoas_reutilizadas']} reutilizadas, {$siblingsLinked} irmãos ligados, {$avosLinked} relações avós-netos."
    ]);
}
// ==========================================
// FUNÇÕES DE GESTÃO DE NOTÍCIAS
// ==========================================

function handleNewsCategories($conn, $method) {
    $input = json_decode(file_get_contents('php://input'), true);

    if ($method === 'GET') {
        $result = $conn->query("SELECT * FROM news_categories ORDER BY id ASC");
        $categories = [];
        while ($row = $result->fetch_assoc()) {
            $categories[] = $row;
        }
        echo json_encode($categories);
    } 
    elseif ($method === 'POST') {
        $title = $conn->real_escape_string($input['title'] ?? '');
        $image = $conn->real_escape_string($input['image'] ?? '');
        
        if (!$title) {
            http_response_code(400);
            echo json_encode(['error' => 'Título é obrigatório']);
            return;
        }

        $stmt = $conn->prepare("INSERT INTO news_categories (title, image) VALUES (?, ?)");
        $stmt->bind_param("ss", $title, $image);
        if ($stmt->execute()) {
            echo json_encode(['success' => true, 'id' => $conn->insert_id]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    } 
    elseif ($method === 'PUT') {
        $id = intval($input['id'] ?? 0);
        $title = $conn->real_escape_string($input['title'] ?? '');
        $image = $conn->real_escape_string($input['image'] ?? '');
        
        if (!$id || !$title) {
            http_response_code(400);
            echo json_encode(['error' => 'ID e Título são obrigatórios']);
            return;
        }

        $stmt = $conn->prepare("UPDATE news_categories SET title=?, image=? WHERE id=?");
        $stmt->bind_param("ssi", $title, $image, $id);
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    } 
    elseif ($method === 'DELETE') {
        $id = intval($input['id'] ?? 0);
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID obrigatório']);
            return;
        }

        $stmt = $conn->prepare("DELETE FROM news_categories WHERE id=?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    }
}

function handleNewsItems($conn, $method) {
    $input = json_decode(file_get_contents('php://input'), true);

    if ($method === 'GET') {
        $categoryId = isset($_GET['category_id']) ? intval($_GET['category_id']) : 0;
        
        if ($categoryId > 0) {
            $stmt = $conn->prepare("SELECT * FROM news_items WHERE category_id = ? ORDER BY year DESC, publication_date DESC, id DESC");
            $stmt->bind_param("i", $categoryId);
            $stmt->execute();
            $result = $stmt->get_result();
        } else {
            $result = $conn->query("SELECT * FROM news_items ORDER BY year DESC, publication_date DESC, id DESC");
        }
        
        $items = [];
        while ($row = $result->fetch_assoc()) {
            $items[] = $row;
        }
        echo json_encode($items);
    } 
    elseif ($method === 'POST') {
        $category_id = intval($input['category_id'] ?? 0);
        $title = trim($input['title'] ?? '');
        $year = intval($input['year'] ?? 0);
        $publication_date = trim($input['publication_date'] ?? '');
        $content = trim($input['content'] ?? '');
        
        if (!$category_id || !$title || !$publication_date) {
            http_response_code(400);
            echo json_encode(['error' => 'Categoria, Título e Data de Publicação são obrigatórios']);
            return;
        }

        $stmt = $conn->prepare("INSERT INTO news_items (category_id, title, year, publication_date, content) VALUES (?, ?, ?, ?, ?)");
        $stmt->bind_param("isiss", $category_id, $title, $year, $publication_date, $content);
        if ($stmt->execute()) {
            echo json_encode(['success' => true, 'id' => $conn->insert_id]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    } 
    elseif ($method === 'PUT') {
        $id = intval($input['id'] ?? 0);
        $category_id = intval($input['category_id'] ?? 0);
        $title = trim($input['title'] ?? '');
        $year = intval($input['year'] ?? 0);
        $publication_date = trim($input['publication_date'] ?? '');
        $content = trim($input['content'] ?? '');
        
        if (!$id || !$category_id || !$title) {
            http_response_code(400);
            echo json_encode(['error' => 'ID, Categoria e Título são obrigatórios']);
            return;
        }

        $stmt = $conn->prepare("UPDATE news_items SET category_id=?, title=?, year=?, publication_date=?, content=? WHERE id=?");
        $stmt->bind_param("isissi", $category_id, $title, $year, $publication_date, $content, $id);
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    } 
    elseif ($method === 'DELETE') {
        $id = intval($input['id'] ?? 0);
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID obrigatório']);
            return;
        }

        $stmt = $conn->prepare("DELETE FROM news_items WHERE id=?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $conn->error]);
        }
    }
}
?>
