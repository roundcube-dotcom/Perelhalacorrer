<?php
require_once __DIR__ . '/api.php';

try {
    $db = getDB();
    
    echo "Pesquisa por Henrique de Sousa Carvalho:\n";
    $stmt = $db->prepare("SELECT id, nome, data_nascimento, pai_id, mae_id, conjuge_id FROM pessoas WHERE nome LIKE '%Henrique de Sousa Carvalho%'");
    $stmt->execute();
    $henriques = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    foreach ($henriques as $h) {
        echo "ID: {$h['id']} | Nome: {$h['nome']} | Nasc: {$h['data_nascimento']} | Pai: {$h['pai_id']} | Mae: {$h['mae_id']} | Conjuge: {$h['conjuge_id']}\n";
        
        // Find children
        $stmt_child = $db->prepare("SELECT id, nome FROM pessoas WHERE pai_id = ?");
        $stmt_child->execute([$h['id']]);
        $children = $stmt_child->fetchAll(PDO::FETCH_ASSOC);
        if (count($children) > 0) {
            echo "  Filhos:\n";
            foreach ($children as $c) {
                echo "    - ID: {$c['id']} | Nome: {$c['nome']}\n";
            }
        }
        
        // Find relations where this person is involved (if any)
        $stmt_rel = $db->prepare("SELECT * FROM relacionamentos WHERE pessoa1_id = ? OR pessoa2_id = ?");
        $stmt_rel->execute([$h['id'], $h['id']]);
        $rels = $stmt_rel->fetchAll(PDO::FETCH_ASSOC);
        if (count($rels) > 0) {
            echo "  Relacionamentos Extras:\n";
            foreach ($rels as $r) {
                echo "    - Tipo: {$r['tipo']} | P1: {$r['pessoa1_id']} | P2: {$r['pessoa2_id']}\n";
            }
        }
        echo "\n";
    }

} catch (Exception $e) {
    echo "Erro: " . $e->getMessage();
}
