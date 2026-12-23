<?php
$db_host = '127.0.0.1';
$db_user = 'perelh_jose';
$db_pass = 'perelhal2026mar';
$db_name = 'perelh_genea';

$conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

$sql1 = "CREATE TABLE IF NOT EXISTS news_categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  image VARCHAR(500),
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";

$sql2 = "CREATE TABLE IF NOT EXISTS news_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  category_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  year INT NOT NULL,
  publication_date DATE NOT NULL,
  content LONGTEXT NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_news_category FOREIGN KEY (category_id) REFERENCES news_categories(id) ON DELETE CASCADE,
  INDEX idx_category (category_id),
  INDEX idx_year (year),
  INDEX idx_pub_date (publication_date),
  FULLTEXT idx_content (content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";

if ($conn->query($sql1) === TRUE) {
    echo "Tabela news_categories criada.\n";
} else {
    echo "Erro: " . $conn->error . "\n";
}

if ($conn->query($sql2) === TRUE) {
    echo "Tabela news_items criada.\n";
} else {
    echo "Erro: " . $conn->error . "\n";
}

$conn->close();
?>
