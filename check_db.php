<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

$conn = new mysqli('127.0.0.1', 'perelh_jose', 'perelhal2026mar', 'perelh_genea');
if ($conn->connect_error) die("Connection failed: " . $conn->connect_error);

$res = $conn->query("SHOW COLUMNS FROM freguesia_stories");
if (!$res) {
    echo "Error querying columns: " . $conn->error . "\n";
} else {
    while($row = $res->fetch_assoc()) {
        echo $row['Field'] . "\n";
    }
}
$conn->close();
?>
