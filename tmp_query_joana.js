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
      WHERE (nome LIKE '%Maria%' AND (apelido LIKE '%Queirós%' OR apelido LIKE '%Queiros%'))
      OR (nome LIKE '%Joana%' AND (apelido LIKE '%Queirós%' OR apelido LIKE '%Queiros%'))
      OR (nome LIKE '%Maria Joana%' AND IFNULL(apelido,'') = '')
      OR (nome LIKE '%João%' AND apelido LIKE '%Grajeiro%')
    `);
    
    console.log(JSON.stringify(rows, null, 2));
    
    await connection.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}

query();
