<?php
/**
 * Database - Singleton connection wrapper.
 * Used by all service classes to share a single mysqli connection.
 */
class Database {
    private static ?mysqli $conn = null;

    public static function getConnection(): mysqli {
        if (self::$conn === null) {
            $db_host = '127.0.0.1';
            $db_user = 'perelh_jose';
            $db_pass = 'perelhal2026mar';
            $db_name = 'perelh_genea';

            mysqli_report(MYSQLI_REPORT_ERROR);

            try {
                self::$conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
            } catch (Exception $e) {
                throw new RuntimeException('Conexão falhou: ' . $e->getMessage());
            }

            if (self::$conn->connect_error) {
                throw new RuntimeException('Conexão falhou: ' . self::$conn->connect_error);
            }

            self::$conn->set_charset("utf8mb4");
        }

        return self::$conn;
    }

    /**
     * Use an externally created connection (e.g. from api.php)
     */
    public static function setConnection(mysqli $conn): void {
        self::$conn = $conn;
    }

    public static function close(): void {
        if (self::$conn !== null) {
            self::$conn->close();
            self::$conn = null;
        }
    }
}
