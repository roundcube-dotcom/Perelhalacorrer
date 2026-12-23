<?php
/**
 * ═══════════════════════════════════════════════════════════════════════════
 * GOOGLE SHEETS LIVE SYNC — Motor de Sincronização Automática
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * Lê dados de Google Sheets publicados como CSV, detecta alterações via hash,
 * e processa incrementalmente usando o motor de importação existente.
 * 
 * Endpoints:
 *   GET  /sync-sheets          → Estado de todas as fontes
 *   GET  /sync-sheets-logs     → Histórico de sincronizações
 *   POST /sync-sheets          → Triggerar sincronização { fonte: 'batismos'|'casamentos'|'todos' }
 *   POST /sync-sheets-config   → Atualizar URL { fonte, url }
 */

/**
 * Initialize sync tables and default data.
 * Called once before handling any sync request.
 */
function _syncSheetsInit(mysqli $conn): void {
    // ─── Ensure sync tables exist ────────────────────────────────────────────────
    $conn->query("CREATE TABLE IF NOT EXISTS sheets_sync_state (
        id INT AUTO_INCREMENT PRIMARY KEY,
        fonte VARCHAR(50) NOT NULL,
        sheet_url TEXT NOT NULL,
        ultimo_hash VARCHAR(64) DEFAULT NULL,
        ultima_sync DATETIME DEFAULT NULL,
        total_linhas INT DEFAULT 0,
        total_pessoas_criadas INT DEFAULT 0,
        total_pessoas_atualizadas INT DEFAULT 0,
        total_relacoes_criadas INT DEFAULT 0,
        status VARCHAR(20) DEFAULT 'nunca',
        ultimo_erro TEXT,
        csv_cache LONGTEXT,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_fonte (fonte)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $conn->query("CREATE TABLE IF NOT EXISTS sheets_sync_log (
        id INT AUTO_INCREMENT PRIMARY KEY,
        fonte VARCHAR(50) NOT NULL,
        tipo VARCHAR(30) NOT NULL,
        linhas_novas INT DEFAULT 0,
        linhas_alteradas INT DEFAULT 0,
        pessoas_criadas INT DEFAULT 0,
        pessoas_atualizadas INT DEFAULT 0,
        relacoes_criadas INT DEFAULT 0,
        detalhes_json LONGTEXT,
        duracao_ms INT DEFAULT 0,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    // ─── Default URLs of the Google Sheets ───────────────────────────────────────
    $DEFAULT_URLS = [
        'batismos'    => 'https://docs.google.com/spreadsheets/d/1onTtJVE9HvZA-_5MsEgFF-bOpbA-U6bG_1cK_xzdxFo/export?format=csv',
        'casamentos'  => 'https://docs.google.com/spreadsheets/d/1wxc94uMKbJaw2QM-XaLmG74aG9wp9avCEGHBguYOyaM/export?format=csv',
    ];

    // Ensure default rows exist
    foreach ($DEFAULT_URLS as $fonte => $url) {
        $chk = $conn->query("SELECT id FROM sheets_sync_state WHERE fonte = '" . $conn->real_escape_string($fonte) . "'");
        if ($chk && $chk->num_rows === 0) {
            $stmt = $conn->prepare("INSERT INTO sheets_sync_state (fonte, sheet_url, status) VALUES (?, ?, 'nunca')");
            $stmt->bind_param("ss", $fonte, $url);
            $stmt->execute();
            $stmt->close();
        }
    }
}


// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Parse CSV string into array of rows (array of arrays).
 * First row = headers, remaining rows = data.
 */
function parseCsvString(string $csv): array {
    $lines = [];
    $handle = fopen('php://temp', 'r+');
    fwrite($handle, $csv);
    rewind($handle);
    
    while (($row = fgetcsv($handle, 0, ',', '"', '\\')) !== false) {
        $lines[] = $row;
    }
    fclose($handle);
    
    return $lines;
}

/**
 * Fetch CSV content from a Google Sheets URL.
 * Returns the raw CSV string or throws on failure.
 */
function fetchGoogleSheetsCsv(string $url): string {
    $context = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 60,
            'follow_location' => true,
            'max_redirects' => 5,
            'header' => "User-Agent: Mozilla/5.0 (compatible; GenealogiaSync/1.0)\r\n"
        ],
        'ssl' => [
            'verify_peer' => false,
            'verify_peer_name' => false,
        ]
    ]);
    
    $csv = @file_get_contents($url, false, $context);
    
    if ($csv === false) {
        throw new Exception("Não foi possível aceder ao Google Sheet. Verifique se o ficheiro está partilhado publicamente.");
    }
    
    // Ensure UTF-8
    if (mb_detect_encoding($csv, 'UTF-8', true) === false) {
        $csv = mb_convert_encoding($csv, 'UTF-8', 'ISO-8859-1');
    }
    
    return $csv;
}

/**
 * Month name to number mapping (Portuguese)
 */
function mesParaNumero(string $mes): ?int {
    $mes = trim(mb_strtolower($mes));
    if (is_numeric($mes)) return intval($mes);
    
    $map = [
        'janeiro'=>1,'fevereiro'=>2,'março'=>3,'marco'=>3,'abril'=>4,'maio'=>5,'junho'=>6,
        'julho'=>7,'agosto'=>8,'setembro'=>9,'outubro'=>10,'novembro'=>11,'dezembro'=>12,
        'jan'=>1,'fev'=>2,'mar'=>3,'abr'=>4,'mai'=>5,'jun'=>6,
        'jul'=>7,'ago'=>8,'set'=>9,'out'=>10,'nov'=>11,'dez'=>12
    ];
    return $map[$mes] ?? null;
}

/**
 * Split "Nome Completo" into nome + apelido.
 * Same logic as api.php splitNomeApelido.
 * Guarded to avoid redeclaration when included from api.php.
 */


if (!function_exists('splitNomeApelido')) {
    function splitNomeApelido(string $nomeCompleto): array {
        $nomeCompleto = trim($nomeCompleto);
        if (empty($nomeCompleto)) return ['nome' => '', 'apelido' => ''];
        
        $parts = preg_split('/\s+/', $nomeCompleto);
        if (count($parts) <= 1) return ['nome' => $nomeCompleto, 'apelido' => ''];
        
        $preposicoes = ['da', 'de', 'do', 'dos', 'das', 'e'];
        $numParts = count($parts);
        
        if ($numParts >= 3 && in_array(mb_strtolower($parts[$numParts - 2]), $preposicoes)) {
            $apelido = $parts[$numParts - 2] . ' ' . $parts[$numParts - 1];
            $nome = implode(' ', array_slice($parts, 0, $numParts - 2));
        } else {
            $apelido = $parts[$numParts - 1];
            $nome = implode(' ', array_slice($parts, 0, $numParts - 1));
        }
        
        return ['nome' => $nome, 'apelido' => $apelido];
    }
}

/**
 * Normalizar nome para matching rigoroso.
 * Remove artigos/preposições, acentos, e coloca em minúsculas.
 * "António de Miranda de Barros" → "antonio miranda barros"
 */
if (!function_exists('normalizeForMatch')) {
    function normalizeForMatch(string $name): string {
        $name = mb_strtolower(trim($name), 'UTF-8');
        if (empty($name)) return '';
        $name = strtr($name, [
            'á'=>'a','à'=>'a','â'=>'a','ã'=>'a',
            'é'=>'e','è'=>'e','ê'=>'e',
            'í'=>'i','ì'=>'i','î'=>'i',
            'ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o',
            'ú'=>'u','ù'=>'u','û'=>'u',
            'ç'=>'c','ñ'=>'n'
        ]);
        $words = preg_split('/\s+/', $name);
        $prepositions = ['de', 'da', 'do', 'das', 'dos', 'e', 'a'];
        $significant = array_values(array_filter($words, fn($w) => !empty($w) && !in_array($w, $prepositions)));
        return implode(' ', $significant);
    }
}

/**
 * Expressão SQL que normaliza o nome completo removendo preposições/artigos.
 * Usa collation utf8mb4_unicode_ci que já trata acentos.
 */
if (!function_exists('sqlNormalizeFullName')) {
    function sqlNormalizeFullName(string $expr): string {
        $n = "LOWER($expr)";
        $n = "REPLACE($n, ' de ', ' ')";
        $n = "REPLACE($n, ' da ', ' ')";
        $n = "REPLACE($n, ' do ', ' ')";
        $n = "REPLACE($n, ' das ', ' ')";
        $n = "REPLACE($n, ' dos ', ' ')";
        $n = "REPLACE($n, ' e ', ' ')";
        $n = "REPLACE($n, ' a ', ' ')";
        $n = "TRIM(BOTH FROM REPLACE($n, '  ', ' '))";
        return $n;
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SYNC ENGINE — BATISMOS
// ═══════════════════════════════════════════════════════════════════════════════

function syncBatismos(mysqli $conn, string $csvContent): array {
    $startTime = microtime(true);
    
    $allRows = parseCsvString($csvContent);
    if (count($allRows) < 2) {
        return ['error' => 'CSV vazio ou sem dados'];
    }
    
    // Remove header row
    $headers = array_shift($allRows);
    
    // Filter out empty rows
    $dataRows = array_filter($allRows, function($row) {
        return !empty(trim(implode('', $row)));
    });
    $dataRows = array_values($dataRows);
    
    // Use ImportService for the actual import
    require_once __DIR__ . '/api/services/ImportService.php';
    $importService = new ImportService($conn);
    
    // Convert CSV rows to the format expected by ImportService (array of arrays with at least 18 columns)
    $processableRows = [];
    foreach ($dataRows as $row) {
        // Pad to at least 21 columns
        while (count($row) < 21) {
            $row[] = '';
        }
        $processableRows[] = $row;
    }
    
    $resultados = $importService->importarLote($processableRows);
    
    $duration = intval((microtime(true) - $startTime) * 1000);
    
    return [
        'success' => true,
        'total_linhas' => count($dataRows),
        'pessoas_criadas' => $resultados['processados'] ?? 0,
        'pessoas_atualizadas' => $resultados['atualizados'] ?? 0,
        'relacoes_criadas' => 0,
        'erros' => $resultados['erros'] ?? 0,
        'irmaos_unidos_avos' => $resultados['irmaos_unidos_avos'] ?? 0,
        'duracao_ms' => $duration,
        'detalhes' => $resultados
    ];
}


// ═══════════════════════════════════════════════════════════════════════════════
// SYNC ENGINE — CASAMENTOS
// ═══════════════════════════════════════════════════════════════════════════════

function syncCasamentos(mysqli $conn, string $csvContent): array {
    $startTime = microtime(true);
    
    $allRows = parseCsvString($csvContent);
    if (count($allRows) < 2) {
        return ['error' => 'CSV vazio ou sem dados'];
    }
    
    // Remove header row
    $headers = array_shift($allRows);
    
    $dataRows = array_filter($allRows, function($row) {
        return !empty(trim(implode('', $row)));
    });
    $dataRows = array_values($dataRows);
    
    $getVal = function(array $row, int $pos): string {
        return isset($row[$pos]) ? trim($row[$pos]) : '';
    };
    
    $stats = [
        'pessoas_criadas' => 0,
        'pessoas_reutilizadas' => 0,
        'casais_reutilizados' => 0,
        'relacoes_criadas' => 0,
        'erros' => 0,
        'linhas_processadas' => 0
    ];
    
    $isInvalidName = function(string $name): bool {
        $norm = mb_strtolower(trim($name), 'UTF-8');
        $blacklist = ['remelhe', 'vila cova', 'casal', 'barcelos', 'braga', 'vila c', 'v. c.', 'vila', 'cova'];
        if (in_array($norm, $blacklist)) return true;
        if (mb_strlen($norm) < 2) return true;
        return false;
    };

    // Helper functions for matching
    $findPersonByFullMatch = function(string $nomeCompleto, string $genero, ?int $paiId = null, ?int $maeId = null) use ($conn, $isInvalidName): ?int {
        if (empty(trim($nomeCompleto)) || $isInvalidName($nomeCompleto)) return null;
        
        $parsed = splitNomeApelido($nomeCompleto);
        $fullName = trim($parsed['nome'] . ' ' . $parsed['apelido']);
        $normalized = normalizeForMatch($fullName);
        if (empty($normalized)) return null;
        
        $sqlNorm = sqlNormalizeFullName("TRIM(CONCAT(nome, ' ', COALESCE(apelido,'')))");
        $normalizedEsc = $conn->real_escape_string($normalized);
        $genEsc = $conn->real_escape_string($genero);
        
        $sql = "SELECT id, pai_id, mae_id FROM pessoas WHERE $sqlNorm = '$normalizedEsc'";
        $sql .= " AND (genero = '$genEsc' OR IFNULL(genero,'') = '')";
        
        $res = $conn->query($sql);
        $candidates = [];
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $candidates[] = $row;
            }
        }
        
        if (count($candidates) === 0) return null;
        
        // Se encontramos candidatos e temos os pais, tentamos matching exato
        if ($paiId || $maeId) {
            foreach ($candidates as $cand) {
                $matchPai = !$paiId || ($cand['pai_id'] && $cand['pai_id'] == $paiId);
                $matchMae = !$maeId || ($cand['mae_id'] && $cand['mae_id'] == $maeId);
                if ($matchPai && $matchMae) return (int)$cand['id'];
            }
        }
        
        // Se encontramos uma única pessoa e não há conflito de pais, devolve-a
        if (count($candidates) === 1) {
            $cand = $candidates[0];
            $conflict = false;
            if ($paiId && $cand['pai_id'] && $cand['pai_id'] != $paiId) $conflict = true;
            if ($maeId && $cand['mae_id'] && $cand['mae_id'] != $maeId) $conflict = true;
            if (!$conflict) return (int)$cand['id'];
        }
        
        return null;
    };
    
    // Create person blindly
    $createPersonBlindly = function(string $nomeCompleto, string $genero, ?string $local) use ($conn, &$stats, $isInvalidName): ?int {
        if (empty(trim($nomeCompleto)) || $isInvalidName($nomeCompleto)) return null;
        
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
    
    // Procura o casal usando a mesma lógica forte dos batismos
    $findCoupleAsParents = function(string $nomePai, string $nomeMae) use ($conn): ?array {
        if (empty(trim($nomePai)) || empty(trim($nomeMae))) return null;
        
        $pParsed = splitNomeApelido($nomePai);
        $mParsed = splitNomeApelido($nomeMae);
        
        $normPai = normalizeForMatch(trim($pParsed['nome'] . ' ' . $pParsed['apelido']));
        $normMae = normalizeForMatch(trim($mParsed['nome'] . ' ' . $mParsed['apelido']));
        
        if (empty($normPai) || empty($normMae)) return null;
        
        $sqlNormPm = sqlNormalizeFullName("TRIM(CONCAT(pm.nome, ' ', COALESCE(pm.apelido,'')))");
        $sqlNormPe = sqlNormalizeFullName("TRIM(CONCAT(pe.nome, ' ', COALESCE(pe.apelido,'')))");
        $normPaiEsc = $conn->real_escape_string($normPai);
        $normMaeEsc = $conn->real_escape_string($normMae);
        
        // Match in familias
        $sql1 = "
            SELECT pm.id as pai_id, pe.id as mae_id
            FROM familias f
            JOIN pessoas pm ON f.marido_id = pm.id
            JOIN pessoas pe ON f.esposa_id = pe.id
            WHERE $sqlNormPm = '$normPaiEsc' AND $sqlNormPe = '$normMaeEsc'
            LIMIT 1
        ";
        $res = $conn->query($sql1);
        if ($res && $row = $res->fetch_assoc()) {
            return ['pai_id' => (int)$row['pai_id'], 'mae_id' => (int)$row['mae_id']];
        }
        
        // Match via conjuge_id
        $sql2 = "
            SELECT pm.id as pai_id, pe.id as mae_id
            FROM pessoas pm
            JOIN pessoas pe ON pm.conjuge_id = pe.id
            WHERE (pm.genero='M' OR IFNULL(pm.genero,'')='') AND (pe.genero='F' OR IFNULL(pe.genero,'')='')
              AND $sqlNormPm = '$normPaiEsc' AND $sqlNormPe = '$normMaeEsc'
            LIMIT 1
        ";
        $res = $conn->query($sql2);
        if ($res && $row = $res->fetch_assoc()) {
            return ['pai_id' => (int)$row['pai_id'], 'mae_id' => (int)$row['mae_id']];
        }
        
        return null;
    };

    $findOrCreateCouple = function(string $paiNome, string $maeNome, ?string $paiLocal, ?string $maeLocal) use ($conn, &$stats, $findCoupleAsParents, $findPersonByFullMatch, $createPersonBlindly): array {
        if (empty(trim($paiNome)) && empty(trim($maeNome))) return ['pai_id' => null, 'mae_id' => null];
        
        // 1. O casal já existe inteiro?
        $couple = $findCoupleAsParents($paiNome, $maeNome);
        if ($couple) {
            $stats['pessoas_reutilizadas'] += 2;
            $stats['casais_reutilizados']++;
            
            // Enriquecer local de nascimento se faltar
            if (!empty($paiLocal)) {
                $conn->query("UPDATE pessoas SET local_nascimento = '" . $conn->real_escape_string($paiLocal) . "' WHERE id = {$couple['pai_id']} AND (local_nascimento IS NULL OR local_nascimento = '')");
            }
            if (!empty($maeLocal)) {
                $conn->query("UPDATE pessoas SET local_nascimento = '" . $conn->real_escape_string($maeLocal) . "' WHERE id = {$couple['mae_id']} AND (local_nascimento IS NULL OR local_nascimento = '')");
            }
            
            return $couple;
        }
        
        // 2. Procurar individualmente ou criar
        $paiId = null;
        if (!empty(trim($paiNome))) {
            $paiId = $findPersonByFullMatch($paiNome, 'M', null, null);
            if ($paiId) {
                $stats['pessoas_reutilizadas']++;
            } else {
                $paiId = $createPersonBlindly($paiNome, 'M', $paiLocal);
            }
        }
        
        $maeId = null;
        if (!empty(trim($maeNome))) {
            $maeId = $findPersonByFullMatch($maeNome, 'F', null, null);
            if ($maeId) {
                $stats['pessoas_reutilizadas']++;
            } else {
                $maeId = $createPersonBlindly($maeNome, 'F', $maeLocal);
            }
        }
        
        return ['pai_id' => $paiId, 'mae_id' => $maeId];
    };
    
    $safeRelation = function(int $id1, int $id2, string $tipo) use ($conn, &$stats): void {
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
            $stats['relacoes_criadas']++;
        }
    };
    
    $safeFamily = function(int $maridoId, int $esposaId) use ($conn): void {
        if ($maridoId <= 0 || $esposaId <= 0) return;
        $chk = $conn->prepare("SELECT id FROM familias WHERE marido_id = ? AND esposa_id = ? LIMIT 1");
        $chk->bind_param("ii", $maridoId, $esposaId);
        $chk->execute();
        $exists = $chk->get_result()->num_rows > 0;
        $chk->close();
        if (!$exists) {
            $ins = $conn->prepare("INSERT INTO familias (marido_id, esposa_id) VALUES (?, ?)");
            $ins->bind_param("ii", $maridoId, $esposaId);
            $ins->execute();
            $ins->close();
        }
    };

    foreach ($dataRows as $idx => $row) {
        while (count($row) < 15) $row[] = '';
        
        $ano = $getVal($row, 0);
        $dia = $getVal($row, 1);
        $mesRaw = $getVal($row, 2);
        
        $mesNum = mesParaNumero($mesRaw);
        $dataCasamento = null;
        if ($ano && $mesNum) {
            $diaNum = $dia ? intval($dia) : 1;
            $dataCasamento = sprintf('%04d-%02d-%02d', intval($ano), $mesNum, $diaNum);
        } else if ($ano) {
            $dataCasamento = sprintf('%04d-01-01', intval($ano));
        }
        
        // Fase 1: Pais dos Noivos (deduplicação forte)
        $paisNoivo = $findOrCreateCouple($getVal($row, 7), $getVal($row, 9), $getVal($row, 8), $getVal($row, 10));
        $paiNoivoId = $paisNoivo['pai_id'];
        $maeNoivoId = $paisNoivo['mae_id'];
        
        $paisNoiva = $findOrCreateCouple($getVal($row, 11), $getVal($row, 13), $getVal($row, 12), $getVal($row, 14));
        $paiNoivaId = $paisNoiva['pai_id'];
        $maeNoivaId = $paisNoiva['mae_id'];
        
        // Fase 2: Noivo e Noiva
        $nomeNoivo = $getVal($row, 3);
        $nomeNoiva = $getVal($row, 5);
        $noivoId = null;
        $noivaId = null;
        
        // Tentar primeiro se os noivos já existem como casal na BD (frequentemente listados como pais de batizados)
        $casalNoivos = $findCoupleAsParents($nomeNoivo, $nomeNoiva);
        if ($casalNoivos) {
            $noivoId = $casalNoivos['pai_id'];
            $noivaId = $casalNoivos['mae_id'];
            $stats['pessoas_reutilizadas'] += 2;
            $stats['casais_reutilizados']++;
        } else {
            // Se o casal inteiro não existe, buscar/criar noivo
            if (!empty(trim($nomeNoivo))) {
                // Procurar como pessoa única ou com os pais corretos
                $noivoId = $findPersonByFullMatch($nomeNoivo, 'M', $paiNoivoId, $maeNoivoId);
                if ($noivoId) {
                    $stats['pessoas_reutilizadas']++;
                } else {
                    $noivoId = $createPersonBlindly($nomeNoivo, 'M', $getVal($row, 4));
                }
            }
            
            // Buscar/criar noiva
            if (!empty(trim($nomeNoiva))) {
                $noivaId = $findPersonByFullMatch($nomeNoiva, 'F', $paiNoivaId, $maeNoivaId);
                if ($noivaId) {
                    $stats['pessoas_reutilizadas']++;
                } else {
                    $noivaId = $createPersonBlindly($nomeNoiva, 'F', $getVal($row, 6));
                }
            }
        }
        
        // Fase 3: Ligar e Enriquecer
        if ($noivoId) {
            $updates = [];
            if ($paiNoivoId) $updates[] = "pai_id = COALESCE(NULLIF(pai_id, 0), {$paiNoivoId})";
            if ($maeNoivoId) $updates[] = "mae_id = COALESCE(NULLIF(mae_id, 0), {$maeNoivoId})";
            if ($noivaId)    $updates[] = "conjuge_id = COALESCE(NULLIF(conjuge_id, 0), {$noivaId})";
            if ($dataCasamento) $updates[] = "data_casamento = COALESCE(data_casamento, '" . $conn->real_escape_string($dataCasamento) . "')";
            
            $loc = $getVal($row, 4);
            if (!empty($loc)) $updates[] = "local_nascimento = COALESCE(local_nascimento, '" . $conn->real_escape_string($loc) . "')";
            
            if (!empty($updates)) {
                $conn->query("UPDATE pessoas SET " . implode(', ', $updates) . " WHERE id = {$noivoId}");
            }
        }
        
        if ($noivaId) {
            $updates = [];
            if ($paiNoivaId) $updates[] = "pai_id = COALESCE(NULLIF(pai_id, 0), {$paiNoivaId})";
            if ($maeNoivaId) $updates[] = "mae_id = COALESCE(NULLIF(mae_id, 0), {$maeNoivaId})";
            if ($noivoId)    $updates[] = "conjuge_id = COALESCE(NULLIF(conjuge_id, 0), {$noivoId})";
            if ($dataCasamento) $updates[] = "data_casamento = COALESCE(data_casamento, '" . $conn->real_escape_string($dataCasamento) . "')";
            
            $loc = $getVal($row, 6);
            if (!empty($loc)) $updates[] = "local_nascimento = COALESCE(local_nascimento, '" . $conn->real_escape_string($loc) . "')";
            
            if (!empty($updates)) {
                $conn->query("UPDATE pessoas SET " . implode(', ', $updates) . " WHERE id = {$noivaId}");
            }
        }
        
        // Pais
        if ($paiNoivoId && $maeNoivoId) {
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$maeNoivoId}) WHERE id = {$paiNoivoId}");
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$paiNoivoId}) WHERE id = {$maeNoivoId}");
            $safeRelation($paiNoivoId, $maeNoivoId, 'casado');
            $safeFamily($paiNoivoId, $maeNoivoId);
        }
        if ($paiNoivaId && $maeNoivaId) {
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$maeNoivaId}) WHERE id = {$paiNoivaId}");
            $conn->query("UPDATE pessoas SET conjuge_id = COALESCE(NULLIF(conjuge_id,0), {$paiNoivaId}) WHERE id = {$maeNoivaId}");
            $safeRelation($paiNoivaId, $maeNoivaId, 'casado');
            $safeFamily($paiNoivaId, $maeNoivaId);
        }
        
        // Casal
        if ($noivoId && $noivaId) {
            $safeRelation($noivoId, $noivaId, 'casado');
            $safeFamily($noivoId, $noivaId);
        }
        
        // Filhos -> Pais
        if ($noivoId && $paiNoivoId) $safeRelation($paiNoivoId, $noivoId, 'pai-filho');
        if ($noivoId && $maeNoivoId) $safeRelation($maeNoivoId, $noivoId, 'mãe-filha');
        if ($noivaId && $paiNoivaId) $safeRelation($paiNoivaId, $noivaId, 'pai-filho');
        if ($noivaId && $maeNoivaId) $safeRelation($maeNoivaId, $noivaId, 'mãe-filha');
        
        $stats['linhas_processadas']++;
    }
    
    // ─── Phase 4: Detect siblings ───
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
    
    // ─── Phase 5: Propagate grandparents ───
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
    
    $duration = intval((microtime(true) - $startTime) * 1000);
    
    return [
        'success' => true,
        'total_linhas' => count($dataRows),
        'pessoas_criadas' => $stats['pessoas_criadas'],
        'pessoas_reutilizadas' => $stats['pessoas_reutilizadas'],
        'casais_reutilizados' => $stats['casais_reutilizados'],
        'relacoes_criadas' => $stats['relacoes_criadas'],
        'irmaos_ligados' => $siblingsLinked,
        'avos_ligados' => $avosLinked,
        'linhas_processadas' => $stats['linhas_processadas'],
        'erros' => $stats['erros'],
        'duracao_ms' => $duration,
        'detalhes' => $stats
    ];
}


// ═══════════════════════════════════════════════════════════════════════════════
// MAIN SYNC ORCHESTRATOR
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Synchronize a single source (batismos or casamentos).
 * 1. Fetch CSV from Google Sheets
 * 2. Compare hash with last sync
 * 3. If different, process
 * 4. Save state and log
 */
function executarSync(mysqli $conn, string $fonte, bool $forcar = false): array {
    // Get state
    $stmt = $conn->prepare("SELECT * FROM sheets_sync_state WHERE fonte = ?");
    $stmt->bind_param("s", $fonte);
    $stmt->execute();
    $state = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    
    if (!$state) {
        return ['error' => "Fonte '$fonte' não encontrada na configuração."];
    }
    
    // Mark as syncing
    $conn->query("UPDATE sheets_sync_state SET status = 'a_sincronizar' WHERE fonte = '" . $conn->real_escape_string($fonte) . "'");
    
    try {
        // 1. Fetch CSV
        $csvContent = fetchGoogleSheetsCsv($state['sheet_url']);
        
        // 2. Hash check — skip if forced or if DB is empty
        $newHash = md5($csvContent);
        $oldHash = $state['ultimo_hash'];
        
        // Check if pessoas table is empty (e.g. after a DB wipe)
        $pessoasCount = 0;
        $countResult = $conn->query("SELECT COUNT(*) as cnt FROM pessoas");
        if ($countResult) {
            $pessoasCount = intval($countResult->fetch_assoc()['cnt']);
        }
        $dbIsEmpty = ($pessoasCount === 0);
        
        if ($newHash === $oldHash && !empty($oldHash) && !$forcar && !$dbIsEmpty) {
            // No changes
            $conn->query("UPDATE sheets_sync_state SET status = 'ok', ultima_sync = NOW() WHERE fonte = '" . $conn->real_escape_string($fonte) . "'");
            
            // Log the no-change event
            $stmtLog = $conn->prepare("INSERT INTO sheets_sync_log (fonte, tipo, detalhes_json, duracao_ms) VALUES (?, 'sem_alteracoes', '{\"message\": \"Hash idêntico, sem alterações\"}', 0)");
            $stmtLog->bind_param("s", $fonte);
            $stmtLog->execute();
            $stmtLog->close();
            
            return [
                'success' => true,
                'changed' => false,
                'message' => 'Sem alterações detetadas no Google Sheet.',
                'hash' => $newHash
            ];
        }
        
        // If DB was wiped or forced, reset hash to force full re-import
        if ($dbIsEmpty || $forcar) {
            $oldHash = null;
            // Reset cumulative counters since DB was wiped
            $conn->query("UPDATE sheets_sync_state SET 
                ultimo_hash = NULL, 
                total_pessoas_criadas = 0, 
                total_pessoas_atualizadas = 0, 
                total_relacoes_criadas = 0 
                WHERE fonte = '" . $conn->real_escape_string($fonte) . "'");
        }
        
        // 3. Process
        $result = null;
        if ($fonte === 'batismos') {
            $result = syncBatismos($conn, $csvContent);
        } elseif ($fonte === 'casamentos') {
            $result = syncCasamentos($conn, $csvContent);
        } else {
            throw new Exception("Tipo de fonte não suportado: $fonte");
        }
        
        if (isset($result['error'])) {
            throw new Exception($result['error']);
        }
        
        // 4. Count total rows in CSV
        $totalLinhas = $result['total_linhas'] ?? 0;
        
        // 5. Update state
        $escapedCsv = $conn->real_escape_string($csvContent);
        $stmtUpdate = $conn->prepare("UPDATE sheets_sync_state SET 
            ultimo_hash = ?, 
            ultima_sync = NOW(), 
            total_linhas = ?, 
            total_pessoas_criadas = total_pessoas_criadas + ?, 
            total_pessoas_atualizadas = total_pessoas_atualizadas + ?, 
            total_relacoes_criadas = total_relacoes_criadas + ?, 
            status = 'ok', 
            ultimo_erro = NULL,
            csv_cache = ?
            WHERE fonte = ?");
        $pessoasCriadas = $result['pessoas_criadas'] ?? 0;
        $pessoasAtualizadas = $result['pessoas_atualizadas'] ?? 0;
        $relacoesCriadas = $result['relacoes_criadas'] ?? 0;
        $stmtUpdate->bind_param("siiiiss", $newHash, $totalLinhas, $pessoasCriadas, $pessoasAtualizadas, $relacoesCriadas, $csvContent, $fonte);
        $stmtUpdate->execute();
        $stmtUpdate->close();
        
        // 6. Log
        $tipoSync = empty($oldHash) ? 'sync_completo' : 'sync_incremental';
        $detalhesJson = json_encode($result, JSON_UNESCAPED_UNICODE);
        $duracaoMs = $result['duracao_ms'] ?? 0;
        $linhasNovas = $result['linhas_processadas'] ?? $totalLinhas;
        $linhasAlteradas = 0;
        
        $stmtLog = $conn->prepare("INSERT INTO sheets_sync_log 
            (fonte, tipo, linhas_novas, linhas_alteradas, pessoas_criadas, pessoas_atualizadas, relacoes_criadas, detalhes_json, duracao_ms) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmtLog->bind_param("ssiiiissi", $fonte, $tipoSync, $linhasNovas, $linhasAlteradas, $pessoasCriadas, $pessoasAtualizadas, $relacoesCriadas, $detalhesJson, $duracaoMs);
        $stmtLog->execute();
        $stmtLog->close();
        
        $result['changed'] = true;
        $result['hash'] = $newHash;
        $result['tipo'] = $tipoSync;
        return $result;
        
    } catch (Exception $e) {
        // Record error
        $errorMsg = $e->getMessage();
        $stmtErr = $conn->prepare("UPDATE sheets_sync_state SET status = 'erro', ultimo_erro = ? WHERE fonte = ?");
        $stmtErr->bind_param("ss", $errorMsg, $fonte);
        $stmtErr->execute();
        $stmtErr->close();
        
        // Log error
        $stmtLog = $conn->prepare("INSERT INTO sheets_sync_log (fonte, tipo, detalhes_json, duracao_ms) VALUES (?, 'erro', ?, 0)");
        $detJson = json_encode(['error' => $errorMsg], JSON_UNESCAPED_UNICODE);
        $stmtLog->bind_param("ss", $fonte, $detJson);
        $stmtLog->execute();
        $stmtLog->close();
        
        return ['error' => $errorMsg];
    }
}


// ═══════════════════════════════════════════════════════════════════════════════
// REQUEST HANDLER (can be called directly or included from api.php)
// ═══════════════════════════════════════════════════════════════════════════════

function handleSyncSheets(mysqli $conn, string $method, ?array $input, string $subAction = ''): void {
    
    // Ensure tables and default data exist
    _syncSheetsInit($conn);
    
    // ─── GET: Return status ───
    if ($method === 'GET') {
        if ($subAction === 'logs') {
            // Return sync logs
            $limite = intval($_GET['limite'] ?? 30);
            $fonte = $_GET['fonte'] ?? null;
            
            $sql = "SELECT * FROM sheets_sync_log";
            if ($fonte) {
                $sql .= " WHERE fonte = '" . $conn->real_escape_string($fonte) . "'";
            }
            $sql .= " ORDER BY criado_em DESC LIMIT $limite";
            
            $result = $conn->query($sql);
            $logs = [];
            if ($result) {
                while ($row = $result->fetch_assoc()) {
                    $logs[] = $row;
                }
            }
            echo json_encode($logs, JSON_UNESCAPED_UNICODE);
            return;
        }
        
        // Return state for all sources
        $result = $conn->query("SELECT * FROM sheets_sync_state ORDER BY fonte");
        $fontes = [];
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                // Don't include csv_cache in status response (too large)
                unset($row['csv_cache']);
                $fontes[] = $row;
            }
        }
        
        // Also get counts
        $pessoasCount = 0;
        $r = $conn->query("SELECT COUNT(*) as c FROM pessoas WHERE ativo = 1");
        if ($r) $pessoasCount = intval($r->fetch_assoc()['c']);
        
        $relacoesCount = 0;
        $r = $conn->query("SELECT COUNT(*) as c FROM relacionamentos");
        if ($r) $relacoesCount = intval($r->fetch_assoc()['c']);
        
        echo json_encode([
            'fontes' => $fontes,
            'totais' => [
                'pessoas' => $pessoasCount,
                'relacoes' => $relacoesCount
            ]
        ], JSON_UNESCAPED_UNICODE);
        return;
    }
    
    // ─── POST: Trigger sync or update config ───
    if ($method === 'POST') {
        
        // Update URL config
        if ($subAction === 'config') {
            $fonte = $input['fonte'] ?? '';
            $url = $input['url'] ?? '';
            
            if (empty($fonte) || empty($url)) {
                http_response_code(400);
                echo json_encode(['error' => 'Parâmetros fonte e url são obrigatórios']);
                return;
            }
            
            $stmt = $conn->prepare("UPDATE sheets_sync_state SET sheet_url = ? WHERE fonte = ?");
            $stmt->bind_param("ss", $url, $fonte);
            $stmt->execute();
            $affected = $stmt->affected_rows;
            $stmt->close();
            
            if ($affected === 0) {
                // Insert new
                $stmt = $conn->prepare("INSERT INTO sheets_sync_state (fonte, sheet_url, status) VALUES (?, ?, 'nunca')");
                $stmt->bind_param("ss", $fonte, $url);
                $stmt->execute();
                $stmt->close();
            }
            
            echo json_encode(['success' => true, 'message' => "URL atualizada para '$fonte'"]);
            return;
        }
        
        // Trigger sync
        $fonte = $input['fonte'] ?? 'todos';
        $forcar = !empty($input['forcar']);
        
        set_time_limit(300); // Allow up to 5 minutes
        
        if ($fonte === 'todos') {
            $results = [];
            foreach (['batismos', 'casamentos'] as $f) {
                $results[$f] = executarSync($conn, $f, $forcar);
            }
            echo json_encode([
                'success' => true,
                'resultados' => $results
            ], JSON_UNESCAPED_UNICODE);
        } else {
            $result = executarSync($conn, $fonte, $forcar);
            echo json_encode($result, JSON_UNESCAPED_UNICODE);
        }
        return;
    }
    
    http_response_code(405);
    echo json_encode(['error' => 'Método não permitido']);
}

// ═══════════════════════════════════════════════════════════════════════════════
// If called directly (not included from api.php), handle the request
// ═══════════════════════════════════════════════════════════════════════════════
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'sync-sheets.php') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json');
    
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit();
    }
    
    // Create own DB connection when running standalone
    $db_host = '127.0.0.1';
    $db_user = 'perelh_jose';
    $db_pass = 'perelhal2026mar';
    $db_name = 'perelh_genea';
    
    mysqli_report(MYSQLI_REPORT_ERROR);
    
    try {
        $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Conexão falhou: ' . $e->getMessage()]);
        exit();
    }
    
    $conn->set_charset("utf8mb4");
    
    $input = json_decode(file_get_contents('php://input'), true);
    $subAction = $_GET['action'] ?? '';
    
    handleSyncSheets($conn, $_SERVER['REQUEST_METHOD'], $input, $subAction);
}
?>
