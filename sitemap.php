<?php
// sitemap.php - Gera um sitemap.xml dinâmico com os links atualizados
header("Content-Type: application/xml; charset=utf-8");

$db_host = '127.0.0.1';
$db_user = 'perelh_jose';
$db_pass = 'perelhal2026mar';
$db_name = 'perelh_genea';

$baseUrl = 'https://www.perelhalhistoria.pt';

// Cabeçalho do XML
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

// 1. Página principal
echo "  <url>\n";
echo "    <loc>" . htmlspecialchars($baseUrl . "/") . "</loc>\n";
echo "    <changefreq>daily</changefreq>\n";
echo "    <priority>1.0</priority>\n";
echo "  </url>\n";

try {
    // Conexão com base de dados
    $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
    $conn->set_charset("utf8");

    // 2. Contos e Tradições
    // Utilizamos o share.php porque os motores de busca ignoram links com '#'
    // O share.php serve os Meta Tags e redireciona os utilizadores.
    $res_stories = $conn->query("SELECT id FROM freguesia_stories ORDER BY id DESC");
    if ($res_stories) {
        while ($row = $res_stories->fetch_assoc()) {
            echo "  <url>\n";
            echo "    <loc>" . htmlspecialchars($baseUrl . "/share.php?type=stories&id=" . $row['id']) . "</loc>\n";
            echo "    <changefreq>monthly</changefreq>\n";
            echo "    <priority>0.8</priority>\n";
            echo "  </url>\n";
        }
    }

    // 3. Notícias
    $res_news = $conn->query("SELECT id FROM news_items ORDER BY publication_date DESC, id DESC");
    if ($res_news) {
        while ($row = $res_news->fetch_assoc()) {
            echo "  <url>\n";
            echo "    <loc>" . htmlspecialchars($baseUrl . "/share.php?type=news&id=" . $row['id']) . "</loc>\n";
            echo "    <changefreq>monthly</changefreq>\n";
            echo "    <priority>0.8</priority>\n";
            echo "  </url>\n";
        }
    }

    $conn->close();
} catch (Exception $e) {
    // Em caso de erro com a BD, termina o ficheiro XML de forma válida
}

echo '</urlset>';
?>
