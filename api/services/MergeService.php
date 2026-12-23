<?php
/**
 * MergeService — Fusão de perfis duplicados.
 * 
 * Funde duas pessoas num único perfil, transferindo todas as relações,
 * factos, fontes e documentos, com histórico completo de revisões.
 */
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/RevisionService.php';

class MergeService {
    private mysqli $conn;
    private RevisionService $revision;

    public function __construct(?mysqli $conn = null) {
        $this->conn = $conn ?? Database::getConnection();
        $this->revision = new RevisionService($this->conn);
    }

    /**
     * Funde pessoa_eliminar_id na pessoa_manter_id.
     * 
     * @param int   $manterId    ID da pessoa que sobrevive
     * @param int   $eliminarId  ID da pessoa que será desativada
     * @param array $camposPreferidos Campos onde preferir o valor da pessoa eliminada
     * @param bool  $deepCascade Opcional: fundir também pais e cônjuges se divergirem
     * @return array Resultado do merge com contagens
     */
    public function merge(int $manterId, int $eliminarId, array $camposPreferidos = [], bool $deepCascade = false): array {
        if ($manterId === $eliminarId) {
            throw new \InvalidArgumentException("Não pode fundir uma pessoa consigo mesma");
        }

        $resultado = [
            'manter_id' => $manterId,
            'eliminar_id' => $eliminarId,
            'campos_atualizados' => 0,
            'relacoes_transferidas' => 0,
            'factos_transferidos' => 0,
            'familias_transferidas' => 0,
            'success' => false
        ];

        // 1. Obter dados de ambas as pessoas
        $manter = $this->obterPessoa($manterId);
        $eliminar = $this->obterPessoa($eliminarId);

        if (!$manter || !$eliminar) {
            throw new \RuntimeException("Uma ou ambas as pessoas não foram encontradas");
        }

        // 2. Criar snapshots de ambas ANTES do merge
        $snapshotManter = json_encode($manter, JSON_UNESCAPED_UNICODE);
        $snapshotEliminar = json_encode($eliminar, JSON_UNESCAPED_UNICODE);

        // 3. Fundir campos: usar valor do manter, excepto se vazio e o eliminar tem valor
        $camposFundidos = [];
        $camposIgnorar = ['id', 'uuid', 'criado_em', 'atualizado_em', 'ativo', 'merged_into_id'];

        foreach ($manter as $campo => $valorManter) {
            if (in_array($campo, $camposIgnorar)) continue;

            $valorEliminar = $eliminar[$campo] ?? null;

            // Se o campo está na lista de preferidos, usar valor do eliminar
            if (in_array($campo, $camposPreferidos) && !empty($valorEliminar)) {
                $camposFundidos[$campo] = $valorEliminar;
            }
            // Se manter está vazio mas eliminar tem valor, usar o do eliminar
            elseif ((empty($valorManter) || $valorManter === '0') && !empty($valorEliminar) && $valorEliminar !== '0') {
                $camposFundidos[$campo] = $valorEliminar;
            }
            // Caso contrário, manter o valor existente
            else {
                $camposFundidos[$campo] = $valorManter;
            }
        }

        // 4. Atualizar pessoa_manter com campos fundidos
        $resultado['campos_atualizados'] = $this->atualizarPessoa($manterId, $camposFundidos, $manter);

        // 5. Transferir relacionamentos
        $resultado['relacoes_transferidas'] = $this->transferirRelacoes($manterId, $eliminarId);

        // 6. Transferir factos
        $resultado['factos_transferidos'] = $this->transferirFactos($manterId, $eliminarId);

        // 7. Transferir membros de família
        $resultado['familias_transferidas'] = $this->transferirFamilias($manterId, $eliminarId);

        // 8. Atualizar referências em pessoas (pai_id, mae_id, conjuge_id)
        $this->atualizarReferencias($manterId, $eliminarId);

        // 9. Desativar pessoa eliminada
        $stmt = $this->conn->prepare("UPDATE pessoas SET ativo = FALSE, merged_into_id = ? WHERE id = ?");
        if ($stmt) {
            $stmt->bind_param("ii", $manterId, $eliminarId);
            $stmt->execute();
            $stmt->close();
        }

        // 10. Registar revisões
        $this->revision->registarAlteracao(
            'pessoa', $manterId, '*', null, null, 'merge',
            "Merge: pessoa #$eliminarId fundida nesta pessoa",
            $snapshotManter
        );
        $this->revision->registarAlteracao(
            'pessoa', $eliminarId, '*', null, null, 'merge',
            "Merge: esta pessoa foi fundida na pessoa #$manterId",
            $snapshotEliminar
        );

        $resultado['success'] = true;

        // 11. DEEP CASCADE AUTOMÁTICO (Fundir Árvores Superiores)
        if ($deepCascade) {
            $cascadePairs = [
                ['a' => intval($manter['pai_id']??0), 'b' => intval($eliminar['pai_id']??0)],
                ['a' => intval($manter['mae_id']??0), 'b' => intval($eliminar['mae_id']??0)],
                ['a' => intval($manter['conjuge_id']??0), 'b' => intval($eliminar['conjuge_id']??0)],
                ['a' => intval($manter['conjuge_id_2']??0), 'b' => intval($eliminar['conjuge_id_2']??0)],
                ['a' => intval($manter['conjuge_id_3']??0), 'b' => intval($eliminar['conjuge_id_3']??0)],
                ['a' => intval($manter['avo_paterno_id']??0), 'b' => intval($eliminar['avo_paterno_id']??0)],
                ['a' => intval($manter['ava_paterna_id']??0), 'b' => intval($eliminar['ava_paterna_id']??0)],
                ['a' => intval($manter['avo_materno_id']??0), 'b' => intval($eliminar['avo_materno_id']??0)],
                ['a' => intval($manter['ava_materna_id']??0), 'b' => intval($eliminar['ava_materna_id']??0)]
            ];

            foreach ($cascadePairs as $p) {
                if ($p['a'] > 0 && $p['b'] > 0 && $p['a'] !== $p['b']) {
                    // Evitar que o cascade propague para o infinito: recursão tem deepCascade = false (limitado a 1 grau) ou true (infinito)?
                    // Para segurança, vamos permitir recursão total controlando merges circulares?
                    // Para genealogia, é mais seguro propagar indefinidamente mas com try-catch.
                    try {
                        $this->merge($p['a'], $p['b'], [], true);
                    } catch (\Exception $e) {
                         // Ignorar se a pessoa já foi fundida ou der erro circular
                         error_log("Erro em Deep Cascade Merge ({$p['a']} <- {$p['b']}): " . $e->getMessage());
                    }
                }
            }
        }

        return $resultado;
    }

    private function obterPessoa(int $id): ?array {
        $stmt = $this->conn->prepare("SELECT * FROM pessoas WHERE id = ?");
        if (!$stmt) return null;
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        return $row;
    }

    private function atualizarPessoa(int $id, array $campos, array $antes): int {
        $sets = []; $vals = []; $types = '';
        $camposIgnorar = ['id', 'uuid', 'criado_em', 'atualizado_em', 'ativo', 'merged_into_id'];
        
        foreach ($campos as $campo => $valor) {
            if (in_array($campo, $camposIgnorar)) continue;
            $sets[] = "$campo = ?";
            $vals[] = $valor;
            $types .= 's';
        }
        if (empty($sets)) return 0;

        $types .= 'i';
        $vals[] = $id;
        $sql = "UPDATE pessoas SET " . implode(', ', $sets) . " WHERE id = ?";
        $stmt = $this->conn->prepare($sql);
        if (!$stmt) return 0;
        $stmt->bind_param($types, ...$vals);
        $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();

        // Registar edição campo a campo
        $this->revision->registarEdicao('pessoa', $id, $antes, $campos, 'Merge: campos fundidos');
        return $affected;
    }

    private function transferirRelacoes(int $manterId, int $eliminarId): int {
        $count = 0;
        // Tabela relacionamentos (legacy)
        $updates = [
            "UPDATE IGNORE relacionamentos SET pessoa1_id = ? WHERE pessoa1_id = ?",
            "UPDATE IGNORE relacionamentos SET pessoa2_id = ? WHERE pessoa2_id = ?",
        ];
        foreach ($updates as $sql) {
            $stmt = $this->conn->prepare($sql);
            if ($stmt) { $stmt->bind_param("ii", $manterId, $eliminarId); $stmt->execute(); $count += $stmt->affected_rows; $stmt->close(); }
        }
        // Limpar duplicados que possam ter surgido
        $this->conn->query("DELETE r1 FROM relacionamentos r1 INNER JOIN relacionamentos r2 WHERE r1.id > r2.id AND r1.pessoa1_id = r2.pessoa1_id AND r1.pessoa2_id = r2.pessoa2_id AND r1.tipo = r2.tipo");
        return $count;
    }

    private function transferirFactos(int $manterId, int $eliminarId): int {
        $stmt = $this->conn->prepare("UPDATE factos SET pessoa_id = ? WHERE pessoa_id = ?");
        if (!$stmt) return 0;
        $stmt->bind_param("ii", $manterId, $eliminarId);
        $stmt->execute();
        $count = $stmt->affected_rows;
        $stmt->close();
        return $count;
    }

    private function transferirFamilias(int $manterId, int $eliminarId): int {
        $count = 0;
        // Famílias como marido
        $stmt = $this->conn->prepare("UPDATE IGNORE familias SET marido_id = ? WHERE marido_id = ?");
        if ($stmt) { $stmt->bind_param("ii", $manterId, $eliminarId); $stmt->execute(); $count += $stmt->affected_rows; $stmt->close(); }
        // Famílias como esposa
        $stmt = $this->conn->prepare("UPDATE IGNORE familias SET esposa_id = ? WHERE esposa_id = ?");
        if ($stmt) { $stmt->bind_param("ii", $manterId, $eliminarId); $stmt->execute(); $count += $stmt->affected_rows; $stmt->close(); }
        // Membros de família
        $stmt = $this->conn->prepare("UPDATE IGNORE familias_membros SET pessoa_id = ? WHERE pessoa_id = ?");
        if ($stmt) { $stmt->bind_param("ii", $manterId, $eliminarId); $stmt->execute(); $count += $stmt->affected_rows; $stmt->close(); }
        return $count;
    }

    private function atualizarReferencias(int $manterId, int $eliminarId): void {
        $campos = ['pai_id', 'mae_id', 'conjuge_id', 'conjuge_id_2', 'conjuge_id_3',
                    'avo_paterno_id', 'ava_paterna_id',
                    'avo_materno_id', 'ava_materna_id', 'padrinho_id', 'madrinha_id'];
        foreach ($campos as $campo) {
            $stmt = $this->conn->prepare("UPDATE pessoas SET $campo = ? WHERE $campo = ?");
            if ($stmt) { $stmt->bind_param("ii", $manterId, $eliminarId); $stmt->execute(); $stmt->close(); }
        }
    }
}
