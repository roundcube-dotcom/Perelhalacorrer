<?php
require_once __DIR__ . '/api.php';
require_once __DIR__ . '/api/services/ImportService.php';

try {
    $db = getDB();
    // Wrap ImportService so we can see its output
    class MyImportService extends ImportService {
        public function testHenrique() {
            $linhas = [
                // Row 2755
                [
                    "1922", "3", "4", "Henrique de Sousa Carvalho", "Albino Domingos Carvalho", "", "Rosa Ferreira de Sousa", "", "", "", "", "", "", "Joaquim José de Sousa", "", "Maria de Jesus da Costa", "", ""
                ],
                // Row 2779 (fixed)
                [
                    "1963", "25", "1", "Maria Isabel do Vale Carvalho", "Henrique de Sousa Carvalho", "", "Angelina das Eiras do Vale", "Vila Cova", "Albino Domingos Carvalho", "", "Rosa Ferreira de Sousa", "", "", "", "", "", "", ""
                ]
            ];
            
            // Wipe db for testing if needed, or just run and see what it does.
            // Actually let's just query the DB for the current state!
            $res = $this->conn->query("SELECT id, nome, apelido, pai_id, mae_id, data_nascimento FROM pessoas WHERE nome LIKE '%Henrique%' AND apelido LIKE '%Carvalho%'");
            echo "Current Henriques in DB:\n";
            while ($row = $res->fetch_assoc()) {
                echo "ID: {$row['id']} | Nome: {$row['nome']} {$row['apelido']} | Pai: {$row['pai_id']} | Mae: {$row['mae_id']} | Nasc: {$row['data_nascimento']}\n";
            }
            
            $res2 = $this->conn->query("SELECT id, marido_id, esposa_id FROM familias WHERE marido_id IN (SELECT id FROM pessoas WHERE nome LIKE '%Henrique%' AND apelido LIKE '%Carvalho%')");
            echo "\nFamilias with Henrique:\n";
            while ($row = $res2->fetch_assoc()) {
                echo "FamID: {$row['id']} | Marido: {$row['marido_id']} | Esposa: {$row['esposa_id']}\n";
            }
        }
    }
    
    $svc = new MyImportService($db);
    $svc->testHenrique();
    
} catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
