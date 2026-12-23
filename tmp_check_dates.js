import mysql from 'mysql2/promise';

async function fixDates() {
  console.log("Connecting to database...");
  try {
    const connection = await mysql.createConnection({
      host: 'www.perelhalhistoria.pt',
      user: 'perelh_jose',
      password: 'perelhal2026mar',
      database: 'perelh_genea'
    });

    // We look for recent imports
    console.log("Checking records...");
    const [rows] = await connection.execute(`
      SELECT COUNT(*) as count 
      FROM pessoas 
      WHERE data_batismo IS NOT NULL 
      AND (data_nascimento IS NULL OR data_nascimento = '')
      AND data_batismo != ''
    `);
    
    console.log(`There are ${rows[0].count} records where data_batismo is set but data_nascimento is empty.`);
    
    await connection.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}

fixDates();
