<?php
// share.php - Endpoint para gerar tags Open Graph dinâmicas e redirecionar para a SPA

$db_host = '127.0.0.1';
$db_user = 'perelh_jose';
$db_pass = 'perelhal2026mar';
$db_name = 'perelh_genea';

$type = $_GET['type'] ?? '';
$id = intval($_GET['id'] ?? 0);

// Valores por defeito
$title = 'Perelhal História e Genealogia';
$description = 'Descubra as raízes, tradições e contos de Perelhal.';
$image = 'https://www.perelhalhistoria.pt/vite.svg'; // Ícone ou imagem padrão
$url = "https://www.perelhalhistoria.pt/";
$redirect = "https://www.perelhalhistoria.pt/";

try {
    // Conexão com base de dados
    $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
    $conn->set_charset("utf8");

    if ($type === 'stories' && $id > 0) {
        $stmt = $conn->prepare("SELECT title, content, image FROM freguesia_stories WHERE id = ?");
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $res = $stmt->get_result();
        
        if ($row = $res->fetch_assoc()) {
            $title = $row['title'] . ' | Contos de Perelhal';
            
            // Limpar o conteúdo para descrição do Facebook
            $plainText = strip_tags($row['content']);
            $plainText = preg_replace('/(\*\*|__|\*|_|#)/', '', $plainText);
            $plainText = str_replace(['\n', "\n", "\r", "\\n"], ' ', $plainText);
            
            // Truncar a 200 caracteres
            if (mb_strlen($plainText) > 200) {
                $description = mb_substr(trim($plainText), 0, 197) . '...';
            } else {
                $description = trim($plainText);
            }
            
            if (!empty($row['image'])) {
                if (strpos($row['image'], 'http') === 0) {
                    $image = $row['image'];
                } else {
                    $image = "https://www.perelhalhistoria.pt/foto/" . $row['image'];
                }
            }
            
            $url = "https://www.perelhalhistoria.pt/share.php?type=stories&id=$id";
            $redirect = "https://www.perelhalhistoria.pt/#stories?item=$id";
        }
        $stmt->close();
    }

    // Património
    if ($type === 'heritage' && $id > 0) {
        $stmt = $conn->prepare("SELECT title, description as content, image FROM patrimonio WHERE id = ?");
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $res = $stmt->get_result();
        
        if ($row = $res->fetch_assoc()) {
            $title = $row['title'] . ' | Património de Perelhal';
            
            $plainText = strip_tags($row['content']);
            $plainText = preg_replace('/(\*\*|__|\*|_|#)/', '', $plainText);
            $plainText = str_replace(['\n', "\n", "\r", "\\n"], ' ', $plainText);
            
            if (mb_strlen($plainText) > 200) {
                $description = mb_substr(trim($plainText), 0, 197) . '...';
            } else {
                $description = trim($plainText);
            }
            
            if (!empty($row['image'])) {
                $firstImage = explode(',', $row['image'])[0];
                if (strpos(trim($firstImage), 'http') === 0) {
                    $image = trim($firstImage);
                } else {
                    $image = "https://www.perelhalhistoria.pt/foto/" . trim($firstImage);
                }
            }
            
            $url = "https://www.perelhalhistoria.pt/share.php?type=heritage&id=$id";
            $redirect = "https://www.perelhalhistoria.pt/#heritage";
        }
        $stmt->close();
    }
    
    // Suporte futuro para notícias
    if ($type === 'news' && $id > 0) {
        $stmt = $conn->prepare("SELECT title, content FROM news_items WHERE id = ?");
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $res = $stmt->get_result();
        if ($row = $res->fetch_assoc()) {
            $title = $row['title'] . ' | Notícias de Perelhal';
            
            $plainText = strip_tags($row['content']);
            $plainText = preg_replace('/(\*\*|__|\*|_|#)/', '', $plainText);
            $plainText = str_replace(['\n', "\n", "\r", "\\n"], ' ', $plainText);
            
            if (mb_strlen($plainText) > 200) {
                $description = mb_substr(trim($plainText), 0, 197) . '...';
            } else {
                $description = trim($plainText);
            }
            
            $url = "https://www.perelhalhistoria.pt/share.php?type=news&id=$id";
            // Para as notícias, precisaríamos saber também a categoria. Se quisermos aprofundar, 
            // no React teríamos de ajustar para ler sem a categoria ou procurar.
            // Para já, omitimos o link exato ou usamos a query completa se for guardada.
        }
        $stmt->close();
    }

    $conn->close();
} catch (Exception $e) {
    // Falha silenciosa, usa defaults
}
?>
<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <title><?= htmlspecialchars($title) ?></title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    
    <!-- Open Graph Tags (Facebook, LinkedIn, etc.) -->
    <meta property="og:title" content="<?= htmlspecialchars($title) ?>" />
    <meta property="og:description" content="<?= htmlspecialchars($description) ?>" />
    <meta property="og:image" content="<?= htmlspecialchars($image) ?>" />
    <meta property="og:url" content="<?= htmlspecialchars($url) ?>" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Perelhal Genealogia" />

    <!-- Twitter Card Tags -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="<?= htmlspecialchars($title) ?>" />
    <meta name="twitter:description" content="<?= htmlspecialchars($description) ?>" />
    <meta name="twitter:image" content="<?= htmlspecialchars($image) ?>" />
    
    <style>
        body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #f8fafc; color: #334155; }
        .box { text-align: center; padding: 2rem; background: white; border-radius: 8px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); }
        .spinner { border: 4px solid #f3f3f3; border-top: 4px solid #3498db; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin: 0 auto 1rem; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        a { color: #0284c7; text-decoration: none; }
        a:hover { text-decoration: underline; }
    </style>
    
    <!-- Redirecionamento -->
    <script>
        setTimeout(function() {
            window.location.replace("<?= $redirect ?>");
        }, 100);
    </script>
</head>
<body>
    <div class="box">
        <div class="spinner"></div>
        <p>A carregar <strong><?= htmlspecialchars($title) ?></strong>...</p>
        <p style="font-size: 0.875rem; color: #64748b;">
            Caso não seja redirecionado automaticamente, <a href="<?= $redirect ?>">clique aqui</a>.
        </p>
    </div>
</body>
</html>
