<?php
/**
 * GedcomExporter — Exporta a base de dados para GEDCOM 5.5.1
 * 
 * GEDCOM (Genealogical Data Communication) é o formato standard
 * suportado por Ancestry, FamilySearch, MyHeritage, MacFamilyTree, etc.
 */
require_once __DIR__ . '/Database.php';

class GedcomExporter {
    private mysqli $conn;
    private array $pessoas = [];
    private array $familias = [];
    private array $famMembros = [];

    public function __construct(?mysqli $conn = null) {
        $this->conn = $conn ?? Database::getConnection();
    }

    /**
     * Gera o ficheiro GEDCOM 5.5.1 completo e retorna como string.
     */
    public function exportar(): string {
        $this->carregarDados();

        $lines = [];

        // ── HEAD ──────────────────────────────────────────────────────────────
        $lines[] = '0 HEAD';
        $lines[] = '1 SOUR perelhalhistoria.pt';
        $lines[] = '2 NAME Perelhal Historia e Genealogia';
        $lines[] = '2 VERS 2.0';
        $lines[] = '1 DATE ' . strtoupper(date('d M Y'));
        $lines[] = '1 CHAR UTF-8';
        $lines[] = '1 GEDC';
        $lines[] = '2 VERS 5.5.1';
        $lines[] = '2 FORM LINEAGE-LINKED';
        $lines[] = '1 LANG Portuguese';
        $lines[] = '1 SUBM @U1@';
        $lines[] = '0 @U1@ SUBM';
        $lines[] = '1 NAME Administrador Perelhal';
        $lines[] = '1 WWW https://www.perelhalhistoria.pt';

        // ── INDIVIDUALS (INDI) ────────────────────────────────────────────────
        foreach ($this->pessoas as $p) {
            if (!empty($p['ativo']) && $p['ativo'] == 0) continue; // Ignorar perfis desativados

            $xref = '@I' . $p['id'] . '@';
            $lines[] = "0 {$xref} INDI";

            // Nome
            $nome  = $this->escGedcom($p['nome'] ?? '');
            $sobr  = $this->escGedcom($p['apelido'] ?? '');
            if ($sobr) {
                $lines[] = "1 NAME {$nome} /{$sobr}/";
                $lines[] = "2 GIVN {$nome}";
                $lines[] = "2 SURN {$sobr}";
            } else {
                $lines[] = "1 NAME {$nome}";
                $lines[] = "2 GIVN {$nome}";
            }
            if (!empty($p['alcunha'])) {
                $lines[] = '2 NICK ' . $this->escGedcom($p['alcunha']);
            }

            // Sexo
            $sexo = strtoupper($p['genero'] ?? 'U');
            if ($sexo === 'M' || $sexo === 'F') {
                $lines[] = "1 SEX {$sexo}";
            }

            // Nascimento
            if (!empty($p['data_nascimento']) || !empty($p['local_nascimento'])) {
                $lines[] = '1 BIRT';
                if (!empty($p['data_nascimento'])) $lines[] = '2 DATE ' . $this->fmtDate($p['data_nascimento']);
                if (!empty($p['local_nascimento'])) $lines[] = '2 PLAC ' . $this->escGedcom($p['local_nascimento']);
            }

            // Batismo
            if (!empty($p['data_batismo'])) {
                $lines[] = '1 BAPM';
                $lines[] = '2 DATE ' . $this->fmtDate($p['data_batismo']);
            }

            // Óbito
            if (!empty($p['data_falecimento']) || !empty($p['local_falecimento'])) {
                $lines[] = '1 DEAT';
                if (!empty($p['data_falecimento'])) $lines[] = '2 DATE ' . $this->fmtDate($p['data_falecimento']);
                if (!empty($p['local_falecimento'])) $lines[] = '2 PLAC ' . $this->escGedcom($p['local_falecimento']);
                if (!empty($p['causa_morte'])) $lines[] = '2 CAUS ' . $this->escGedcom($p['causa_morte']);
            }

            // Família como filho (FAMC)
            $familiaComoFilho = $this->findFamilyAsChild($p['id']);
            if ($familiaComoFilho) {
                $lines[] = '1 FAMC @F' . $familiaComoFilho . '@';
            } elseif (!empty($p['pai_id']) || !empty($p['mae_id'])) {
                // Legado: usar famílias inferidas dos campos pai_id/mae_id
                $fam = $this->findOrInferFamily((int)($p['pai_id'] ?? 0), (int)($p['mae_id'] ?? 0));
                if ($fam) $lines[] = '1 FAMC @F' . $fam . '@';
            }

            // Família como cônjuge (FAMS)
            $familiasComoConjuge = $this->findFamiliesAsSpouse($p['id']);
            foreach ($familiasComoConjuge as $famId) {
                $lines[] = '1 FAMS @F' . $famId . '@';
            }

            // Padrinhos → NOTE
            if (!empty($p['padrinho_id'])) {
                $pad = $this->pessoaById((int)$p['padrinho_id']);
                if ($pad) $lines[] = '1 NOTE Padrinho: ' . $this->escGedcom($pad['nome'] . ' ' . ($pad['apelido'] ?? ''));
            }
            if (!empty($p['madrinha_id'])) {
                $mad = $this->pessoaById((int)$p['madrinha_id']);
                if ($mad) $lines[] = '1 NOTE Madrinha: ' . $this->escGedcom($mad['nome'] . ' ' . ($mad['apelido'] ?? ''));
            }

            // Notas gerais
            if (!empty($p['notas'])) {
                $noteLines = explode("\n", $this->escGedcom($p['notas']));
                $lines[] = '1 NOTE ' . $noteLines[0];
                for ($i = 1; $i < count($noteLines); $i++) {
                    if (trim($noteLines[$i])) $lines[] = '2 CONT ' . $noteLines[$i];
                }
            }

            // Biografia
            if (!empty($p['biografia'])) {
                $bioLines = explode("\n", $this->escGedcom($p['biografia']));
                $lines[] = '1 NOTE BIOGRAFIA: ' . $bioLines[0];
                for ($i = 1; $i < count($bioLines); $i++) {
                    if (trim($bioLines[$i])) $lines[] = '2 CONT ' . $bioLines[$i];
                }
            }

            // _UID → UUID para software compatível
            if (!empty($p['uuid'])) $lines[] = '1 _UID ' . $p['uuid'];
        }

        // ── FAMILIES (FAM) ────────────────────────────────────────────────────
        // Famílias da tabela `familias`
        foreach ($this->familias as $f) {
            $lines[] = '0 @F' . $f['id'] . '@ FAM';

            if (!empty($f['marido_id'])) $lines[] = '1 HUSB @I' . $f['marido_id'] . '@';
            if (!empty($f['esposa_id'])) $lines[] = '1 WIFE @I' . $f['esposa_id'] . '@';

            // Filhos desta família
            foreach ($this->famMembros as $m) {
                if ((int)$m['familia_id'] === (int)$f['id']) {
                    $lines[] = '1 CHIL @I' . $m['pessoa_id'] . '@';
                }
            }

            // Casamento
            if (!empty($f['data_casamento']) || !empty($f['local_casamento'])) {
                $lines[] = '1 MARR';
                if (!empty($f['data_casamento'])) $lines[] = '2 DATE ' . $this->fmtDate($f['data_casamento']);
                if (!empty($f['local_casamento'])) $lines[] = '2 PLAC ' . $this->escGedcom($f['local_casamento']);
            }

            if (!empty($f['notas'])) {
                $lines[] = '1 NOTE ' . $this->escGedcom($f['notas']);
            }
        }

        // Famílias inferidas (pessoas com pai_id/mae_id mas sem entrada em familias)
        foreach ($this->gerarFamiliasLegadas() as $id => $fl) {
            $lines[] = '0 @FL' . $id . '@ FAM';
            if (!empty($fl['marido_id'])) $lines[] = '1 HUSB @I' . $fl['marido_id'] . '@';
            if (!empty($fl['esposa_id']))  $lines[] = '1 WIFE @I' . $fl['esposa_id'] . '@';
            foreach ($fl['filhos'] as $filho_id) {
                $lines[] = '1 CHIL @I' . $filho_id . '@';
            }
        }

        // ── TRLR ─────────────────────────────────────────────────────────────
        $lines[] = '0 TRLR';

        return implode("\r\n", $lines) . "\r\n";
    }

    // ── Helpers Privados ──────────────────────────────────────────────────────

    private function carregarDados(): void {
        $r = $this->conn->query('SELECT * FROM pessoas WHERE (ativo IS NULL OR ativo = 1) ORDER BY id');
        while ($row = $r->fetch_assoc()) $this->pessoas[] = $row;

        // Verificar se tabela familias existe
        $chk = $this->conn->query("SHOW TABLES LIKE 'familias'");
        if ($chk && $chk->num_rows > 0) {
            $r = $this->conn->query('SELECT * FROM familias ORDER BY id');
            while ($row = $r->fetch_assoc()) $this->familias[] = $row;

            $r = $this->conn->query('SELECT * FROM familias_membros');
            while ($row = $r->fetch_assoc()) $this->famMembros[] = $row;
        }
    }

    private function pessoaById(int $id): ?array {
        foreach ($this->pessoas as $p) {
            if ((int)$p['id'] === $id) return $p;
        }
        return null;
    }

    private function findFamilyAsChild(int $pessoaId): ?int {
        foreach ($this->famMembros as $m) {
            if ((int)$m['pessoa_id'] === $pessoaId) return (int)$m['familia_id'];
        }
        return null;
    }

    private function findFamiliesAsSpouse(int $pessoaId): array {
        $ids = [];
        foreach ($this->familias as $f) {
            if ((int)($f['marido_id'] ?? 0) === $pessoaId || (int)($f['esposa_id'] ?? 0) === $pessoaId) {
                $ids[] = (int)$f['id'];
            }
        }
        return $ids;
    }

    private function findOrInferFamily(int $paiId, int $maeId): ?string {
        // Procurar em familias reais
        foreach ($this->familias as $f) {
            $m = (int)($f['marido_id'] ?? 0);
            $w = (int)($f['esposa_id'] ?? 0);
            if (($paiId && $m === $paiId) || ($maeId && $w === $maeId)) return (string)$f['id'];
        }
        // Verificar nas famílias legadas geradas
        $legadas = $this->gerarFamiliasLegadas();
        foreach ($legadas as $id => $fl) {
            if ($fl['marido_id'] === $paiId && $fl['esposa_id'] === $maeId) return 'L' . $id;
        }
        return null;
    }

    private ?array $_familiasLegadas = null;
    private function gerarFamiliasLegadas(): array {
        if ($this->_familiasLegadas !== null) return $this->_familiasLegadas;
        $mapa = []; // key: "paiId-maeId"
        $famIds = []; // map key → id

        foreach ($this->pessoas as $p) {
            $paiId = (int)($p['pai_id'] ?? 0);
            $maeId = (int)($p['mae_id'] ?? 0);
            if (!$paiId && !$maeId) continue;

            // Verificar se já existe entrada em familias
            $jaExiste = false;
            foreach ($this->familias as $f) {
                $m = (int)($f['marido_id'] ?? 0);
                $w = (int)($f['esposa_id'] ?? 0);
                if ($paiId && $m === $paiId) { $jaExiste = true; break; }
                if ($maeId && $w === $maeId) { $jaExiste = true; break; }
            }
            if ($jaExiste) continue;

            $chave = $paiId . '-' . $maeId;
            if (!isset($mapa[$chave])) {
                $id = count($mapa) + 1;
                $famIds[$chave] = $id;
                $mapa[$chave] = ['id' => $id, 'marido_id' => $paiId ?: null, 'esposa_id' => $maeId ?: null, 'filhos' => []];
            }
            $mapa[$chave]['filhos'][] = (int)$p['id'];
        }

        $result = [];
        foreach ($mapa as $fl) {
            $result[$fl['id']] = $fl;
        }
        $this->_familiasLegadas = $result;
        return $result;
    }

    /** Formata data MySQL (YYYY-MM-DD) para GEDCOM (DD MON YYYY) */
    private function fmtDate(string $d): string {
        if (!$d || $d === '0000-00-00') return '';
        $meses = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
        try {
            $dt = new DateTime($d);
            $m = $meses[(int)$dt->format('m') - 1];
            return $dt->format('d') . ' ' . $m . ' ' . $dt->format('Y');
        } catch (\Exception $e) {
            return $d;
        }
    }

    /** Remove/escapa caracteres ilegais no GEDCOM */
    private function escGedcom(string $s): string {
        // Remover @ que não façam parte de xrefs (podem confundir parsers GEDCOM)
        $s = str_replace('@', '@@', $s);
        // Remover newlines (serão tratados com CONT)
        $s = str_replace(["\r\n", "\r"], "\n", $s);
        return trim($s);
    }
}
