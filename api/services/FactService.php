<?php
/**
 * FactService — Gestão de Factos (eventos de vida) e Fontes documentais.
 */
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/RevisionService.php';

class FactService {
    private mysqli $conn;
    private RevisionService $revision;

    public function __construct(?mysqli $conn = null) {
        $this->conn = $conn ?? Database::getConnection();
        $this->revision = new RevisionService($this->conn);
    }

    // ─── FACTOS ───

    public function obterFactosPorPessoa(int $pessoaId): array {
        $stmt = $this->conn->prepare(
            "SELECT f.*, GROUP_CONCAT(ff.fonte_id) AS fonte_ids
             FROM factos f
             LEFT JOIN facto_fontes ff ON ff.facto_id = f.id
             WHERE f.pessoa_id = ?
             GROUP BY f.id
             ORDER BY f.data_facto"
        );
        if (!$stmt) return [];
        $stmt->bind_param("i", $pessoaId);
        $stmt->execute();
        $result = $stmt->get_result();
        $factos = [];
        while ($row = $result->fetch_assoc()) {
            if ($row['detalhes_json']) $row['detalhes'] = json_decode($row['detalhes_json'], true);
            if ($row['fonte_ids']) $row['fonte_ids'] = explode(',', $row['fonte_ids']);
            else $row['fonte_ids'] = [];
            $factos[] = $row;
        }
        $stmt->close();
        return $factos;
    }

    public function obterFactosPorFamilia(int $familiaId): array {
        $stmt = $this->conn->prepare("SELECT * FROM factos WHERE familia_id = ? ORDER BY data_facto");
        if (!$stmt) return [];
        $stmt->bind_param("i", $familiaId);
        $stmt->execute();
        $result = $stmt->get_result();
        $factos = [];
        while ($row = $result->fetch_assoc()) {
            if ($row['detalhes_json']) $row['detalhes'] = json_decode($row['detalhes_json'], true);
            $factos[] = $row;
        }
        $stmt->close();
        return $factos;
    }

    public function criarFacto(array $dados): int {
        $stmt = $this->conn->prepare(
            "INSERT INTO factos (pessoa_id, familia_id, tipo, data_facto, data_facto_texto, local_facto, descricao, detalhes_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        );
        if (!$stmt) throw new \RuntimeException("Erro ao criar facto: " . $this->conn->error);

        $pessoaId = $dados['pessoa_id'] ?? null;
        $familiaId = $dados['familia_id'] ?? null;
        $tipo = $dados['tipo'];
        $dataFacto = $dados['data_facto'] ?? null;
        $dataTexto = $dados['data_facto_texto'] ?? null;
        $local = $dados['local_facto'] ?? null;
        $desc = $dados['descricao'] ?? null;
        $detJson = isset($dados['detalhes']) ? json_encode($dados['detalhes'], JSON_UNESCAPED_UNICODE) : null;

        $stmt->bind_param("iissssss", $pessoaId, $familiaId, $tipo, $dataFacto, $dataTexto, $local, $desc, $detJson);
        $stmt->execute();
        $id = $this->conn->insert_id;
        $stmt->close();

        $this->revision->registarCriacao('facto', $id);

        // Ligar fontes se fornecidas
        if (!empty($dados['fonte_ids'])) {
            foreach ($dados['fonte_ids'] as $fonteId) {
                $this->ligarFonte($id, intval($fonteId), $dados['citacao'] ?? null);
            }
        }

        return $id;
    }

    public function atualizarFacto(int $id, array $dados): bool {
        $antes = $this->obterFacto($id);
        if (!$antes) return false;

        $stmt = $this->conn->prepare(
            "UPDATE factos SET pessoa_id=?, familia_id=?, tipo=?, data_facto=?, data_facto_texto=?, local_facto=?, descricao=?, detalhes_json=? WHERE id=?"
        );
        if (!$stmt) return false;

        $pessoaId = $dados['pessoa_id'] ?? $antes['pessoa_id'];
        $familiaId = $dados['familia_id'] ?? $antes['familia_id'];
        $tipo = $dados['tipo'] ?? $antes['tipo'];
        $dataFacto = $dados['data_facto'] ?? $antes['data_facto'];
        $dataTexto = $dados['data_facto_texto'] ?? $antes['data_facto_texto'];
        $local = $dados['local_facto'] ?? $antes['local_facto'];
        $desc = $dados['descricao'] ?? $antes['descricao'];
        $detJson = isset($dados['detalhes']) ? json_encode($dados['detalhes'], JSON_UNESCAPED_UNICODE) : $antes['detalhes_json'];

        $stmt->bind_param("iissssssi", $pessoaId, $familiaId, $tipo, $dataFacto, $dataTexto, $local, $desc, $detJson, $id);
        $ok = $stmt->execute();
        $stmt->close();

        if ($ok) $this->revision->registarEdicao('facto', $id, $antes, $dados);
        return $ok;
    }

    public function eliminarFacto(int $id): bool {
        $this->revision->registarEliminacao('facto', $id);
        $stmt = $this->conn->prepare("DELETE FROM factos WHERE id = ?");
        if (!$stmt) return false;
        $stmt->bind_param("i", $id);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }

    private function obterFacto(int $id): ?array {
        $stmt = $this->conn->prepare("SELECT * FROM factos WHERE id = ?");
        if (!$stmt) return null;
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        return $row;
    }

    // ─── FONTES ───

    public function obterTodasFontes(): array {
        $result = $this->conn->query("SELECT * FROM fontes ORDER BY titulo");
        $fontes = [];
        while ($row = $result->fetch_assoc()) $fontes[] = $row;
        return $fontes;
    }

    public function criarFonte(array $dados): int {
        $stmt = $this->conn->prepare("INSERT INTO fontes (titulo, tipo, referencia, url, notas) VALUES (?, ?, ?, ?, ?)");
        if (!$stmt) throw new \RuntimeException("Erro ao criar fonte: " . $this->conn->error);
        $titulo = $dados['titulo'];
        $tipo = $dados['tipo'] ?? 'outro';
        $ref = $dados['referencia'] ?? null;
        $url = $dados['url'] ?? null;
        $notas = $dados['notas'] ?? null;
        $stmt->bind_param("sssss", $titulo, $tipo, $ref, $url, $notas);
        $stmt->execute();
        $id = $this->conn->insert_id;
        $stmt->close();
        $this->revision->registarCriacao('fonte', $id);
        return $id;
    }

    public function atualizarFonte(int $id, array $dados): bool {
        $antes = $this->obterFonte($id);
        if (!$antes) return false;
        $stmt = $this->conn->prepare("UPDATE fontes SET titulo=?, tipo=?, referencia=?, url=?, notas=? WHERE id=?");
        if (!$stmt) return false;
        $titulo = $dados['titulo'] ?? $antes['titulo'];
        $tipo = $dados['tipo'] ?? $antes['tipo'];
        $ref = $dados['referencia'] ?? $antes['referencia'];
        $url = $dados['url'] ?? $antes['url'];
        $notas = $dados['notas'] ?? $antes['notas'];
        $stmt->bind_param("sssssi", $titulo, $tipo, $ref, $url, $notas, $id);
        $ok = $stmt->execute();
        $stmt->close();
        if ($ok) $this->revision->registarEdicao('fonte', $id, $antes, $dados);
        return $ok;
    }

    public function eliminarFonte(int $id): bool {
        $this->revision->registarEliminacao('fonte', $id);
        $stmt = $this->conn->prepare("DELETE FROM fontes WHERE id = ?");
        if (!$stmt) return false;
        $stmt->bind_param("i", $id);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }

    private function obterFonte(int $id): ?array {
        $stmt = $this->conn->prepare("SELECT * FROM fontes WHERE id = ?");
        if (!$stmt) return null;
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        return $row;
    }

    public function ligarFonte(int $factoId, int $fonteId, ?string $citacao = null): bool {
        $stmt = $this->conn->prepare("INSERT IGNORE INTO facto_fontes (facto_id, fonte_id, citacao) VALUES (?, ?, ?)");
        if (!$stmt) return false;
        $stmt->bind_param("iis", $factoId, $fonteId, $citacao);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }

    public function desligarFonte(int $factoId, int $fonteId): bool {
        $stmt = $this->conn->prepare("DELETE FROM facto_fontes WHERE facto_id = ? AND fonte_id = ?");
        if (!$stmt) return false;
        $stmt->bind_param("ii", $factoId, $fonteId);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }

    public function obterFontesPorFacto(int $factoId): array {
        $stmt = $this->conn->prepare(
            "SELECT f.*, ff.citacao FROM fontes f JOIN facto_fontes ff ON ff.fonte_id = f.id WHERE ff.facto_id = ?"
        );
        if (!$stmt) return [];
        $stmt->bind_param("i", $factoId);
        $stmt->execute();
        $result = $stmt->get_result();
        $fontes = [];
        while ($row = $result->fetch_assoc()) $fontes[] = $row;
        $stmt->close();
        return $fontes;
    }

    // ─── FAMILIAS ───

    public function obterFamiliasPorPessoa(int $pessoaId): array {
        $stmt = $this->conn->prepare(
            "SELECT f.*, 
                    m.nome AS marido_nome, m.apelido AS marido_apelido,
                    e.nome AS esposa_nome, e.apelido AS esposa_apelido
             FROM familias f
             LEFT JOIN pessoas m ON m.id = f.marido_id
             LEFT JOIN pessoas e ON e.id = f.esposa_id
             WHERE f.marido_id = ? OR f.esposa_id = ?
             ORDER BY f.data_casamento"
        );
        if (!$stmt) return [];
        $stmt->bind_param("ii", $pessoaId, $pessoaId);
        $stmt->execute();
        $result = $stmt->get_result();
        $fams = [];
        while ($row = $result->fetch_assoc()) {
            // Adicionar filhos
            $row['filhos'] = $this->obterMembrosFamilia($row['id']);
            $fams[] = $row;
        }
        $stmt->close();
        return $fams;
    }

    public function obterMembrosFamilia(int $familiaId): array {
        $stmt = $this->conn->prepare(
            "SELECT fm.*, p.nome, p.apelido, p.genero, p.data_nascimento
             FROM familias_membros fm
             JOIN pessoas p ON p.id = fm.pessoa_id
             WHERE fm.familia_id = ?
             ORDER BY fm.ordem_nascimento, p.data_nascimento"
        );
        if (!$stmt) return [];
        $stmt->bind_param("i", $familiaId);
        $stmt->execute();
        $result = $stmt->get_result();
        $membros = [];
        while ($row = $result->fetch_assoc()) $membros[] = $row;
        $stmt->close();
        return $membros;
    }

    public function criarFamilia(array $dados): int {
        $stmt = $this->conn->prepare(
            "INSERT INTO familias (uuid, marido_id, esposa_id, tipo, data_casamento, local_casamento, notas) VALUES (UUID(), ?, ?, ?, ?, ?, ?)"
        );
        if (!$stmt) throw new \RuntimeException("Erro ao criar família: " . $this->conn->error);
        $mId = $dados['marido_id'] ?? null;
        $eId = $dados['esposa_id'] ?? null;
        $tipo = $dados['tipo'] ?? 'casamento';
        $data = $dados['data_casamento'] ?? null;
        $local = $dados['local_casamento'] ?? null;
        $notas = $dados['notas'] ?? null;
        $stmt->bind_param("iissss", $mId, $eId, $tipo, $data, $local, $notas);
        $stmt->execute();
        $id = $this->conn->insert_id;
        $stmt->close();
        $this->revision->registarCriacao('familia', $id);
        return $id;
    }

    public function atualizarFamilia(int $id, array $dados): bool {
        $stmt = $this->conn->prepare(
            "UPDATE familias SET marido_id=?, esposa_id=?, tipo=?, data_casamento=?, local_casamento=?, notas=? WHERE id=?"
        );
        if (!$stmt) return false;
        $mId = $dados['marido_id'] ?? null;
        $eId = $dados['esposa_id'] ?? null;
        $tipo = $dados['tipo'] ?? 'casamento';
        $data = $dados['data_casamento'] ?? null;
        $local = $dados['local_casamento'] ?? null;
        $notas = $dados['notas'] ?? null;
        $stmt->bind_param("iissssi", $mId, $eId, $tipo, $data, $local, $notas, $id);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }

    public function eliminarFamilia(int $id): bool {
        $stmt = $this->conn->prepare("DELETE FROM familias WHERE id = ?");
        if (!$stmt) return false;
        $stmt->bind_param("i", $id);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }
}
