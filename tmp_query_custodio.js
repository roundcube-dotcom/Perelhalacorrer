import mysql from 'mysql2/promise';

async function query() {
  try {
    const connection = await mysql.createConnection({
      host: '127.0.0.1',
      user: 'perelh_jose',
      password: 'perelhal2026mar',
      database: 'perelh_genea'
    });

    const [rows] = await connection.execute(`
      SELECT id, nome, apelido, conjuge_id, pai_id, mae_id FROM pessoas 
      WHERE id IN (730, 4591) OR nome LIKE '%Catarina Rodrigues%'
    `);
    
    console.log(JSON.stringify(rows, null, 2));
    
    await connection.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}

query();
