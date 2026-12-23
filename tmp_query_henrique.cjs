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

    console.log("Pesquisa por Henrique de Sousa Carvalho:");
    const [rows] = await connection.execute("SELECT id, nome, data_nascimento, pai_id, mae_id, conjuge_id FROM pessoas WHERE nome LIKE '%Henrique de Sousa Carvalho%'");
    
    for (const h of rows) {
        console.log(`ID: ${h.id} | Nome: ${h.nome} | Nasc: ${h.data_nascimento} | Pai: ${h.pai_id} | Mae: ${h.mae_id} | Conjuge: ${h.conjuge_id}`);
        
        const [children] = await connection.execute("SELECT id, nome FROM pessoas WHERE pai_id = ?", [h.id]);
        if (children.length > 0) {
            console.log("  Filhos:");
            for (const c of children) {
                console.log(`    - ID: ${c.id} | Nome: ${c.nome}`);
            }
        }
        
        const [rels] = await connection.execute("SELECT * FROM relacionamentos WHERE pessoa1_id = ? OR pessoa2_id = ?", [h.id, h.id]);
        if (rels.length > 0) {
            console.log("  Relacionamentos Extras:");
            for (const r of rels) {
                console.log(`    - Tipo: ${r.tipo} | P1: ${r.pessoa1_id} | P2: ${r.pessoa2_id}`);
            }
        }
        console.log("");
    }
    await connection.end();
}

run().catch(console.error);
