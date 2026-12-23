<?php
require 'api/services/Database.php';
$db = new Database();
$conn = $db->getConnection();
$result = $conn->query("SELECT id, nome, apelido, data_nascimento FROM pessoas WHERE nome LIKE '%Rosália%'");
while($row = $result->fetch_assoc()) {
    print_r($row);
}
