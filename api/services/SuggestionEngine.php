<?php
/**
 * SuggestionEngine — Motor de Sugestões Inteligentes.
 * Deteção de Duplicados + Sugestão de Ligações Familiares.
 */
require_once __DIR__ . '/Database.php';

class SuggestionEngine {
    private mysqli $conn;

    // ─── Pesos revistos: pais e cônjuges são sinais muito fortes ───
    private const PESO_NOME = 0.25;
    private const PESO_APELIDO = 0.15;
    private const PESO_DATA_NASCIMENTO = 0.20;
    private const PESO_LOCAL = 0.05;
    private const PESO_PAIS = 0.20;       // 0.10 → 0.20 (pai=0.10, mãe=0.10)
    private const PESO_CONJUGE = 0.10;     // NOVO: boost se cônjuge é a mesma pessoa
    private const PESO_GENERO = 0.05;
    private const THRESHOLD_DUPLICADO = 0.55;  // Reposto: 0.45 causava falsos positivos
    private const THRESHOLD_FAMILIA = 0.45;

    public function __construct(?mysqli $conn = null) {
        $this->conn = $conn ?? Database::getConnection();
    }

    // ─── Fonética Portuguesa ───
    public static function foneticaPortuguesa(string $nome): string {
        if (empty($nome)) return '';
        $nome = mb_strtolower(trim($nome), 'UTF-8');
        $nome = self::removerAcentos($nome);
        $subs = ['/ph/'=>'f','/lh/'=>'L','/nh/'=>'N','/ch/'=>'x','/ss/'=>'s','/rr/'=>'R',
                 '/qu/'=>'k','/gu(?=[ei])/'=>'g','/ce/'=>'se','/ci/'=>'si','/ge/'=>'je',
                 '/gi/'=>'ji','/ç/'=>'s','/h/'=>'','/w/'=>'v','/y/'=>'i'];
        foreach ($subs as $p => $r) $nome = preg_replace($p, $r, $nome);
        $mapa = ['b'=>'1','f'=>'1','p'=>'1','v'=>'1','c'=>'2','g'=>'2','j'=>'2','k'=>'2',
                 'q'=>'2','x'=>'2','d'=>'3','t'=>'3','l'=>'4','L'=>'4','m'=>'5','n'=>'5',
                 'N'=>'5','r'=>'6','R'=>'6','s'=>'7','z'=>'7'];
        $resultado = mb_strtoupper(mb_substr($nome, 0, 1, 'UTF-8'), 'UTF-8');
        $ultimoCodigo = $mapa[mb_substr($nome, 0, 1, 'UTF-8')] ?? '';
        for ($i = 1; $i < mb_strlen($nome, 'UTF-8') && mb_strlen($resultado) < 6; $i++) {
            $char = mb_substr($nome, $i, 1, 'UTF-8');
            $codigo = $mapa[$char] ?? '';
            if ($codigo !== '' && $codigo !== $ultimoCodigo) { $resultado .= $codigo; $ultimoCodigo = $codigo; }
            elseif ($codigo === '') { $ultimoCodigo = ''; }
        }
        return str_pad($resultado, 6, '0');
    }

    private static function removerAcentos(string $t): string {
        return strtr($t, ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','é'=>'e','è'=>'e','ê'=>'e',
            'í'=>'i','ì'=>'i','î'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o',
            'ú'=>'u','ù'=>'u','û'=>'u','ç'=>'c','ñ'=>'n']);
    }

    public static function similaridadeFonetica(string $n1, string $n2): float {
        if (empty($n1) || empty($n2)) return 0.0;
        $f1 = self::foneticaPortuguesa($n1); $f2 = self::foneticaPortuguesa($n2);
        if ($f1 === $f2) return 1.0;
        $len = min(strlen($f1), strlen($f2)); $m = 0; $validChars = 0;
        for ($i = 0; $i < $len; $i++) {
            if ($f1[$i] !== '0' || $f2[$i] !== '0') {
                $validChars++;
                if ($f1[$i] === $f2[$i]) $m++;
            }
        }
        return $validChars > 0 ? $m / $validChars : 0.0;
    }

    private static function simLev(string $s1, string $s2): float {
        if (empty($s1) && empty($s2)) return 1.0;
        if (empty($s1) || empty($s2)) return 0.0;
        $s1 = mb_strtolower(self::removerAcentos($s1));
        $s2 = mb_strtolower(self::removerAcentos($s2));
        if ($s1 === $s2) return 1.0;
        return max(0, 1.0 - levenshtein($s1, $s2) / max(strlen($s1), strlen($s2)));
    }

    private static function normLocal(string $l): string {
        $l = mb_strtolower(trim($l));
        $l = self::removerAcentos($l);
        return trim(preg_replace('/^(freguesia de |lugar de |vila de |cidade de )/', '', $l));
    }

    // ─── Score de Duplicado (v3 — mais conservador) ───
    public function calcularScoreDuplicado(array $a, array $b): array {
        $d = []; $score = 0.0;

        // === Nome ===
        $sF = self::similaridadeFonetica($a['nome']??'', $b['nome']??'');
        $sL = self::simLev($a['nome']??'', $b['nome']??'');
        $sN = max($sF, $sL);
        $score += self::PESO_NOME * $sN;
        $d['nome'] = ['fon'=>round($sF,3),'lev'=>round($sL,3),'f'=>round($sN,3)];

        // === Apelido ===
        $sA = 0.0;
        if (!empty($a['apelido']) && !empty($b['apelido'])) {
            $sA = self::simLev($a['apelido'], $b['apelido']);
            $score += self::PESO_APELIDO * $sA; $d['apelido'] = round($sA,3);
            
            // VETO: apelidos claramente diferentes → não é duplicado
            // MAS: se um contém o outro (ex: "Lima Gajo" contém "Lima"), não vetar
            $apA = mb_strtolower(self::removerAcentos(trim($a['apelido'])));
            $apB = mb_strtolower(self::removerAcentos(trim($b['apelido'])));
            $contem = (mb_strpos($apA, $apB) !== false || mb_strpos($apB, $apA) !== false);
            
            if ($sA < 0.50 && !$contem) {
                return ['score' => 0.0, 'detalhes' => ['abortado' => 'apelidos_diferentes', 'sim' => round($sA,3)]];
            }
            // Se contém, dar boost parcial mesmo com simLev baixo
            if ($contem && $sA < 0.50) {
                $score += self::PESO_APELIDO * 0.3; $d['apelido_contem'] = true;
            }
        }

        // === Data nascimento ===
        $dA = $a['data_nascimento']??null; $dB = $b['data_nascimento']??null;
        if ($dA && $dB && $dA !== $dB) {
            return ['score' => 0.0, 'detalhes' => ['abortado' => 'datas_nascimento_diferentes']];
        }
        if ($dA && $dB) {
            $score += self::PESO_DATA_NASCIMENTO; $d['data'] = 1.0;
        }

        // === Local ===
        if (!empty($a['local_nascimento']) && !empty($b['local_nascimento'])) {
            $sLoc = self::simLev(self::normLocal($a['local_nascimento']), self::normLocal($b['local_nascimento']));
            $score += self::PESO_LOCAL * $sLoc; $d['local'] = round($sLoc,3);
        }

        // === Pais (sinal forte) ===
        $sP = 0.0;
        $paiA = intval($a['pai_id']??0); $paiB = intval($b['pai_id']??0);
        $maeA = intval($a['mae_id']??0); $maeB = intval($b['mae_id']??0);
        if ($paiA && $paiB && $paiA === $paiB) $sP += 0.5;
        if ($maeA && $maeB && $maeA === $maeB) $sP += 0.5;
        $score += self::PESO_PAIS * $sP; $d['pais'] = round($sP,3);

        // === Cônjuge — Veto e Boost (lógica unificada) ===
        // Recolher TODOS os nomes de cônjuge disponíveis (por ID ou por JOIN)
        $conjA = intval($a['conjuge_id']??0); $conjB = intval($b['conjuge_id']??0);
        $cNomeA = trim($a['conj_nome'] ?? '');
        $cNomeB = trim($b['conj_nome'] ?? '');
        $temConjInfoA = ($conjA > 0 || $cNomeA !== '');
        $temConjInfoB = ($conjB > 0 || $cNomeB !== '');
        
        if ($temConjInfoA && $temConjInfoB) {
            // Ambos têm informação de cônjuge — comparar
            if ($conjA && $conjB && $conjA === $conjB) {
                // Mesmo ID de cônjuge → boost forte
                $score += self::PESO_CONJUGE; $d['conjuge_mesmo'] = true;
                $simConj = 1.0;
            } else if ($cNomeA !== '' && $cNomeB !== '') {
                // Comparar NOMES de cônjuge (mesmo que IDs sejam diferentes ou NULL)
                $simConjL = self::simLev($cNomeA, $cNomeB);
                $simConjF = self::similaridadeFonetica($cNomeA, $cNomeB);
                $simConj = max($simConjL, $simConjF);
                
                if ($simConj >= 0.70) {
                    // Nomes de cônjuge muito parecidos → boost parcial
                    $score += self::PESO_CONJUGE * 0.5; $d['conjuge_similar'] = round($simConj,3);
                } else {
                    // Nomes de cônjuge claramente diferentes → VETO ABSOLUTO
                    return ['score' => 0.0, 'detalhes' => ['abortado' => 'esposas_diferentes', 
                        'conj_a' => $cNomeA, 'conj_b' => $cNomeB, 'sim' => round($simConj,3)]];
                }
            } else if ($conjA && $conjB && $conjA !== $conjB) {
                // IDs de cônjuge diferentes e sem nomes para comparar → veto
                return ['score' => 0.0, 'detalhes' => ['abortado' => 'conjuge_ids_diferentes']];
            }
        }

        // === Género ===
        $gA = $a['genero']??''; $gB = $b['genero']??'';
        if ($gA && $gB) {
            $sG = ($gA===$gB)?1.0:0.0; $score += self::PESO_GENERO*$sG;
            if ($gA !== $gB) { $score *= 0.3; $d['penalizacao_genero'] = true; }
        }

        // === Bonus: AMBOS pais iguais + nome parecido = quase certo ===
        // Mas SÓ se NÃO houve conflito de cônjuge (já teria feito veto acima)
        if ($sP >= 1.0 && $sN >= 0.70) {
            $score = max($score, 0.85); $d['bonus_pais_nome'] = true;
        } elseif ($sP > 0 && $sN >= 0.85) {
            $score = max($score, 0.75); $d['bonus_1pai_nome'] = true;
        }
        
        // === Bonus: mesmo cônjuge (por ID ou nome muito similar) + nome parecido ===
        $isConjugeIgual = ($conjA && $conjB && $conjA === $conjB);
        $isConjugeSimilar = (($simConj ?? 0) >= 0.75);
        if (($isConjugeIgual || $isConjugeSimilar) && $sN >= 0.60) {
            $score = max($score, 0.80); $d['bonus_conjuge_nome'] = true;
        }

        return ['score'=>round(min(1,$score),4), 'detalhes'=>$d];
    }

    // ─── Scan Duplicados (melhorado) ───
    public function executarScanDuplicados(bool $limpar = true): array {
        $s = ['pares'=>0,'criadas'=>0,'t0'=>microtime(true)];
        if ($limpar) {
            $this->conn->query("DELETE FROM sugestoes_duplicados WHERE status='pendente' AND tipo_sugestao='duplicado'");
        }
        $r = $this->conn->query("
            SELECT p.id, p.nome, p.apelido, p.genero, p.data_nascimento, p.local_nascimento, 
                   p.pai_id, p.mae_id, p.conjuge_id, c.nome as conj_nome 
            FROM pessoas p 
            LEFT JOIN pessoas c ON p.conjuge_id = c.id 
            WHERE (p.ativo IS NULL OR p.ativo=1) 
            ORDER BY p.id
        ");
        if (!$r) {
            throw new \Exception("DB Error loading pessoas: " . $this->conn->error);
        }
        $ps = []; while ($row = $r->fetch_assoc()) $ps[] = $row;

        // Group by phonetic surname
        $grps = [];
        foreach ($ps as $p) { $k = !empty($p['apelido'])?self::foneticaPortuguesa($p['apelido']):'_NO_'; $grps[$k][]=$p; }

        // Within each surname group
        foreach ($grps as $g) { $n=count($g);
          for ($i=0;$i<$n;$i++) for ($j=$i+1;$j<$n;$j++) { $s['pares']++;
            $res=$this->calcularScoreDuplicado($g[$i],$g[$j]);
            if ($res['score']>=self::THRESHOLD_DUPLICADO) { $this->criarSugestao(intval($g[$i]['id']),intval($g[$j]['id']),'duplicado',$res['score'],$res['detalhes']); $s['criadas']++; }
          }
        }

        // Cross-group for similar surnames (excluir _NO_ — o scan por pais/cônjuge já os apanha)
        $ks=array_keys($grps); $nk=count($ks);
        for ($g1=0;$g1<$nk;$g1++) for ($g2=$g1+1;$g2<$nk;$g2++) {
          if ($ks[$g1]==='_NO_'||$ks[$g2]==='_NO_') continue;
          if (self::similaridadeFonetica($grps[$ks[$g1]][0]['apelido']??'',$grps[$ks[$g2]][0]['apelido']??'')<0.6) continue;
          foreach ($grps[$ks[$g1]] as $p1) foreach ($grps[$ks[$g2]] as $p2) {
            if (intval($p1['id'])>=intval($p2['id'])) continue; $s['pares']++;
            $res=$this->calcularScoreDuplicado($p1,$p2);
            if ($res['score']>=self::THRESHOLD_DUPLICADO) { $this->criarSugestao(intval($p1['id']),intval($p2['id']),'duplicado',$res['score'],$res['detalhes']); $s['criadas']++; }
          }
        }

        // === NOVO: Scan por pais partilhados (muito eficaz) ===
        // Indexar por pai_id e mae_id para encontrar duplicados que partilham pais
        $byPai = []; $byMae = []; $byConj = []; $byConjNome = [];
        foreach ($ps as $p) {
            $pid = intval($p['pai_id']??0); $mid = intval($p['mae_id']??0); $cid = intval($p['conjuge_id']??0);
            if ($pid) $byPai[$pid][] = $p;
            if ($mid) $byMae[$mid][] = $p;
            if ($cid) $byConj[$cid][] = $p;
            
            // NOVO: Agrupar por nome do cônjuge (fonético)
            $cname = trim($p['conj_nome'] ?? '');
            if ($cname !== '') {
                $cKey = self::foneticaPortuguesa($cname);
                if ($cKey !== '' && strlen($cKey) > 2) { // Evitar keys muito vazias
                    $byConjNome[$cKey][] = $p;
                }
            }
        }
        // Pessoas com o mesmo pai
        foreach ($byPai as $siblings) { $n=count($siblings);
            for ($i=0;$i<$n;$i++) for ($j=$i+1;$j<$n;$j++) {
                if (intval($siblings[$i]['id'])>=intval($siblings[$j]['id'])) continue;
                $s['pares']++;
                $res=$this->calcularScoreDuplicado($siblings[$i],$siblings[$j]);
                if ($res['score']>=self::THRESHOLD_DUPLICADO) { $this->criarSugestao(intval($siblings[$i]['id']),intval($siblings[$j]['id']),'duplicado',$res['score'],$res['detalhes']); $s['criadas']++; }
            }
        }
        // Pessoas com a mesma mãe
        foreach ($byMae as $siblings) { $n=count($siblings);
            for ($i=0;$i<$n;$i++) for ($j=$i+1;$j<$n;$j++) {
                if (intval($siblings[$i]['id'])>=intval($siblings[$j]['id'])) continue;
                $s['pares']++;
                $res=$this->calcularScoreDuplicado($siblings[$i],$siblings[$j]);
                if ($res['score']>=self::THRESHOLD_DUPLICADO) { $this->criarSugestao(intval($siblings[$i]['id']),intval($siblings[$j]['id']),'duplicado',$res['score'],$res['detalhes']); $s['criadas']++; }
            }
        }
        // Pessoas com o mesmo cônjuge
        foreach ($byConj as $spouses) { $n=count($spouses);
            for ($i=0;$i<$n;$i++) for ($j=$i+1;$j<$n;$j++) {
                if (intval($spouses[$i]['id'])>=intval($spouses[$j]['id'])) continue;
                $s['pares']++;
                $res=$this->calcularScoreDuplicado($spouses[$i],$spouses[$j]);
                if ($res['score']>=self::THRESHOLD_DUPLICADO) { $this->criarSugestao(intval($spouses[$i]['id']),intval($spouses[$j]['id']),'duplicado',$res['score'],$res['detalhes']); $s['criadas']++; }
            }
        }

        // Pessoas com a mesma ESPOSA (nome fonético)
        foreach ($byConjNome as $cKey => $spouses) {
            $n=count($spouses);
            // Prevenção: se a mesma esposa fonética casou com 50 pessoas, skip (evitar falsos positivos com nomes comuns)
            if ($n > 15) continue; 
            for ($i=0;$i<$n;$i++) for ($j=$i+1;$j<$n;$j++) {
                if (intval($spouses[$i]['id'])>=intval($spouses[$j]['id'])) continue;
                $s['pares']++;
                $res=$this->calcularScoreDuplicado($spouses[$i],$spouses[$j]);
                if ($res['score']>=self::THRESHOLD_DUPLICADO) { $this->criarSugestao(intval($spouses[$i]['id']),intval($spouses[$j]['id']),'duplicado',$res['score'],$res['detalhes']); $s['criadas']++; }
            }
        }

        $s['tempo_ms']=round((microtime(true)-$s['t0'])*1000); unset($s['t0']);
        return $s;
    }

    // ─── Scan Family Links ───
    public function executarScanFamiliaLinks(): array {
        $s = ['soltas'=>0,'criadas'=>0,'t0'=>microtime(true)];
        $this->conn->query("DELETE FROM sugestoes_duplicados WHERE status='pendente' AND tipo_sugestao='familia_link'");
        
        // Load all orphans (people without parents, but who have at least an apelido or birthdate)
        $r = $this->conn->query("SELECT id,nome,apelido,genero,data_nascimento,local_nascimento FROM pessoas WHERE (ativo IS NULL OR ativo=1) AND (pai_id IS NULL OR pai_id=0) AND (mae_id IS NULL OR mae_id=0)");
        $soltas=[]; 
        while ($row=$r->fetch_assoc()) {
            if (!empty($row['apelido']) && !empty($row['data_nascimento'])) {
                $soltas[]=$row;
            }
        }
        $s['soltas']=count($soltas);

        // Load all candidate fathers (Men) into memory (only those with dates or surnames)
        $r2 = $this->conn->query("SELECT id,nome,apelido,genero,data_nascimento,local_nascimento FROM pessoas WHERE (ativo IS NULL OR ativo=1) AND genero='M'");
        $pais=[]; while ($row=$r2->fetch_assoc()) $pais[]=$row;

        foreach ($soltas as $p) {
            $this->sugerirPais($p, $pais, $s);
        }

        $s['tempo_ms']=round((microtime(true)-$s['t0'])*1000); unset($s['t0']);
        return $s;
    }

    private function sugerirPais(array $p, array &$pais, array &$s): void {
        $ap=$p['apelido']??''; 
        
        foreach ($pais as $c) {
            if ($c['id'] === $p['id']) continue;
            
            // Fast fail: If no matching surname substring, skip
            if (!empty($ap) && !empty($c['apelido'])) {
                $prefix = substr($ap, 0, 4);
                if (stripos($c['apelido'], $prefix) === false && stripos($ap, substr($c['apelido'], 0, 4)) === false) {
                    continue; // Surnames completely different
                }
            }
            
            $sc=$this->calcCompat($p,$c,'pai');
            if ($sc>=self::THRESHOLD_FAMILIA) { 
                $this->criarSugestao(intval($c['id']),intval($p['id']),'familia_link',$sc,['rel'=>'pai']); 
                $s['criadas']++; 
            }
        }
    }

    private function calcCompat(array $f, array $c, string $papel): float {
        $sc=0.0;
        if (!empty($f['apelido']) && !empty($c['apelido'])) $sc += ($papel==='pai'?0.35:0.15)*self::simLev($f['apelido'],$c['apelido']);
        $df=$f['data_nascimento']??null; $dc=$c['data_nascimento']??null;
        if ($df && $dc) { $diff=(int)substr($df,0,4)-(int)substr($dc,0,4);
          if ($diff>=20 && $diff<=40) $sc+=0.30; elseif ($diff>=15 && $diff<=50) $sc+=0.15; }
        if (!empty($f['local_nascimento']) && !empty($c['local_nascimento']))
          $sc += 0.20*self::simLev(self::normLocal($f['local_nascimento']),self::normLocal($c['local_nascimento']));
        return round(min(1,$sc),4);
    }

    // ─── Gestão de Sugestões ───
    private function criarSugestao(int $aId, int $bId, string $tipo, float $score, array $det): void {
        if ($tipo==='duplicado') { $mn=min($aId,$bId); $mx=max($aId,$bId); } else { $mn=$aId; $mx=$bId; }
        
        // Respeitar decisões anteriores do utilizador (rejeitado/aceite)
        $check = $this->conn->prepare(
            "SELECT status FROM sugestoes_duplicados WHERE pessoa_a_id=? AND pessoa_b_id=? AND tipo_sugestao=?"
        );
        if ($check) {
            $check->bind_param("iis", $mn, $mx, $tipo);
            $check->execute();
            $result = $check->get_result();
            if ($row = $result->fetch_assoc()) {
                if ($row['status'] === 'rejeitado' || $row['status'] === 'aceite') {
                    $check->close();
                    return; // Não ressuscitar pares já decididos
                }
            }
            $check->close();
        }
        
        $dj=json_encode($det, JSON_UNESCAPED_UNICODE);
        $st=$this->conn->prepare("INSERT INTO sugestoes_duplicados (pessoa_a_id,pessoa_b_id,tipo_sugestao,score,detalhes_json) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE score=VALUES(score),detalhes_json=VALUES(detalhes_json),criado_em=NOW()");
        if($st){$st->bind_param("iisds",$mn,$mx,$tipo,$score,$dj);$st->execute();$st->close();}
    }

    public function obterSugestoes(?string $tipo=null, string $status='pendente', int $lim=50): array {
        $sql="SELECT s.*, 
                pa.nome pa_nome, pa.apelido pa_apelido, pa.data_nascimento pa_nasc, pa.local_nascimento pa_local, pa.genero pa_gen, pa_c.nome pa_conj_nome,
                pa_pai.nome as pa_pai_nome, pa_mae.nome as pa_mae_nome, pa_avopat.nome as pa_avopat_nome, pa_avamat.nome as pa_avamat_nome, pa_avomat.nome as pa_avomat_nome, pa_avamaterna.nome as pa_avamaterna_nome, pa.notas as pa_notas, pa.biografia as pa_biografia,
                pb.nome pb_nome, pb.apelido pb_apelido, pb.data_nascimento pb_nasc, pb.local_nascimento pb_local, pb.genero pb_gen, pb_c.nome pb_conj_nome,
                pb_pai.nome as pb_pai_nome, pb_mae.nome as pb_mae_nome, pb_avopat.nome as pb_avopat_nome, pb_avamat.nome as pb_avamat_nome, pb_avomat.nome as pb_avomat_nome, pb_avamaterna.nome as pb_avamaterna_nome, pb.notas as pb_notas, pb.biografia as pb_biografia
              FROM sugestoes_duplicados s 
              JOIN pessoas pa ON pa.id=s.pessoa_a_id 
              JOIN pessoas pb ON pb.id=s.pessoa_b_id 
              LEFT JOIN pessoas pa_c ON pa.conjuge_id = pa_c.id
              LEFT JOIN pessoas pb_c ON pb.conjuge_id = pb_c.id
              LEFT JOIN pessoas pa_pai ON pa.pai_id = pa_pai.id
              LEFT JOIN pessoas pa_mae ON pa.mae_id = pa_mae.id
              LEFT JOIN pessoas pa_avopat ON pa.avo_paterno_id = pa_avopat.id
              LEFT JOIN pessoas pa_avamat ON pa.ava_paterna_id = pa_avamat.id
              LEFT JOIN pessoas pa_avomat ON pa.avo_materno_id = pa_avomat.id
              LEFT JOIN pessoas pa_avamaterna ON pa.ava_materna_id = pa_avamaterna.id
              LEFT JOIN pessoas pb_pai ON pb.pai_id = pb_pai.id
              LEFT JOIN pessoas pb_mae ON pb.mae_id = pb_mae.id
              LEFT JOIN pessoas pb_avopat ON pb.avo_paterno_id = pb_avopat.id
              LEFT JOIN pessoas pb_avamat ON pb.ava_paterna_id = pb_avamat.id
              LEFT JOIN pessoas pb_avomat ON pb.avo_materno_id = pb_avomat.id
              LEFT JOIN pessoas pb_avamaterna ON pb.ava_materna_id = pb_avamaterna.id
              WHERE s.status=?";
        $par=[$status]; $t='s';
        if ($tipo) { $sql.=" AND s.tipo_sugestao=?"; $par[]=$tipo; $t.='s'; }
        $sql.=" ORDER BY s.score DESC LIMIT ?"; $par[]=$lim; $t.='i';
        $st=$this->conn->prepare($sql); if(!$st)return[];
        $st->bind_param($t,...$par); $st->execute(); $r=$st->get_result();
        $out=[]; 
        $pessoasIds = [];
        while($row=$r->fetch_assoc()){
            if($row['detalhes_json'])$row['detalhes']=json_decode($row['detalhes_json'],true);
            $row['pa_filhos_nomes'] = '';
            $row['pb_filhos_nomes'] = '';
            $out[]=$row;
            $pessoasIds[] = $row['pessoa_a_id'];
            $pessoasIds[] = $row['pessoa_b_id'];
        }
        $st->close(); 
        
        // Fetch children for returned people via separate bulk query to avoid JOIN cartesian product
        if (!empty($pessoasIds)) {
            $inList = implode(',', array_unique($pessoasIds));
            $sqlF = "SELECT pai_id, mae_id, nome FROM pessoas WHERE (ativo IS NULL OR ativo=1) AND (pai_id IN ($inList) OR mae_id IN ($inList))";
            if ($rF = $this->conn->query($sqlF)) {
                $filhoMap = [];
                while ($fRow = $rF->fetch_assoc()) {
                    if ($fRow['pai_id']) $filhoMap[$fRow['pai_id']][] = $fRow['nome'];
                    if ($fRow['mae_id']) $filhoMap[$fRow['mae_id']][] = $fRow['nome'];
                }
                foreach ($out as &$sug) {
                    if (isset($filhoMap[$sug['pessoa_a_id']])) $sug['pa_filhos_nomes'] = implode(', ', array_unique($filhoMap[$sug['pessoa_a_id']]));
                    if (isset($filhoMap[$sug['pessoa_b_id']])) $sug['pb_filhos_nomes'] = implode(', ', array_unique($filhoMap[$sug['pessoa_b_id']]));
                }
            }
        }
        
        return $out;
    }

    public function processarSugestao(int $id, string $acao): bool {
        if (!in_array($acao,['aceite','rejeitado','ignorado'])) throw new \InvalidArgumentException("Ação inválida: $acao");
        $st=$this->conn->prepare("UPDATE sugestoes_duplicados SET status=?,processado_em=NOW() WHERE id=?");
        if(!$st)return false; $st->bind_param("si",$acao,$id); $ok=$st->execute(); $st->close(); return $ok;
    }
}
