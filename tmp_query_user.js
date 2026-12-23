import mysql from 'mysql2/promise';

async function findPerson() {
  console.log("Connecting to database...");
  try {
    const connection = await mysql.createConnection({
      host: 'www.perelhalhistoria.pt',
      user: 'perelh_jose',
      password: 'perelhal2026mar',
      database: 'perelh_genea'
    });

    console.log("Connected! Searching for António José Gomes de Mendanha...");
    const [rows] = await connection.execute('SELECT id, nome, apelido, alcunha, data_nascimento FROM pessoas WHERE nome LIKE ? OR apelido LIKE ? OR CONCAT(nome, \' \', COALESCE(apelido,\'\')) LIKE ?', ['%Mendanha%', '%Mendanha%', '%Mendanha%']);
    
    console.log(`Found ${rows.length} records matching 'Mendanha':`);
    console.log(rows);
    
    const [allMendanha] = await connection.execute('SELECT id, nome, apelido FROM pessoas WHERE nome LIKE "%Gomes%"');
    console.log("Total people with Gomes: ", allMendanha.length);
    
    await connection.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}

findPerson();
