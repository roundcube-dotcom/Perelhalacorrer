<?php
$conn = new mysqli('127.0.0.1', 'perelh_jose', 'perelhal2026mar', 'perelh_genea');
if ($conn->connect_error) die("Connection failed: " . $conn->connect_error);

$res = $conn->query("SELECT id, nome, sexo, data_nasc_ano, pai_id, mae_id, apelido, search_text, updated_at FROM pessoas WHERE nome LIKE '%Manuel Francisco%' OR search_text LIKE '%Manuel Francisco%'");
if ($res) {
    while($row = $res->fetch_assoc()) {
        print_r($row);
    }
} else {
    echo $conn->error;
}
echo "--- OUTROS ---\n";
$res2 = $conn->query("SELECT id, nome, sexo, data_nasc_ano, pai_id, mae_id, apelido, search_text, updated_at FROM pessoas WHERE nome LIKE '%Ana%' AND (nome_pai LIKE '%Manuel Francisco%' OR pai_id IN (SELECT id FROM pessoas WHERE nome LIKE '%Manuel Francisco%'))");
if ($res2) {
    while($row = $res2->fetch_assoc()) {
        print_r($row);
    }
} else {
    echo $conn->error;
}
$conn->close();
?>
