import mysql from 'mysql2/promise';

async function checkSchema() {
  try {
    const connection = await mysql.createConnection({
      host: 'www.perelhalhistoria.pt',
      user: 'perelh_genea',
      password: 'perelhal2026mar',
      database: 'perelh_genea'
    });

    const [rows] = await connection.execute('SHOW COLUMNS FROM people');
    rows.forEach(r => console.log(r.Field));
    await connection.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}
checkSchema();
