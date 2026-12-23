import mysql from 'mysql2/promise';

async function updateSchema() {
  console.log("Connecting to database...");
  try {
    const connection = await mysql.createConnection({
      host: 'www.perelhalhistoria.pt',
      user: 'perelh_genea',
      password: 'perelhal2026mar',
      database: 'perelh_genea'
    });

    console.log("Connected! Attempting to add image column...");
    try {
      await connection.execute('ALTER TABLE freguesia_stories ADD COLUMN image VARCHAR(500) AFTER category');
      console.log("Successfully added image column!");
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
         console.log("Column already exists.");
      } else {
         console.error("Error executing query:", err);
      }
    }
    
    await connection.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}

updateSchema();
