<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once __DIR__ . '/api/services/Database.php';
require_once __DIR__ . '/api/services/SuggestionEngine.php';

try {
    $conn = Database::getConnection();
    echo "DB Connected.\n";

    echo "Verifying sugestoes_duplicados table...\n";
    $test = $conn->query("SELECT * FROM sugestoes_duplicados LIMIT 1");
    if (!$test) {
        echo "Table error: " . $conn->error . "\n";
    } else {
        echo "Table exists.\n";
    }

    echo "Running engine...\n";
    $engine = new SuggestionEngine($conn);

    $res = $engine->executarScanDuplicados(true);
    echo "Duplicados scan success: " . json_encode($res) . "\n";

    $res2 = $engine->executarScanFamiliaLinks();
    echo "Familia links scan success: " . json_encode($res2) . "\n";

} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
    echo "Trace: " . $e->getTraceAsString() . "\n";
}
