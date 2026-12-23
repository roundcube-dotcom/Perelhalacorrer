<?php

require_once __DIR__ . '/Database.php';

class ImportService {
    private mysqli $conn;

    public function __construct(mysqli $conn) {
        $this->conn = $conn;
    }

    /**
     * Parse nome and alcunha (e.g. "Manuel, O Coxo")
     */
    private function parseName(string $raw): array {
        $raw = trim($raw);
        if (empty($raw)) return ['nome' => '', 'alcunha' => ''];
        $parts = explode(',', $raw, 2);
        return [
            'nome' => trim($parts[0]),
            'alcunha' => isset($parts[1]) ? trim($parts[1]) : ''
        ];
    }



    /**
     * Split "Nome Completo" into nome + apelido intelligently.
     */
    protected function splitNomeApelido(string $nomeCompleto): array {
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

    /**
     * Normalizar nome para matching rigoroso.
     * Remove artigos/preposições, acentos, e coloca em minúsculas.
     * Colapsa espaços múltiplos.
     * "António de Miranda de Barros" → "antonio miranda barros"
     * Dois nomes são iguais SE E SÓ SE as suas formas normalizadas são idênticas.
     */
    private function normalizeForMatch(string $name): string {
        $name = mb_strtolower(trim($name), 'UTF-8');
        if (empty($name)) return '';
        // Remover acentos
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

    /**
     * Expressão SQL que normaliza o nome completo (CONCAT(nome,' ',apelido))
     * removendo preposições/artigos portugueses e colocando em minúsculas.
     * Usa collation utf8mb4_unicode_ci que já trata acentos.
     * Retorna a expressão SQL (não o resultado) para uso em queries.
     */
    private function sqlNormalizeFullName(string $expr): string {
        // Remover preposições/artigos comuns e colapsar espaços
        $normalized = "LOWER($expr)";
        $normalized = "REPLACE($normalized, ' de ', ' ')";
        $normalized = "REPLACE($normalized, ' da ', ' ')";
        $normalized = "REPLACE($normalized, ' do ', ' ')";
        $normalized = "REPLACE($normalized, ' das ', ' ')";
        $normalized = "REPLACE($normalized, ' dos ', ' ')";
        $normalized = "REPLACE($normalized, ' e ', ' ')";
        $normalized = "REPLACE($normalized, ' a ', ' ')";
        $normalized = "TRIM(BOTH FROM REPLACE($normalized, '  ', ' '))";
        return $normalized;
    }

    private function parseDate(string $ano, string $dia, string $mes): string {
        $ano = trim($ano);
        if (empty($ano)) return '';
        
        $dia = trim($dia);
        $mes = trim(mb_strtolower($mes));
        
        if (empty($mes)) return sprintf("%04d-01-01", (int)$ano);

        $meses = [
            'jan'=>1, 'janeiro'=>1, 'fev'=>2, 'fevereiro'=>2, 'mar'=>3, 'março'=>3, 
            'abr'=>4, 'abril'=>4, 'mai'=>5, 'maio'=>5, 'jun'=>6, 'junho'=>6, 
            'jul'=>7, 'julho'=>7, 'ago'=>8, 'agosto'=>8, 'set'=>9, 'setembro'=>9, 
            'out'=>10, 'outubro'=>10, 'nov'=>11, 'novembro'=>11, 'dez'=>12, 'dezembro'=>12
        ];

        $mNum = null;
        if (is_numeric($mes) && (int)$mes >= 1 && (int)$mes <= 12) {
            $mNum = (int)$mes;
        } else {
            $mNum = $meses[$mes] ?? null;
        }
        
        if (!$mNum) return sprintf("%04d-01-01", (int)$ano);

        $dNum = (int)$dia ?: 1;

        return sprintf("%04d-%02d-%02d", (int)$ano, $mNum, $dNum);
    }

    /**
     * Validação temporal: verifica se a diferença de idade entre pai/mãe e filho
     * é cronologicamente razoável (entre 14 e 60 anos).
     * Retorna true se a idade É razoável, false se é impossível.
     */
    private function isAgeReasonable(?string $dataNascimento, ?int $anoBatismo, string $genero = 'M'): bool {
        if (!$anoBatismo || empty($dataNascimento)) return true; // sem dados, não podemos rejeitar
        $anoNasc = (int)substr($dataNascimento, 0, 4);
        if ($anoNasc <= 0) return true;
        $diff = $anoBatismo - $anoNasc;
        
        if ($genero === 'F') {
            // Mães: Biologicamente impossível ter filhos (ou ser batizado recém-nascido) após os ~55 anos.
            return ($diff >= 12 && $diff <= 55);
        } else {
            // Pais: Homens podem ter filhos mais tarde na vida (até 80 anos).
            return ($diff >= 12 && $diff <= 80);
        }
    }

    private function findPersonByDetails(string $first, string $last, ?string $genero, ?int $paiId = null, ?int $maeId = null): ?int {
        // PERIGO CRÍTICO: Se não temos o ID do pai nem o ID da mãe, não podemos tentar fundir pessoas
        // pela simples semelhança do nome! Em genealogia, pais e filhos frequentemente partilham o mesmo nome,
        // o que provocava um colapso geracional (o avô, pai e filho tornavam-se o mesmo ID e geravam ciclos infinitos).
        if (!$paiId && !$maeId) {
            return null;
        }

        // MATCH MAIS FLEXÍVEL: usar LIKE para ignorar espaços extras e des/das
        $fullName = trim($first . " " . $last);
        $normalizedPhp = $this->normalizeForMatch($fullName);
        // "maria de jesus" -> "maria jesus" -> "%maria%jesus%"
        $likePattern = '%' . implode('%', explode(' ', $normalizedPhp)) . '%';
        $normalizedEsc = $this->conn->real_escape_string($likePattern);

        // Expressão SQL que normaliza o nome na BD da mesma forma
        $sqlNorm = $this->sqlNormalizeFullName("TRIM(CONCAT(nome, ' ', IFNULL(apelido, '')))");

        $sql = "SELECT id FROM pessoas WHERE $sqlNorm LIKE '$normalizedEsc'";
        if (!empty($genero)) {
            $genEsc = $this->conn->real_escape_string($genero);
            $sql .= " AND (genero = '$genEsc' OR IFNULL(genero,'') = '')";
        }
        
        $parentConds = [];
        if ($paiId) { $pId = (int)$paiId; $parentConds[] = "pai_id = $pId"; }
        if ($maeId) { $mId = (int)$maeId; $parentConds[] = "mae_id = $mId"; }
        
        // Se temos ambos, devem coincidir ambos. Se temos só um, usamos só esse.
        if (count($parentConds) > 0) {
            $sql .= " AND (" . implode(" AND ", $parentConds) . ")";
        }
        $sql .= " LIMIT 1";

        $res = $this->conn->query($sql);
        $foundId = null;
        if ($res && $res->num_rows > 0) {
            $row = $res->fetch_assoc();
            $foundId = (int)$row['id'];
        }

        if (strpos($first, 'Henrique') !== false) {
            $this->debugLog("findPersonByDetails: sqlNorm=$sqlNorm, normalizedEsc=$normalizedEsc, paiId=$paiId, maeId=$maeId. SQL: $sql. Found ID: " . ($foundId ?: 'NULL'));
        }

        if ($foundId) return $foundId;

        return null;
    }

    private function isInvalidName(string $name): bool {
        $norm = mb_strtolower(trim($name), 'UTF-8');
        // Blacklist de nomes que são frequentemente erros de shift nas colunas
        $blacklist = [
            'remelhe', 'vila cova', 'casal', 'barcelos', 'braga', 
            'vila c', 'v. c.', 'vila', 'cova'
        ];
        if (in_array($norm, $blacklist)) return true;
        
        // Se a string tem menos de 2 caracteres
        if (mb_strlen($norm) < 2) return true;
        
        return false;
    }

    private function getOrCreatePerson(string $rawName, string $genero, string $localNascimento, ?int $paiId = null, ?int $maeId = null): ?int {
        $parsed = $this->parseName($rawName);
        if (empty($parsed['nome'])) return null;
        if ($this->isInvalidName($parsed['nome'])) return null;

        $nome = $parsed['nome'];
        $alcunha = $parsed['alcunha'];
        $parsedSplit = $this->splitNomeApelido($nome);
        $first = $parsedSplit['nome'];
        $last = $parsedSplit['apelido'];

        $existingId = $this->findPersonByDetails($first, $last, $genero, $paiId, $maeId);
        if (strpos($first, 'Henrique') !== false) {
            $this->debugLog("getOrCreatePerson: rawName=$rawName, first=$first, last=$last, paiId=$paiId, maeId=$maeId, existingId=" . ($existingId ?: 'NULL'));
        }
        if ($existingId) {
            $updParts = [];
            if (!empty($genero)) {
                $updParts[] = "genero = COALESCE(NULLIF(genero, ''), '" . $this->conn->real_escape_string($genero) . "')";
            }
            if (!empty($last)) {
                $updParts[] = "apelido = IF(IFNULL(apelido, '') = '' OR LENGTH('" . $this->conn->real_escape_string($last) . "') > LENGTH(apelido), '" . $this->conn->real_escape_string($last) . "', apelido)";
            }
            if (!empty($localNascimento)) {
                $updParts[] = "local_nascimento = COALESCE(local_nascimento, '" . $this->conn->real_escape_string($localNascimento) . "')";
            }
            if (!empty($paiId)) {
                $updParts[] = "pai_id = COALESCE(pai_id, " . (int)$paiId . ")";
            }
            if (!empty($maeId)) {
                $updParts[] = "mae_id = COALESCE(mae_id, " . (int)$maeId . ")";
            }
            if (count($updParts) > 0) {
                $updSql = "UPDATE pessoas SET " . implode(", ", $updParts) . " WHERE id = " . $existingId;
                $this->conn->query($updSql);
            }
            return $existingId;
        }

        $uuid = $this->getNewUuid();
        $stmt = $this->conn->prepare("INSERT INTO pessoas (uuid, nome, apelido, alcunha, genero, local_nascimento, pai_id, mae_id, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)");
        if (!$stmt) throw new \Exception("Erro stmt getOrCreatePerson: " . $this->conn->error);
        $l = $localNascimento ?: null;
        $stmt->bind_param("ssssssii", $uuid, $first, $last, $alcunha, $genero, $l, $paiId, $maeId);
        $stmt->execute();
        $id = $stmt->insert_id;
        $stmt->close();
        return $id;
    }

    /**
     * Procurar se uma pessoa (pelo nome+género) já existe na BD e já tem pai_id/mae_id.
     * Retorna ['pai_id' => X, 'mae_id' => Y] ou null.
     * Prioridade: data+nomes avós match > data apenas > sem data > impossível.
     */
    private function findExistingParentIds(string $rawName, string $genero, ?int $anoBatismo = null, string $expectedGpFather = '', string $expectedGpMother = ''): ?array {
        $parsed = $this->parseName($rawName);
        if (empty($parsed['nome'])) return null;

        $expectedGpF = trim($this->parseName($expectedGpFather)['nome']);
        $expectedGpM = trim($this->parseName($expectedGpMother)['nome']);

        // CRITICAL FIX: If we have NO grandparent data to verify against, we MUST NOT guess!
        // Searching for a common name like "Ana Pereira" without grandparents will falsely match 
        // another "Ana Pereira" in the DB (e.g. married to someone else) and steal her lineage.
        // Deduplication without grandparents is safely handled by findCouple().
        if (empty($expectedGpF) && empty($expectedGpM)) {
            return null;
        }

        $fullName = trim($parsed['nome']);
        // MATCH FLEXÍVEL: normalizar nome e transformar em padrão LIKE
        $normalizedName = $this->normalizeForMatch($fullName);
        $likePattern = '%' . implode('%', explode(' ', $normalizedName)) . '%';
        $sqlNorm = $this->sqlNormalizeFullName("TRIM(CONCAT(p.nome, ' ', IFNULL(p.apelido,'')))");

        // Incluir nomes dos pais do candidato para verificação
        $stmt = $this->conn->prepare("
            SELECT p.id, p.pai_id, p.mae_id, p.data_nascimento,
                   CONCAT(IFNULL(gp.nome,''), ' ', IFNULL(gp.apelido,'')) as pai_nome,
                   CONCAT(IFNULL(gm.nome,''), ' ', IFNULL(gm.apelido,'')) as mae_nome
            FROM pessoas p
            LEFT JOIN pessoas gp ON p.pai_id = gp.id
            LEFT JOIN pessoas gm ON p.mae_id = gm.id
            WHERE (p.genero = ? OR IFNULL(p.genero,'') = '')
            AND $sqlNorm LIKE ?
            AND (p.pai_id IS NOT NULL AND p.pai_id != 0 OR p.mae_id IS NOT NULL AND p.mae_id != 0)
            ORDER BY p.id
        ");
        if (!$stmt) return null;
        $stmt->bind_param("ss", $genero, $likePattern);
        $stmt->execute();
        $resultSet = $stmt->get_result();

        // Normalizar nomes dos avós esperados para comparação rigorosa
        $normGpF = $this->normalizeForMatch($expectedGpF);
        $normGpM = $this->normalizeForMatch($expectedGpM);

        $bestMatch = null;
        $bestScore = 0; // 0=impossível, 1=sem data, 2=data ok, 3=data+nomes ok

        if (strpos($rawName, 'Henrique') !== false) {
            $this->debugLog("findExistingParentIds: rawName=$rawName, expectedGpF=$expectedGpFather, expectedGpM=$expectedGpMother");
        }

        while ($row = $resultSet->fetch_assoc()) {
            // Validação temporal
            $dateScore = 1; // default: sem data
            if ($anoBatismo && !empty($row['data_nascimento'])) {
                if (!$this->isAgeReasonable($row['data_nascimento'], $anoBatismo, $genero)) {
                    continue; // Impossível
                }
                $dateScore = 2;
            } else if ($anoBatismo && empty($row['data_nascimento'])) {
                $dateScore = 1;
            }

            // Verificação RIGOROSA de nomes dos avós (normalizado = normalizado)
            $patMatch = false;
            $patConflict = false;
            if (!empty($normGpF) && !empty($row['pai_nome'])) {
                $actualPai = $this->normalizeForMatch($row['pai_nome']);
                if (!empty($actualPai)) {
                    if ($actualPai === $normGpF) $patMatch = true;
                    else $patConflict = true;
                }
            }
            $matMatch = false;
            $matConflict = false;
            if (!empty($normGpM) && !empty($row['mae_nome'])) {
                $actualMae = $this->normalizeForMatch($row['mae_nome']);
                if (!empty($actualMae)) {
                    if ($actualMae === $normGpM) $matMatch = true;
                    else $matConflict = true;
                }
            }

            if ($patConflict || $matConflict) {
                continue; // CONFLITO! Rejeitar esta pessoa para evitar fusões incorretas
            }

            $namesMatch = $patMatch || $matMatch;
            $score = $namesMatch ? $dateScore + 1 : $dateScore; // +1 bonus se nomes coincidem

            if ($score > $bestScore) {
                $bestScore = $score;
                $bestMatch = $row;
                if ($score >= 3) break; // Data compatível + nomes coincidem = perfeito
            }
        }
        $stmt->close();

        if ($bestMatch) {
            return [
                'pai_id' => $bestMatch['pai_id'] ? (int)$bestMatch['pai_id'] : null,
                'mae_id' => $bestMatch['mae_id'] ? (int)$bestMatch['mae_id'] : null
            ];
        }
        return null;
    }

    /**
     * Inserir pessoa de forma verdadeiramente "cega" — cria SEMPRE uma nova pessoa.
     * NUNCA tenta fundir por nome individual — isso é perigoso em genealogia porque
     * nomes repetem-se entre gerações e famílias diferentes.
     * A deduplicação de avós é feita ANTES pelo findCouple() e findExistingParentIds().
     */
    private function insertPersonBlindly(string $rawName, string $genero, string $localNascimento): ?int {
        $parsed = $this->parseName($rawName);
        if (empty($parsed['nome'])) return null;

        $nome = $parsed['nome'];
        $alcunha = $parsed['alcunha'];
        // Usar splitNomeApelido para consistência com getOrCreatePerson
        $parsedSplit = $this->splitNomeApelido($nome);
        $first = $parsedSplit['nome'];
        $last = $parsedSplit['apelido'];

        $uuid = $this->getNewUuid();
        $l = $localNascimento ?: null;
        $stmt = $this->conn->prepare("INSERT INTO pessoas (uuid, nome, apelido, alcunha, genero, local_nascimento, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)");
        if (!$stmt) throw new \Exception("Erro stmt insertPersonBlindly: " . $this->conn->error);
        $stmt->bind_param("ssssss", $uuid, $first, $last, $alcunha, $genero, $l);
        $stmt->execute();
        $id = $stmt->insert_id;
        $stmt->close();
        return $id;
    }

    /**
     * Helper: Encontrar ou criar uma família para um casal (evita duplicados).
     */
    private function findOrCreateFamily(int $maridoId, int $esposaId): int {
        $stmt = $this->conn->prepare("SELECT id FROM familias WHERE marido_id = ? AND esposa_id = ? LIMIT 1");
        $stmt->bind_param("ii", $maridoId, $esposaId);
        $stmt->execute();
        $res = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if ($res) return (int)$res['id'];

        $uuid = $this->getNewUuid();
        $this->conn->query("INSERT INTO familias (uuid, marido_id, esposa_id) VALUES ('$uuid', $maridoId, $esposaId)");
        return $this->conn->insert_id;
    }

    /**
     * Avaliar a "qualidade" temporal de um casal em relação ao anoBatismo.
     * Retorna: 0=impossível, 1=incerto (sem datas), 2=confirmado (datas compatíveis)
     */
    private function scoreCoupleAge(?string $paiNasc, ?string $maeNasc, ?int $anoBatismo): int {
        if (!$anoBatismo) return 1;
        $paiHasDate = !empty($paiNasc);
        $maeHasDate = !empty($maeNasc);
        if ($paiHasDate && !$this->isAgeReasonable($paiNasc, $anoBatismo, 'M')) return 0;
        if ($maeHasDate && !$this->isAgeReasonable($maeNasc, $anoBatismo, 'F')) return 0;
        if ($paiHasDate || $maeHasDate) return 2;
        return 1;
    }

    /**
     * Procurar casal existente pelo nome do pai e da mãe.
     * Prioridade: data+nomes avós match > data apenas > sem data > impossível.
     */
    private function findCouple(string $nomePai, string $nomeMae, ?int $anoBatismo = null, string $expectedGpFather = '', string $expectedGpMother = '', ?string $childName = null, string $expectedGmFather = '', string $expectedGmMother = ''): ?array {
        if (empty($nomePai) || empty($nomeMae)) return null;

        // MATCH FLEXÍVEL: usar LIKE
        $likePai = '%' . implode('%', explode(' ', $this->normalizeForMatch($nomePai))) . '%';
        $likeMae = '%' . implode('%', explode(' ', $this->normalizeForMatch($nomeMae))) . '%';
        $normPaiEsc = $this->conn->real_escape_string($likePai);
        $normMaeEsc = $this->conn->real_escape_string($likeMae);

        $sqlNormPm = $this->sqlNormalizeFullName("TRIM(CONCAT(pm.nome, ' ', IFNULL(pm.apelido, '')))");
        $sqlNormPe = $this->sqlNormalizeFullName("TRIM(CONCAT(pe.nome, ' ', IFNULL(pe.apelido, '')))");
        $sqlNormPpai = $this->sqlNormalizeFullName("TRIM(CONCAT(p_pai.nome, ' ', IFNULL(p_pai.apelido,'')))");
        $sqlNormPmae = $this->sqlNormalizeFullName("TRIM(CONCAT(p_mae.nome, ' ', IFNULL(p_mae.apelido,'')))");

        // Três estratégias de busca com match FLEXÍVEL normalizado + JOINs para avós paternos E maternos
        $queries = [
            "SELECT f.id as familia_id, f.marido_id, f.esposa_id,
                    pm.data_nascimento as pai_nasc, pe.data_nascimento as mae_nasc,
                    CONCAT(IFNULL(gp.nome,''), ' ', IFNULL(gp.apelido,'')) as avo_nome,
                    CONCAT(IFNULL(gm.nome,''), ' ', IFNULL(gm.apelido,'')) as ava_nome,
                    CONCAT(IFNULL(gmp.nome,''), ' ', IFNULL(gmp.apelido,'')) as avo_mat_nome,
                    CONCAT(IFNULL(gmm.nome,''), ' ', IFNULL(gmm.apelido,'')) as ava_mat_nome
             FROM familias f
             JOIN pessoas pm ON f.marido_id = pm.id
             LEFT JOIN pessoas gp ON pm.pai_id = gp.id
             LEFT JOIN pessoas gm ON pm.mae_id = gm.id
             JOIN pessoas pe ON f.esposa_id = pe.id
             LEFT JOIN pessoas gmp ON pe.pai_id = gmp.id
             LEFT JOIN pessoas gmm ON pe.mae_id = gmm.id
             WHERE $sqlNormPm LIKE '$normPaiEsc'
               AND $sqlNormPe LIKE '$normMaeEsc'
             ORDER BY f.id",
             
            "SELECT 0 as familia_id, pm.id as marido_id, pe.id as esposa_id,
                    pm.data_nascimento as pai_nasc, pe.data_nascimento as mae_nasc,
                    CONCAT(IFNULL(gp.nome,''), ' ', IFNULL(gp.apelido,'')) as avo_nome,
                    CONCAT(IFNULL(gm.nome,''), ' ', IFNULL(gm.apelido,'')) as ava_nome,
                    CONCAT(IFNULL(gmp.nome,''), ' ', IFNULL(gmp.apelido,'')) as avo_mat_nome,
                    CONCAT(IFNULL(gmm.nome,''), ' ', IFNULL(gmm.apelido,'')) as ava_mat_nome
             FROM pessoas pm
             LEFT JOIN pessoas gp ON pm.pai_id = gp.id
             LEFT JOIN pessoas gm ON pm.mae_id = gm.id
             JOIN pessoas pe ON pm.conjuge_id = pe.id
             LEFT JOIN pessoas gmp ON pe.pai_id = gmp.id
             LEFT JOIN pessoas gmm ON pe.mae_id = gmm.id
             WHERE (pm.genero = 'M' OR IFNULL(pm.genero,'') = '') AND (pe.genero = 'F' OR IFNULL(pe.genero,'') = '')
               AND $sqlNormPm LIKE '$normPaiEsc'
               AND $sqlNormPe LIKE '$normMaeEsc'
             ORDER BY pm.id",
             
            "SELECT 0 as familia_id, p_pai.id as marido_id, p_mae.id as esposa_id,
                    p_pai.data_nascimento as pai_nasc, p_mae.data_nascimento as mae_nasc,
                    CONCAT(IFNULL(gp.nome,''), ' ', IFNULL(gp.apelido,'')) as avo_nome,
                    CONCAT(IFNULL(gm.nome,''), ' ', IFNULL(gm.apelido,'')) as ava_nome,
                    CONCAT(IFNULL(gmp.nome,''), ' ', IFNULL(gmp.apelido,'')) as avo_mat_nome,
                    CONCAT(IFNULL(gmm.nome,''), ' ', IFNULL(gmm.apelido,'')) as ava_mat_nome
             FROM pessoas filho
             JOIN pessoas p_pai ON filho.pai_id = p_pai.id
             LEFT JOIN pessoas gp ON p_pai.pai_id = gp.id
             LEFT JOIN pessoas gm ON p_pai.mae_id = gm.id
             JOIN pessoas p_mae ON filho.mae_id = p_mae.id
             LEFT JOIN pessoas gmp ON p_mae.pai_id = gmp.id
             LEFT JOIN pessoas gmm ON p_mae.mae_id = gmm.id
             WHERE (p_pai.genero = 'M' OR IFNULL(p_pai.genero,'') = '') AND (p_mae.genero = 'F' OR IFNULL(p_mae.genero,'') = '')
               AND $sqlNormPpai LIKE '$normPaiEsc'
               AND $sqlNormPmae LIKE '$normMaeEsc'
             ORDER BY p_pai.id"
        ];

        // Normalizar avós paternos esperados
        $expectedGpF = trim($this->parseName($expectedGpFather)['nome']);
        $expectedGpM = trim($this->parseName($expectedGpMother)['nome']);
        $normGpF = $this->normalizeForMatch($expectedGpF);
        $normGpM = $this->normalizeForMatch($expectedGpM);

        // Normalizar avós maternos esperados
        $expectedGmF = trim($this->parseName($expectedGmFather)['nome']);
        $expectedGmM = trim($this->parseName($expectedGmMother)['nome']);
        $normGmF = $this->normalizeForMatch($expectedGmF);
        $normGmM = $this->normalizeForMatch($expectedGmM);

        $bestMatch = null;
        $bestScore = 0; // 0=impossível, 1=sem data, 2=data ok, 3+=data+avós ok

        foreach ($queries as $sql) {
            $resObj = $this->conn->query($sql);
            if (!$resObj) continue;
            while ($row = $resObj->fetch_assoc()) {
                $dateScore = $this->scoreCoupleAge($row['pai_nasc'], $row['mae_nasc'], $anoBatismo);
                if ($dateScore === 0) continue; // Impossível
                
                // ── Verificação de avós PATERNOS (pais do marido) ──
                $patMatch = false;
                $patConflict = false;
                if (!empty($normGpF) && !empty($row['avo_nome'])) {
                    $actualAvoPat = $this->normalizeForMatch($row['avo_nome']);
                    if (!empty($actualAvoPat)) {
                        if ($actualAvoPat === $normGpF) $patMatch = true;
                        else $patConflict = true;
                    }
                }
                if (!$patMatch && !$patConflict && !empty($normGpM) && !empty($row['ava_nome'])) {
                    $actualAvaPat = $this->normalizeForMatch($row['ava_nome']);
                    if (!empty($actualAvaPat)) {
                        if ($actualAvaPat === $normGpM) $patMatch = true;
                        else $patConflict = true;
                    }
                }

                // ── Verificação de avós MATERNOS (pais da esposa) ──
                $matMatch = false;
                $matConflict = false;
                $avoMatNome = $row['avo_mat_nome'] ?? '';
                $avaMatNome = $row['ava_mat_nome'] ?? '';
                if (!empty($normGmF) && !empty($avoMatNome)) {
                    $actualAvoMat = $this->normalizeForMatch($avoMatNome);
                    if (!empty($actualAvoMat)) {
                        if ($actualAvoMat === $normGmF) $matMatch = true;
                        else $matConflict = true;
                    }
                }
                if (!$matMatch && !$matConflict && !empty($normGmM) && !empty($avaMatNome)) {
                    $actualAvaMat = $this->normalizeForMatch($avaMatNome);
                    if (!empty($actualAvaMat)) {
                        if ($actualAvaMat === $normGmM) $matMatch = true;
                        else $matConflict = true;
                    }
                }

                // CONFLITO: se os avós do candidato SÃO DIFERENTES dos esperados → pessoa errada!
                if ($patConflict || $matConflict) continue;
                
                $gpBonus = ($patMatch ? 1 : 0) + ($matMatch ? 1 : 0);
                $score = $dateScore + $gpBonus;

                if ($score > $bestScore) {
                    $bestScore = $score;
                    $bestMatch = $row;
                }
                if ($score >= 4) break; // Combinação perfeita (data + avós pat + avós mat)
            }
            if ($bestScore >= 4) break; // Não precisa fallbacks se achar o perfeito
        }

        if (!$bestMatch) return null;

        $maridoId = (int)$bestMatch['marido_id'];
        $esposaId = (int)$bestMatch['esposa_id'];
        $familiaId = !empty($bestMatch['familia_id']) ? (int)$bestMatch['familia_id'] : $this->findOrCreateFamily($maridoId, $esposaId);
        
        $result = ['familia_id' => $familiaId, 'marido_id' => $maridoId, 'esposa_id' => $esposaId];
        if (!empty($bestMatch['update_marido_name'])) $result['update_marido_name'] = true;
        if (!empty($bestMatch['update_esposa_name'])) $result['update_esposa_name'] = true;

        return $result;
    }

    private function findCoupleByGrandparentsOptimized(string $nomePai, string $nomeMae, string $avoPat, string $avaPat, string $avoMat, string $avaMat, ?int $anoBatismo = null): ?array {
        $ap = $this->parseName($avoPat)['nome'];
        $apv = $this->parseName($avaPat)['nome'];
        $am = $this->parseName($avoMat)['nome'];
        $amv = $this->parseName($avaMat)['nome'];

        $contPat = (!empty($ap) ? 1 : 0) + (!empty($apv) ? 1 : 0);
        $contMat = (!empty($am) ? 1 : 0) + (!empty($amv) ? 1 : 0);
        if ($contPat === 0 || $contMat === 0) return null;

        // MATCH FLEXÍVEL: usar LIKE
        $n_pp = !empty($ap) ? $this->conn->real_escape_string('%' . implode('%', explode(' ', $this->normalizeForMatch(trim($ap)))) . '%') : "";
        $n_pm = !empty($apv) ? $this->conn->real_escape_string('%' . implode('%', explode(' ', $this->normalizeForMatch(trim($apv)))) . '%') : "";
        $n_mp = !empty($am) ? $this->conn->real_escape_string('%' . implode('%', explode(' ', $this->normalizeForMatch(trim($am)))) . '%') : "";
        $n_mm = !empty($amv) ? $this->conn->real_escape_string('%' . implode('%', explode(' ', $this->normalizeForMatch(trim($amv)))) . '%') : "";

        $pFullName = trim($this->parseName($nomePai)['nome']);
        $mFullName = trim($this->parseName($nomeMae)['nome']);
        $likePai = '%' . implode('%', explode(' ', $this->normalizeForMatch($pFullName))) . '%';
        $likeMae = '%' . implode('%', explode(' ', $this->normalizeForMatch($mFullName))) . '%';
        $normPai = $this->conn->real_escape_string($likePai);
        $normMae = $this->conn->real_escape_string($likeMae);

        $sqlNorm = function(string $alias) { return $this->sqlNormalizeFullName("TRIM(CONCAT($alias.nome, ' ', IFNULL($alias.apelido,'')))"); };

        $sql = "
            SELECT f.id as familia_id, f.marido_id, f.esposa_id,
                   pm.data_nascimento as pai_nasc, pe.data_nascimento as mae_nasc
            FROM familias f
            JOIN pessoas pm ON f.marido_id = pm.id
            LEFT JOIN pessoas pm_pai ON pm.pai_id = pm_pai.id
            LEFT JOIN pessoas pm_mae ON pm.mae_id = pm_mae.id
            JOIN pessoas pe ON f.esposa_id = pe.id
            LEFT JOIN pessoas pe_pai ON pe.pai_id = pe_pai.id
            LEFT JOIN pessoas pe_mae ON pe.mae_id = pe_mae.id
            WHERE 
                ( ('$n_pp' = '' OR {$sqlNorm('pm_pai')} LIKE '$n_pp') ) AND
                ( ('$n_pm' = '' OR {$sqlNorm('pm_mae')} LIKE '$n_pm') ) AND
                ( ('$n_mp' = '' OR {$sqlNorm('pe_pai')} LIKE '$n_mp') ) AND
                ( ('$n_mm' = '' OR {$sqlNorm('pe_mae')} LIKE '$n_mm') ) AND
                ({$sqlNorm('pm')} LIKE '$normPai') AND
                ({$sqlNorm('pe')} LIKE '$normMae')
            ORDER BY f.id
        ";
        $resObj = $this->conn->query($sql);
        if (!$resObj) return null;

        $bestMatch = null;
        $bestScore = 0;

        while ($row = $resObj->fetch_assoc()) {
            $score = $this->scoreCoupleAge($row['pai_nasc'], $row['mae_nasc'], $anoBatismo);
            if ($score === 0) continue;
            if ($score > $bestScore) {
                $bestScore = $score;
                $bestMatch = $row;
            }
            if ($score === 2) break;
        }

        if (!$bestMatch) return null;
        return ['familia_id' => $bestMatch['familia_id'], 'marido_id' => (int)$bestMatch['marido_id'], 'esposa_id' => (int)$bestMatch['esposa_id']];
    }

    private function getNewUuid(): string {
        $r = $this->conn->query("SELECT UUID() as u");
        if ($r && $row = $r->fetch_assoc()) return $row['u'];
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x', mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0x0fff) | 0x4000, mt_rand(0, 0x3fff) | 0x8000, mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff));
    }

    private function updateOrAddChild(?int $familiaId, ?int $paiId, ?int $maeId, string $rawName, string $genero, string $dataBatismo, string $localResidence, string $notas, ?string $dataFalecimento = null, ?string $causaMorte = null): int {
        $parsed = $this->parseName($rawName);
        $nomeCriança = $parsed['nome'];
        
        $parsedSplit = $this->splitNomeApelido($nomeCriança);
        $first = $parsedSplit['nome'];
        $last = $parsedSplit['apelido'];

        // MATCH FLEXÍVEL: usar LIKE
        $fullName = trim($first . " " . $last);
        $normalizedChild = $this->normalizeForMatch($fullName);
        $likePatternChild = '%' . implode('%', explode(' ', $normalizedChild)) . '%';
        $sqlNormChild = $this->sqlNormalizeFullName("TRIM(CONCAT(p.nome, ' ', IFNULL(p.apelido, '')))");
        
        // 1. TENTATIVA 1: Match Flexível pelo Nome na mesma família
        $stmt = $this->conn->prepare("
            SELECT p.id 
            FROM pessoas p 
            JOIN familias_membros fm ON p.id = fm.pessoa_id
            WHERE fm.familia_id = ? AND $sqlNormChild LIKE ?
            LIMIT 1
        ");
        $res = null;
        if ($familiaId && $stmt) {
            $stmt->bind_param("is", $familiaId, $likePatternChild);
            $stmt->execute();
            $resObj = $stmt->get_result();
            if ($resObj) $res = $resObj->fetch_assoc();
            $stmt->close();
        }

        if ($res && isset($res['id'])) {
            $childId = $res['id'];
            
            $updates = [];
            $types = "";
            $params = [];
            
            if(!empty($dataBatismo)) {
                // Usar COALESCE para NÃO sobrescrever uma data de nascimento já existente
                $updates[] = "data_nascimento = COALESCE(data_nascimento, ?)";
                $types .= "s";
                $params[] = $dataBatismo;
            }
            
            if ($paiId) {
                $updates[] = "pai_id = COALESCE(pai_id, ?)";
                $types .= "i";
                $params[] = $paiId;
            }
            if ($maeId) {
                $updates[] = "mae_id = COALESCE(mae_id, ?)";
                $types .= "i";
                $params[] = $maeId;
            }
            if ($notas) {
                $updates[] = "notas = CONCAT(IFNULL(notas,''), '\n', ?)";
                $types .= "s";
                $params[] = $notas;
            }
            if ($dataFalecimento) {
                $updates[] = "data_falecimento = COALESCE(NULLIF(data_falecimento, ''), ?)";
                $types .= "s";
                $params[] = $dataFalecimento;
            }
            if ($causaMorte) {
                $updates[] = "causa_morte = COALESCE(NULLIF(causa_morte, ''), ?)";
                $types .= "s";
                $params[] = $causaMorte;
            }
            if ($genero) {
                $updates[] = "genero = COALESCE(NULLIF(genero, ''), ?)";
                $types .= "s";
                $params[] = $genero;
            }

            if (count($updates) > 0) {
                $sqlUpd = "UPDATE pessoas SET " . implode(", ", $updates) . " WHERE id = ?";
                $types .= "i";
                $params[] = $childId;
                
                $upd = $this->conn->prepare($sqlUpd);
                if ($upd) {
                    $upd->bind_param($types, ...$params);
                    $upd->execute();
                    $upd->close();
                }
            }
            return $childId;
        } else {
            // Global search fallback (e.g., if child was already created bottom-up as a father previously)
            // Batismos do not specify child gender, so pass null.
            $existingId = $this->findPersonByDetails($first, $last, null, $paiId, $maeId);
            
            if ($existingId) {
                $childId = $existingId;
                $upd = $this->conn->prepare("UPDATE pessoas SET genero = COALESCE(NULLIF(genero, ''), ?), data_nascimento = COALESCE(NULLIF(data_nascimento, ''), ?), pai_id = COALESCE(pai_id, ?), mae_id = COALESCE(mae_id, ?), data_falecimento = COALESCE(NULLIF(data_falecimento, ''), ?), causa_morte = COALESCE(NULLIF(causa_morte, ''), ?) WHERE id = ?");
                if ($upd) {
                    $upd->bind_param("ssiiisi", $genero, $dataBatismo, $paiId, $maeId, $dataFalecimento, $causaMorte, $childId);
                    $upd->execute();
                    $upd->close();
                }
            } else {
                // FALLBACK CRÍTICO: Procurar "pais órfãos" — pessoas que já existem como
                // pai/mãe na tabela familias mas que não têm os seus próprios pais definidos.
                // Isto acontece quando os filhos de uma pessoa são importados ANTES do seu
                // próprio registo de batismo (ex: Manuel criado como pai em 1954, mas o batismo
                // dele é de 1923 — nessa altura ele não tinha pai_id/mae_id e findPersonByDetails falha).
                //
                // SEGURANÇA: Match NORMALIZADO do nome completo para tolerar preposições
                // mas não aceitar nomes com palavras extra.
                $normalizedOrphan = $this->normalizeForMatch(trim($first . " " . $last));
                $sqlNormOrphan = $this->sqlNormalizeFullName("TRIM(CONCAT(p.nome, ' ', IFNULL(p.apelido,'')))");
                $orphanStmt = $this->conn->prepare("
                     SELECT DISTINCT p.id FROM pessoas p
                     JOIN familias f ON (p.id = f.marido_id OR p.id = f.esposa_id)
                     WHERE $sqlNormOrphan = ?
                       AND (p.pai_id IS NULL OR p.pai_id = 0)
                       AND (p.mae_id IS NULL OR p.mae_id = 0)
                       AND (p.data_nascimento IS NULL OR p.data_nascimento = '')
                ");
                $orphanId = null;
                if ($orphanStmt) {
                    $orphanStmt->bind_param("s", $normalizedOrphan);
                    $orphanStmt->execute();
                    $orphanRes = $orphanStmt->get_result();
                    $orphanIds = [];
                    while ($row = $orphanRes->fetch_assoc()) {
                        $orphanIds[] = (int)$row['id'];
                    }
                    $orphanStmt->close();
                    if (count($orphanIds) === 1) {
                        $orphanId = $orphanIds[0];
                    }
                }

                if ($orphanId) {
                    $childId = $orphanId;
                    $upd = $this->conn->prepare("UPDATE pessoas SET genero = COALESCE(NULLIF(genero, ''), ?), data_nascimento = COALESCE(NULLIF(data_nascimento, ''), ?), pai_id = COALESCE(pai_id, ?), mae_id = COALESCE(mae_id, ?), local_nascimento = COALESCE(NULLIF(local_nascimento, ''), ?), data_falecimento = COALESCE(NULLIF(data_falecimento, ''), ?), causa_morte = COALESCE(NULLIF(causa_morte, ''), ?) WHERE id = ?");
                    if ($upd) {
                        $localR = $localResidence ?: null;
                        $upd->bind_param("ssiisssi", $genero, $dataBatismo, $paiId, $maeId, $localR, $dataFalecimento, $causaMorte, $childId);
                        $upd->execute();
                        $upd->close();
                    }
                } else {
                    $uuid = $this->getNewUuid();
                    $alcunha = $parsed['alcunha'];
                    $ins = $this->conn->prepare("INSERT INTO pessoas (uuid, nome, apelido, alcunha, genero, data_nascimento, local_nascimento, pai_id, mae_id, notas, data_falecimento, causa_morte, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)");
                    if (!$ins) throw new \Exception("Erro ao preparar query pessoa: " . $this->conn->error);
                    $ins->bind_param("sssssssiisss", $uuid, $first, $last, $alcunha, $genero, $dataBatismo, $localResidence, $paiId, $maeId, $notas, $dataFalecimento, $causaMorte);
                    $ins->execute();
                    $childId = $ins->insert_id;
                    $ins->close();
                }
            }

            // Link to family
            $l = $this->conn->prepare("INSERT IGNORE INTO familias_membros (familia_id, pessoa_id, papel) VALUES (?, ?, 'filho')");
            if ($l && $familiaId) {
                $l->bind_param("ii", $familiaId, $childId);
                $l->execute();
                $l->close();
            }

            return $childId;
        }
    }

    private function injectGrandparentsIfMissing(int $targetId, string $avoName, string $avoNat, string $avaName, string $avaNat, bool $isPaternal) {
        if (!$targetId || (empty($avoName) && empty($avaName))) return;

        // Verify if target already has grandparents set
        $q = $this->conn->prepare("SELECT pai_id, mae_id FROM pessoas WHERE id = ?");
        $q->bind_param("i", $targetId);
        $q->execute();
        $p = $q->get_result()->fetch_assoc();
        $q->close();

        $c_pai = $p['pai_id'] ?? 0;
        $c_mae = $p['mae_id'] ?? 0;

        $newPaiId = null;
        $newMaeId = null;

        // If father doesn't exist but data was provided
        if (!$c_pai && !empty($avoName)) {
            $newPaiId = $this->getOrCreatePerson($avoName, 'M', $avoNat);
            $this->conn->query("UPDATE pessoas SET pai_id = {$newPaiId} WHERE id = {$targetId}");
        } else {
            $newPaiId = $c_pai;
        }

        // If mother doesn't exist but data was provided
        if (!$c_mae && !empty($avaName)) {
            $newMaeId = $this->getOrCreatePerson($avaName, 'F', $avaNat);
            $this->conn->query("UPDATE pessoas SET mae_id = {$newMaeId} WHERE id = {$targetId}");
        } else {
            $newMaeId = $c_mae;
        }

        // Create marriage/familias for the grandparents if they are newly tracked
        if ($newPaiId && $newMaeId && (!$c_pai || !$c_mae)) {
            $this->findOrCreateFamily((int)$newPaiId, (int)$newMaeId);
        }
    }

    public function importarLote(array $linhas): array {
        $resultados = ['processados' => 0, 'inseridos' => 0, 'atualizados' => 0, 'erros' => 0, 'irmaos_unidos_avos' => 0];

        foreach ($linhas as $idx => $row) {
            if (count($row) < 19) continue;

            $d_ano      = $row[0];
            $d_dia      = $row[1];
            $d_mes      = $row[2];
            $crianca    = $row[3];
            $gen_raw    = mb_strtoupper(trim($row[4]));
            $pai        = $row[5];
            $nat_pai    = $row[6];
            $mae        = $row[7];
            $nat_mae    = $row[8];
            $residencia = $row[9];
            $avo_pat    = $row[10];
            $nat_avo_pat= $row[11];
            $ava_pat    = $row[12];
            $nat_ava_pat= $row[13];
            $avo_mat    = $row[14];
            $nat_avo_mat= $row[15];
            $ava_mat    = $row[16];
            $nat_ava_mat= $row[17];
            $notas      = $row[18];
            $str_falecimento = $row[19] ?? '';
            $causa_morte = $row[20] ?? '';

            $genero_crianca = '';
            if ($gen_raw === 'H' || $gen_raw === 'MASCULINO') {
                $genero_crianca = 'M';
            } else if ($gen_raw === 'M' || $gen_raw === 'MULHER' || $gen_raw === 'F' || $gen_raw === 'FEMININO') {
                $genero_crianca = 'F';
            }

            if (empty(trim($crianca))) continue;

            $dataBatismo = $this->parseDate($d_ano, $d_dia, $d_mes);
            
            $dataFalecimento = null;
            if (!empty(trim($str_falecimento))) {
                $parts = explode('/', trim($str_falecimento));
                if (count($parts) === 3) {
                    $d = str_pad(trim($parts[0]), 2, '0', STR_PAD_LEFT);
                    $m = str_pad(trim($parts[1]), 2, '0', STR_PAD_LEFT);
                    $y = trim($parts[2]);
                    $dataFalecimento = "$y-$m-$d";
                }
            }

            // Extrair ano do batismo para validação temporal nas funções de pesquisa
            $anoBatismo = !empty(trim($d_ano)) ? (int)trim($d_ano) : null;

            $this->conn->begin_transaction();
            try {
                // 0. Pré-verificação: se o pai/mãe já existem na BD com avós ligados
                //    (de uma sync anterior), reutilizamos esses IDs em vez de criar novos.
                $existingPaiParents = !empty($pai) ? $this->findExistingParentIds($pai, 'M', $anoBatismo, (string)$avo_pat, (string)$ava_pat) : null;
                $existingMaeParents = !empty($mae) ? $this->findExistingParentIds($mae, 'F', $anoBatismo, (string)$avo_mat, (string)$ava_mat) : null;

                // 1. Injetar/Localizar Avós Paternos
                $avo_pat_id = null;
                $ava_pat_id = null;
                if (!empty($avo_pat) || !empty($ava_pat)) {
                    // Tentar 1a: o pai já tem avós ligados de uma sync anterior?
                    if ($existingPaiParents && ($existingPaiParents['pai_id'] || $existingPaiParents['mae_id'])) {
                        $avo_pat_id = $existingPaiParents['pai_id'];
                        $ava_pat_id = $existingPaiParents['mae_id'];
                    } else {
                        // Tentar 1b: o casal de avós já existe como família?
                        $famAvoP = $this->findCouple($avo_pat, $ava_pat);
                        if ($famAvoP) {
                            $avo_pat_id = $famAvoP['marido_id'];
                            $ava_pat_id = $famAvoP['esposa_id'];
                        } else {
                            // Tentar 1c: criar avós de raiz (só na primeira sync)
                            if (!empty($avo_pat)) {
                                $avo_pat_id = $this->insertPersonBlindly($avo_pat, 'M', $nat_avo_pat);
                            }
                            if (!empty($ava_pat)) {
                                $ava_pat_id = $this->insertPersonBlindly($ava_pat, 'F', $nat_ava_pat);
                            }
                            if ($avo_pat_id && $ava_pat_id) {
                                $this->findOrCreateFamily((int)$avo_pat_id, (int)$ava_pat_id);
                            }
                        }
                    }
                }

                // 2. Injetar/Localizar Avós Maternos
                $avo_mat_id = null;
                $ava_mat_id = null;
                if (!empty($avo_mat) || !empty($ava_mat)) {
                    // Tentar 2a: a mãe já tem avós ligados?
                    if ($existingMaeParents && ($existingMaeParents['pai_id'] || $existingMaeParents['mae_id'])) {
                        $avo_mat_id = $existingMaeParents['pai_id'];
                        $ava_mat_id = $existingMaeParents['mae_id'];
                    } else {
                        // Tentar 2b: o casal de avós já existe como família?
                        $famAvoM = $this->findCouple($avo_mat, $ava_mat);
                        if ($famAvoM) {
                            $avo_mat_id = $famAvoM['marido_id'];
                            $ava_mat_id = $famAvoM['esposa_id'];
                        } else {
                            if (!empty($avo_mat)) {
                                $avo_mat_id = $this->insertPersonBlindly($avo_mat, 'M', $nat_avo_mat);
                            }
                            if (!empty($ava_mat)) {
                                $ava_mat_id = $this->insertPersonBlindly($ava_mat, 'F', $nat_ava_mat);
                            }
                            if ($avo_mat_id && $ava_mat_id) {
                                $this->findOrCreateFamily((int)$avo_mat_id, (int)$ava_mat_id);
                            }
                        }
                    }
                }

                // 3. Procurar Casal Principal (com validação temporal e verificação de avós)
                $familia = $this->findCouple($pai, $mae, $anoBatismo, (string)$avo_pat, (string)$ava_pat, $crianca, (string)$avo_mat, (string)$ava_mat);
                
                // Se a família foi encontrada por contexto e precisamos atualizar os nomes
                if ($familia) {
                    if (!empty($familia['update_marido_name']) && !empty(trim($pai))) {
                        $pParsed = $this->parseName($pai);
                        if (!empty($pParsed['nome'])) {
                            $stmtUpd = $this->conn->prepare("UPDATE pessoas SET nome = ?, apelido = ? WHERE id = ?");
                            $ap = $pParsed['apelido'] ?: null;
                            $stmtUpd->bind_param("ssi", $pParsed['nome'], $ap, $familia['marido_id']);
                            $stmtUpd->execute();
                            $stmtUpd->close();
                        }
                    }
                    if (!empty($familia['update_esposa_name']) && !empty(trim($mae))) {
                        $mParsed = $this->parseName($mae);
                        if (!empty($mParsed['nome'])) {
                            $stmtUpd = $this->conn->prepare("UPDATE pessoas SET nome = ?, apelido = ? WHERE id = ?");
                            $ap = $mParsed['apelido'] ?: null;
                            $stmtUpd->bind_param("ssi", $mParsed['nome'], $ap, $familia['esposa_id']);
                            $stmtUpd->execute();
                            $stmtUpd->close();
                        }
                    }
                }
                
                if (!$familia) {
                    $familiaAvos = $this->findCoupleByGrandparentsOptimized($pai, $mae, $avo_pat, $ava_pat, $avo_mat, $ava_mat, $anoBatismo);
                    if ($familiaAvos) {
                        $familia = $familiaAvos;
                        $resultados['irmaos_unidos_avos']++;
                    }
                }

                // VALIDAÇÃO CRUZADA: Se findCouple encontrou um casal MAS temos avós confirmados
                // (de findExistingParentIds), verificar que o pai encontrado tem os mesmos avós.
                // Isto evita que António 2733 (sem data, avós X) seja confundido com António 3320 (1874, avós Y).
                if ($familia && $avo_pat_id) {
                    $checkP = $this->conn->prepare("SELECT pai_id FROM pessoas WHERE id = ?");
                    $checkP->bind_param("i", $familia['marido_id']);
                    $checkP->execute();
                    $checkRow = $checkP->get_result()->fetch_assoc();
                    $checkP->close();
                    if ($checkRow && !empty($checkRow['pai_id']) && (int)$checkRow['pai_id'] !== (int)$avo_pat_id) {
                        // O pai encontrado por findCouple tem avós paternos DIFERENTES dos confirmados → pessoa errada!
                        $familia = null;
                    }
                }
                // VALIDAÇÃO CRUZADA MATERNA: verificar que a mãe encontrada tem os mesmos avós maternos.
                if ($familia && $avo_mat_id) {
                    $checkM = $this->conn->prepare("SELECT pai_id FROM pessoas WHERE id = ?");
                    $checkM->bind_param("i", $familia['esposa_id']);
                    $checkM->execute();
                    $checkRowM = $checkM->get_result()->fetch_assoc();
                    $checkM->close();
                    if ($checkRowM && !empty($checkRowM['pai_id']) && (int)$checkRowM['pai_id'] !== (int)$avo_mat_id) {
                        // A mãe encontrada por findCouple tem avós maternos DIFERENTES dos confirmados → pessoa errada!
                        $familia = null;
                    }
                }

                $paiId = null;
                $maeId = null;
                $familiaId = null;

                if ($familia) {
                    $familiaId = $familia['familia_id'];
                    $paiId = $familia['marido_id'];
                    $maeId = $familia['esposa_id'];
                    
                    // Se a família existe, mas os pais não tinham avós, associamos agora
                    if ($paiId && ($avo_pat_id || $ava_pat_id)) {
                        $this->conn->query("UPDATE pessoas SET pai_id = COALESCE(NULLIF(pai_id, 0), " . ($avo_pat_id ?: 'NULL') . "), mae_id = COALESCE(NULLIF(mae_id, 0), " . ($ava_pat_id ?: 'NULL') . ") WHERE id = $paiId");
                    }
                    if ($maeId && ($avo_mat_id || $ava_mat_id)) {
                        $this->conn->query("UPDATE pessoas SET pai_id = COALESCE(NULLIF(pai_id, 0), " . ($avo_mat_id ?: 'NULL') . "), mae_id = COALESCE(NULLIF(mae_id, 0), " . ($ava_mat_id ?: 'NULL') . ") WHERE id = $maeId");
                    }
                } else {
                    // Aqui usamos o getOrCreatePerson que vai testar deduplicação se os avós(pais deles) forem providenciados!
                    $paiId = $this->getOrCreatePerson($pai, 'M', $nat_pai, $avo_pat_id, $ava_pat_id);
                    $maeId = $this->getOrCreatePerson($mae, 'F', $nat_mae, $avo_mat_id, $ava_mat_id);
                    
                    // Link to Familias (usando findOrCreateFamily para evitar duplicados)
                    if ($paiId && $maeId) {
                        $familiaId = $this->findOrCreateFamily((int)$paiId, (int)$maeId);
                    }

                    if ($paiId && $maeId) {
                        $this->conn->query("UPDATE pessoas SET conjuge_id = {$maeId} WHERE id = {$paiId}");
                        $this->conn->query("UPDATE pessoas SET conjuge_id = {$paiId} WHERE id = {$maeId}");
                    }
                }

                // 4. Injetar Filhos 
                $this->updateOrAddChild($familiaId, $paiId, $maeId, $crianca, $genero_crianca, $dataBatismo, $residencia, $notas, $dataFalecimento, $causa_morte);

                $this->conn->commit();
                $resultados['processados']++;
            } catch (\Exception $e) {
                $this->conn->rollback();
                $resultados['erros']++;
                error_log("Import Error on row $idx: " . $e->getMessage());
            }
        }

        return $resultados;
    }
}
