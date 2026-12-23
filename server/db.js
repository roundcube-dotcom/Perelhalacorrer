import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export async function getConnection() {
  return await pool.getConnection();
}

export async function testConnection() {
  try {
    const connection = await pool.getConnection();
    const result = await connection.ping();
    connection.release();
    console.log('✓ Conexão com a base de dados estabelecida com sucesso!');
    return true;
  } catch (error) {
    console.error('✗ Erro ao conectar com a base de dados:', error.message);
    return false;
  }
}

export default pool;
