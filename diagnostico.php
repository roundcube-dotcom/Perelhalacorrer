<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

echo "<h2>Diagnóstico da Base de Dados</h2>";

$db_host = '127.0.0.1';
$db_user = 'perelh_jose';
$db_pass = 'perelhal2026mar';
$db_name = 'perelh_genea';

echo "<p>Host: $db_host | User: $db_user | DB: $db_name</p>";

try {
    $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
    if ($conn->connect_error) {
        echo "<p style='color:red'><b>ERRO:</b> " . $conn->connect_error . "</p>";
    } else {
        echo "<p style='color:green'><b>Conexão OK ✅</b></p>";
        $result = $conn->query("SHOW TABLES");
        if ($result) {
            echo "<p><b>Tabelas:</b></p><ul>";
            $count = 0;
            while ($row = $result->fetch_array()) {
                echo "<li>" . $row[0] . "</li>";
                $count++;
            }
            echo "</ul>";
            echo $count == 0 ? "<p style='color:orange'>⚠️ Sem tabelas - importar SQL!</p>" : "<p style='color:green'>$count tabelas ✅</p>";
        }
        $conn->close();
    }
} catch (Exception $e) {
    echo "<p style='color:red'><b>ERRO:</b> " . $e->getMessage() . "</p>";
}
?>
