const mysql = require('mysql2/promise');
require('dotenv').config();

async function run() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        port: process.env.DB_PORT || 3306
    });

    const [rows] = await connection.execute("SELECT id, nome, conjuge_id FROM pessoas WHERE nome LIKE '%Rosa Ferreira de Sousa%'");
    console.log("Rosa Ferreira de Sousa found: ", rows.length);
    for (const r of rows) {
        console.log(`ID: ${r.id} | Nome: ${r.nome} | Conjuge: ${r.conjuge_id}`);
    }
    await connection.end();
}

run().catch(console.error);
