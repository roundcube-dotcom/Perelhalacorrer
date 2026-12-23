<?php
/**
 * RevisionService — Controlo de Alterações para todas as entidades.
 * 
 * Cada CREATE, UPDATE, DELETE em qualquer entidade (pessoa, familia, facto, fonte)
 * é registado com snapshot do estado anterior, permitindo reversão completa.
 */

require_once __DIR__ . '/Database.php';

class RevisionService {

    private mysqli $conn;

    public function __construct(?mysqli $conn = null) {
        $this->conn = $conn ?? Database::getConnection();
    }

    // ─── Tabelas e Colunas por Tipo de Entidade ───

    private function getTableForType(string $tipo): string {
        return match($tipo) {
            'pessoa' => 'pessoas',
            'familia' => 'familias',
            'facto' => 'factos',
            'fonte' => 'fontes',
            'relacionamento' => 'relacionamentos',
            default => throw new InvalidArgumentException("Tipo de entidade desconhecido: $tipo")
        };
    }

    // ─── Snapshot ───

    /**
     * Captura o estado actual completo de uma entidade como JSON.
     */
    public function criarSnapshot(string $entidadeTipo, int $entidadeId): ?string {
        $tabela = $this->getTableForType($entidadeTipo);
        $stmt = $this->conn->prepare("SELECT * FROM $tabela WHERE id = ?");
        if (!$stmt) return null;

        $stmt->bind_param("i", $entidadeId);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result->fetch_assoc();
        $stmt->close();

        return $row ? json_encode($row, JSON_UNESCAPED_UNICODE) : null;
    }

    // ─── Registar Alteração ───

    /**
     * Regista uma alteração individual de um campo.
     * 
     * @param string $entidadeTipo pessoa|familia|facto|fonte|relacionamento
     * @param int    $entidadeId   ID da entidade
     * @param string $campo        Nome do campo alterado (ou '*' para criação/eliminação)
     * @param mixed  $valorAnterior Valor antes da alteração
     * @param mixed  $valorNovo    Valor depois da alteração
     * @param string $acao         criar|editar|eliminar|merge|reverter
     * @param string $motivo       Opcional — razão da alteração
     * @param string $snapshotJson Opcional — snapshot completo antes da alteração
     */
    public function registarAlteracao(
        string $entidadeTipo,
        int $entidadeId,
        string $campo,
        $valorAnterior,
        $valorNovo,
        string $acao,
        ?string $motivo = null,
        ?string $snapshotJson = null
    ): int {
        $stmt = $this->conn->prepare(
            "INSERT INTO revisoes (entidade_tipo, entidade_id, campo, valor_anterior, valor_novo, acao, usuario, motivo, snapshot_json)
             VALUES (?, ?, ?, ?, ?, ?, 'admin', ?, ?)"
        );

        if (!$stmt) {
            throw new RuntimeException("Erro ao preparar query de revisão: " . $this->conn->error);
        }

        $valorAnteriorStr = $valorAnterior !== null ? (string)$valorAnterior : null;
        $valorNovoStr = $valorNovo !== null ? (string)$valorNovo : null;

        $stmt->bind_param(
            "sissssss",
            $entidadeTipo,
            $entidadeId,
            $campo,
            $valorAnteriorStr,
            $valorNovoStr,
            $acao,
            $motivo,
            $snapshotJson
        );

        $stmt->execute();
        $insertId = $this->conn->insert_id;
        $stmt->close();

        return $insertId;
    }

    /**
     * Regista a criação de uma entidade (snapshot do estado após criação).
     */
    public function registarCriacao(string $entidadeTipo, int $entidadeId, ?string $motivo = null): int {
        $snapshot = $this->criarSnapshot($entidadeTipo, $entidadeId);
        return $this->registarAlteracao($entidadeTipo, $entidadeId, '*', null, null, 'criar', $motivo, $snapshot);
    }

    /**
     * Compara dois arrays (antes e depois) e regista cada campo alterado.
     * 
     * @return int Número de campos alterados
     */
    public function registarEdicao(string $entidadeTipo, int $entidadeId, array $antes, array $depois, ?string $motivo = null): int {
        $snapshot = json_encode($antes, JSON_UNESCAPED_UNICODE);
        $camposAlterados = 0;

        foreach ($depois as $campo => $valorNovo) {
            $valorAnterior = $antes[$campo] ?? null;

            // Normalizar para comparação
            $va = ($valorAnterior === null || $valorAnterior === '' || $valorAnterior === 0) ? null : (string)$valorAnterior;
            $vn = ($valorNovo === null || $valorNovo === '' || $valorNovo === 0) ? null : (string)$valorNovo;

            if ($va !== $vn) {
                // Só incluir snapshot no primeiro campo alterado
                $this->registarAlteracao(
                    $entidadeTipo,
                    $entidadeId,
                    $campo,
                    $valorAnterior,
                    $valorNovo,
                    'editar',
                    $motivo,
                    $camposAlterados === 0 ? $snapshot : null
                );
                $camposAlterados++;
            }
        }

        return $camposAlterados;
    }

    /**
     * Regista a eliminação de uma entidade (snapshot antes da eliminação).
     */
    public function registarEliminacao(string $entidadeTipo, int $entidadeId, ?string $motivo = null): int {
        $snapshot = $this->criarSnapshot($entidadeTipo, $entidadeId);
        return $this->registarAlteracao($entidadeTipo, $entidadeId, '*', null, null, 'eliminar', $motivo, $snapshot);
    }

    // ─── Consultas ───

    /**
     * Obtém o histórico de revisões para uma entidade.
     */
    public function obterHistorico(string $entidadeTipo, int $entidadeId, int $limite = 100, int $offset = 0): array {
        $stmt = $this->conn->prepare(
            "SELECT id, entidade_tipo, entidade_id, campo, valor_anterior, valor_novo, acao, usuario, motivo, data_revisao
             FROM revisoes
             WHERE entidade_tipo = ? AND entidade_id = ?
             ORDER BY data_revisao DESC
             LIMIT ? OFFSET ?"
        );

        if (!$stmt) return [];

        $stmt->bind_param("siii", $entidadeTipo, $entidadeId, $limite, $offset);
        $stmt->execute();
        $result = $stmt->get_result();

        $revisoes = [];
        while ($row = $result->fetch_assoc()) {
            $revisoes[] = $row;
        }
        $stmt->close();

        return $revisoes;
    }

    /**
     * Obtém revisões recentes de todas as entidades (para dashboard admin).
     */
    public function obterRevisoeRecentes(int $limite = 50): array {
        $stmt = $this->conn->prepare(
            "SELECT r.*, 
                    CASE 
                      WHEN r.entidade_tipo = 'pessoa' THEN (SELECT CONCAT(nome, ' ', COALESCE(apelido, '')) FROM pessoas WHERE id = r.entidade_id)
                      ELSE NULL
                    END AS entidade_nome
             FROM revisoes r
             ORDER BY r.data_revisao DESC
             LIMIT ?"
        );

        if (!$stmt) return [];

        $stmt->bind_param("i", $limite);
        $stmt->execute();
        $result = $stmt->get_result();

        $revisoes = [];
        while ($row = $result->fetch_assoc()) {
            $revisoes[] = $row;
        }
        $stmt->close();

        return $revisoes;
    }

    /**
     * Obtém uma revisão completa (incluindo snapshot) pelo ID.
     */
    public function obterRevisao(int $revisaoId): ?array {
        $stmt = $this->conn->prepare("SELECT * FROM revisoes WHERE id = ?");
        if (!$stmt) return null;

        $stmt->bind_param("i", $revisaoId);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result->fetch_assoc();
        $stmt->close();

        return $row ?: null;
    }

    // ─── Reversão ───

    /**
     * Reverte uma entidade ao estado capturado no snapshot de uma revisão.
     * 
     * @param int $revisaoId ID da revisão cujo snapshot será usado
     * @return bool Sucesso
     */
    public function reverter(int $revisaoId): bool {
        // 1. Obter a revisão alvo
        $revisao = $this->obterRevisao($revisaoId);
        if (!$revisao || empty($revisao['snapshot_json'])) {
            throw new RuntimeException("Revisão $revisaoId não encontrada ou sem snapshot");
        }

        $entidadeTipo = $revisao['entidade_tipo'];
        $entidadeId = $revisao['entidade_id'];
        $snapshot = json_decode($revisao['snapshot_json'], true);

        if (!$snapshot || !is_array($snapshot)) {
            throw new RuntimeException("Snapshot inválido na revisão $revisaoId");
        }

        $tabela = $this->getTableForType($entidadeTipo);

        // 2. Capturar snapshot do estado ATUAL (antes da reversão)
        $snapshotAtual = $this->criarSnapshot($entidadeTipo, $entidadeId);

        // 3. Construir UPDATE com os valores do snapshot
        $campos = [];
        $tipos = '';
        $valores = [];

        foreach ($snapshot as $campo => $valor) {
            if ($campo === 'id' || $campo === 'criado_em') continue; // Não reverter PK nem timestamp de criação
            $campos[] = "$campo = ?";
            $tipos .= 's'; // Tratar tudo como string (MySQL faz coerção)
            $valores[] = $valor;
        }

        if (empty($campos)) {
            throw new RuntimeException("Nenhum campo para reverter");
        }

        // Adicionar WHERE id = ?
        $tipos .= 'i';
        $valores[] = $entidadeId;

        $sql = "UPDATE $tabela SET " . implode(', ', $campos) . " WHERE id = ?";
        $stmt = $this->conn->prepare($sql);

        if (!$stmt) {
            throw new RuntimeException("Erro ao preparar reversão: " . $this->conn->error);
        }

        $stmt->bind_param($tipos, ...$valores);
        $success = $stmt->execute();
        $stmt->close();

        // 4. Registar a reversão como nova revisão
        if ($success) {
            $this->registarAlteracao(
                $entidadeTipo,
                $entidadeId,
                '*',
                null,
                null,
                'reverter',
                "Revertido para estado da revisão #$revisaoId",
                $snapshotAtual
            );
        }

        return $success;
    }

    /**
     * Obtém um diff legível entre o snapshot da revisão e o estado actual.
     */
    public function obterDiff(int $revisaoId): array {
        $revisao = $this->obterRevisao($revisaoId);
        if (!$revisao) return [];

        $entidadeTipo = $revisao['entidade_tipo'];
        $entidadeId = $revisao['entidade_id'];

        // Estado actual
        $snapshotAtual = $this->criarSnapshot($entidadeTipo, $entidadeId);
        $estadoAtual = $snapshotAtual ? json_decode($snapshotAtual, true) : [];

        // Estado da revisão
        $estadoRevisao = $revisao['snapshot_json'] ? json_decode($revisao['snapshot_json'], true) : [];

        if (empty($estadoRevisao)) {
            // Se não há snapshot, usar os campos individuais da revisão
            return [
                [
                    'campo' => $revisao['campo'],
                    'valor_revisao' => $revisao['valor_anterior'],
                    'valor_atual' => $revisao['valor_novo'],
                    'alterado' => true
                ]
            ];
        }

        $diff = [];
        $todosCampos = array_unique(array_merge(array_keys($estadoRevisao), array_keys($estadoAtual)));

        foreach ($todosCampos as $campo) {
            if ($campo === 'id' || $campo === 'criado_em' || $campo === 'atualizado_em') continue;

            $valRevisao = $estadoRevisao[$campo] ?? null;
            $valAtual = $estadoAtual[$campo] ?? null;

            $diff[] = [
                'campo' => $campo,
                'valor_revisao' => $valRevisao,
                'valor_atual' => $valAtual,
                'alterado' => (string)$valRevisao !== (string)$valAtual
            ];
        }

        return $diff;
    }
}
